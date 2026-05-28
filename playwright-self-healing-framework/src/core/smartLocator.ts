import { Page, Locator } from '@playwright/test';
import { DomSnapshotAnalyzer, DomElement } from './domAnalyzer';
import { AiLocatorAdvisor } from '../ai/aiLocatorAdvisor';
import { Logger } from '../utils/logger';
import { HealingReporter } from './healingReporter';

export interface LocatorCandidate {
  strategy: string;
  selector: string;
  confidence: number;
}

export interface HealingResult {
  originalLocator: string;
  healedLocator: string;
  strategy: string;
  confidence: number;
  success: boolean;
  screenshotPath?: string;
  timestamp: string;
}

export class SmartLocator {
  private page: Page;
  private logger: Logger;
  private domAnalyzer: DomSnapshotAnalyzer;
  private aiAdvisor: AiLocatorAdvisor;
  private reporter: HealingReporter;
  private healingEnabled: boolean;

  constructor(page: Page) {
    this.page = page;
    this.logger = Logger.getInstance();
    this.domAnalyzer = new DomSnapshotAnalyzer(page);
    this.aiAdvisor = new AiLocatorAdvisor();
    this.reporter = new HealingReporter();
    this.healingEnabled = process.env.HEALING_ENABLED !== 'false';
  }

  async locate(primarySelector: string): Promise<{ locator: Locator; healed?: HealingResult }> {
    try {
      const locator = this.page.locator(primarySelector);
      const visible = await locator.isVisible({ timeout: 5000 });
      if (visible) {
        return { locator };
      }
    } catch {
      this.logger.warn(`Primary locator failed: ${primarySelector}`);
    }

    if (!this.healingEnabled) {
      throw new Error(`Locator failed and healing is disabled: ${primarySelector}`);
    }

    return await this.heal(primarySelector);
  }

  async click(selector: string): Promise<void> {
    const { locator, healed } = await this.locate(selector);

    if (healed) {
      this.logger.info(`Healed click: ${selector} -> ${healed.healedLocator} (${healed.strategy}, ${(healed.confidence * 100).toFixed(0)}%)`);
    }

    await locator.click();
  }

  async fill(selector: string, text: string): Promise<void> {
    const { locator, healed } = await this.locate(selector);

    if (healed) {
      this.logger.info(`Healed fill: ${selector} -> ${healed.healedLocator} (${healed.strategy})`);
    }

    await locator.fill(text);
  }

  async getText(selector: string): Promise<string> {
    const { locator } = await this.locate(selector);
    return (await locator.textContent()) || '';
  }

  async isVisible(selector: string): Promise<boolean> {
    try {
      const { locator } = await this.locate(selector);
      return await locator.isVisible();
    } catch {
      return false;
    }
  }

  private async heal(originalSelector: string): Promise<{ locator: Locator; healed: HealingResult }> {
    this.logger.info(`Attempting to heal locator: ${originalSelector}`);

    const domSnapshot = await this.domAnalyzer.captureSnapshot();
    const candidates = this.generateCandidates(originalSelector, domSnapshot);

    const targetDesc = this.inferTargetDescription(originalSelector);

    let bestCandidate: LocatorCandidate | null = null;

    for (const candidate of candidates) {
      try {
        const locator = this.buildLocator(candidate);
        const visible = await locator.isVisible({ timeout: 2000 });
        if (visible) {
          const confidence = await this.verifyCandidate(locator, targetDesc);
          if (confidence > 0) {
            bestCandidate = { ...candidate, confidence };
            break;
          }
        }
      } catch {
        continue;
      }
    }

    if (!bestCandidate) {
      bestCandidate = await this.tryAiHealing(originalSelector, domSnapshot);
    }

    if (!bestCandidate) {
      this.logger.error(`Failed to heal locator: ${originalSelector}`);
      await this.reporter.addFailure({
        originalLocator: originalSelector,
        healedLocator: '',
        strategy: 'FAILED',
        confidence: 0,
        success: false,
        timestamp: new Date().toISOString(),
      });
      throw new Error(`Could not heal locator after exhaustive strategies: ${originalSelector}`);
    }

    const screenshotPath = await this.page.screenshot({
      path: `screenshots/healed-${Date.now()}.png`,
    });

    const healingResult: HealingResult = {
      originalLocator: originalSelector,
      healedLocator: bestCandidate.selector,
      strategy: bestCandidate.strategy,
      confidence: bestCandidate.confidence,
      success: true,
      screenshotPath,
      timestamp: new Date().toISOString(),
    };

    await this.reporter.addHealing(healingResult);

    this.logger.info(
      `Healed: "${originalSelector}" -> "${bestCandidate.selector}" (${bestCandidate.strategy}, confidence: ${(bestCandidate.confidence * 100).toFixed(0)}%)`,
    );

    return {
      locator: this.buildLocator(bestCandidate),
      healed: healingResult,
    };
  }

  private generateCandidates(selector: string, domSnapshot: DomElement[]): LocatorCandidate[] {
    const candidates: LocatorCandidate[] = [];

    if (selector.startsWith('#') || selector.startsWith('.')) {
      const tagHint = this.inferTagFromDom(selector, domSnapshot);
      if (tagHint) {
        candidates.push({ strategy: 'tag+class', selector: `${tagHint}${selector}`, confidence: 0.4 });
      }
    }

    if (selector.startsWith('#')) {
      const id = selector.substring(1);
      candidates.push({ strategy: 'data-testid', selector: `[data-testid="${id}"]`, confidence: 0.7 });
      candidates.push({ strategy: 'aria-label', selector: `[aria-label="${id}"]`, confidence: 0.5 });
      candidates.push({ strategy: 'name', selector: `[name="${id}"]`, confidence: 0.5 });
    }

    const match = selector.match(/^[a-zA-Z]+/);
    if (match) {
      const tag = match[0];
      candidates.push({ strategy: 'role', selector: `role=${tag}`, confidence: 0.3 });
    }

    const textContent = this.extractTextHint(selector);
    if (textContent) {
      candidates.push({ strategy: 'text', selector: `text=${textContent}`, confidence: 0.6 });
      candidates.push({ strategy: 'has-text', selector: `:has-text("${textContent}")`, confidence: 0.5 });
    }

    const placeholder = this.extractPlaceholderHint(selector);
    if (placeholder) {
      candidates.push({ strategy: 'placeholder', selector: `[placeholder="${placeholder}"]`, confidence: 0.65 });
    }

    const ariaRole = this.extractRoleHint(selector);
    if (ariaRole) {
      candidates.push({ strategy: 'role', selector: `role=${ariaRole}`, confidence: 0.55 });
    }

    const fuzzy = this.findFuzzyMatch(selector, domSnapshot);
    if (fuzzy) {
      candidates.push(fuzzy);
    }

    return candidates;
  }

  private inferTargetDescription(selector: string): string {
    const clean = selector.replace(/[#.]/g, ' ').replace(/[^a-zA-Z0-9\s-]/g, ' ');
    const parts = clean.split(/\s+/).filter(Boolean);
    return parts.join(' ') || selector;
  }

  private inferTagFromDom(selector: string, dom: DomElement[]): string | null {
    const classOrId = selector.replace(/^[#.]/, '');
    for (const el of dom) {
      if (el.id === classOrId || el.classes.includes(classOrId)) {
        return el.tag;
      }
    }
    return null;
  }

  private async verifyCandidate(locator: Locator, expectedText: string): Promise<number> {
    try {
      const text = await locator.textContent({ timeout: 1000 });
      const attributes = await locator.getAttribute('class');

      let confidence = 0.5;

      if (text && text.toLowerCase().includes(expectedText.toLowerCase())) {
        confidence += 0.3;
      }
      if (attributes) {
        confidence += 0.1;
      }

      return Math.min(confidence, 1.0);
    } catch {
      return 0;
    }
  }

  private buildLocator(candidate: LocatorCandidate): Locator {
    return this.page.locator(candidate.selector);
  }

  private extractTextHint(selector: string): string | null {
    const textPatterns = [
      /text=(.+)/,
      /"([^"]+)"/,
      /has-text\("([^"]+)"\)/,
    ];

    for (const pattern of textPatterns) {
      const match = selector.match(pattern);
      if (match) return match[1];
    }
    return null;
  }

  private extractPlaceholderHint(selector: string): string | null {
    const match = selector.match(/placeholder=(["'])?([^"'\s]+)\1?/);
    return match ? match[2] : null;
  }

  private extractRoleHint(selector: string): string | null {
    const match = selector.match(/role=(\w+)/);
    return match ? match[1] : null;
  }

  private findFuzzyMatch(selector: string, dom: DomElement[]): LocatorCandidate | null {
    const cleanSelector = selector.replace(/[#.]/g, '').toLowerCase();
    const selectorWords = cleanSelector.split(/[^a-zA-Z0-9]+/).filter(Boolean);

    let bestScore = 0;
    let bestElement: DomElement | null = null;

    for (const el of dom) {
      let score = 0;
      const elText = (el.text || '').toLowerCase();
      const elId = (el.id || '').toLowerCase();
      const elClasses = el.classes.join(' ').toLowerCase();

      for (const word of selectorWords) {
        if (elText.includes(word)) score += 3;
        if (elId.includes(word)) score += 5;
        if (elClasses.includes(word)) score += 2;
        if (el.tag.toLowerCase() === word) score += 1;
      }

      if (score > bestScore) {
        bestScore = score;
        bestElement = el;
      }
    }

    if (bestElement && bestScore > 2) {
      const confidence = Math.min(0.3 + bestScore * 0.05, 0.8);
      if (bestElement.id) {
        return { strategy: 'fuzzy-id', selector: `#${bestElement.id}`, confidence };
      }
      if (bestElement.classes.length > 0) {
        const classSel = bestElement.classes.map((c) => `.${c}`).join('');
        return { strategy: 'fuzzy-class', selector: classSel, confidence };
      }
    }

    return null;
  }

  private async tryAiHealing(
    originalSelector: string,
    domSnapshot: DomElement[],
  ): Promise<LocatorCandidate | null> {
    try {
      const suggestion = await this.aiAdvisor.suggestLocator(originalSelector, domSnapshot);
      if (suggestion && suggestion.confidence > parseFloat(process.env.HEALING_CONFIDENCE_THRESHOLD || '0.6')) {
        return {
          strategy: 'ai',
          selector: suggestion.selector,
          confidence: suggestion.confidence,
        };
      }
    } catch {
      this.logger.warn('AI healing unavailable, using only local strategies');
    }
    return null;
  }

  async generateReport(): Promise<string> {
    return await this.reporter.generateReport();
  }
}
