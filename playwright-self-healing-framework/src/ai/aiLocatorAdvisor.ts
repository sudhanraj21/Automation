import { DomElement } from '../core/domAnalyzer';
import { Logger } from '../utils/logger';

export interface LocatorSuggestion {
  selector: string;
  strategy: string;
  confidence: number;
  reason: string;
}

export class AiLocatorAdvisor {
  private logger: Logger;
  private useOpenAi: boolean;
  private apiKey: string;

  constructor() {
    this.logger = Logger.getInstance();
    this.apiKey = process.env.OPENAI_API_KEY || '';
    this.useOpenAi = this.apiKey.length > 0;
  }

  async suggestLocator(
    originalSelector: string,
    domElements: DomElement[],
  ): Promise<LocatorSuggestion | null> {
    if (this.useOpenAi) {
      return await this.suggestWithOpenAI(originalSelector, domElements);
    }
    return this.suggestWithRules(originalSelector, domElements);
  }

  private async suggestWithOpenAI(
    originalSelector: string,
    domElements: DomElement[],
  ): Promise<LocatorSuggestion | null> {
    try {
      const { default: OpenAI } = await import('openai');
      const openai = new OpenAI({ apiKey: this.apiKey });

      const domPreview = domElements
        .slice(0, 50)
        .map(
          (el) =>
            `<${el.tag} id="${el.id}" class="${el.classes.join(' ')}" data-testid="${el.dataTestid || ''}" aria-label="${el.ariaLabel || ''}" text="${(el.text || '').substring(0, 50)}">`,
        )
        .join('\n');

      const response = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4',
        messages: [
          {
            role: 'system',
            content: `You are a Playwright locator expert. Given a broken locator and DOM snapshot, suggest the best replacement locator. Return a JSON object with: selector (string), strategy (string), confidence (0-1), reason (string).`,
          },
          {
            role: 'user',
            content: `Broken locator: "${originalSelector}"\n\nDOM snapshot (first 50 elements):\n${domPreview}\n\nSuggest the best replacement locator.`,
          },
        ],
        temperature: 0.2,
        max_tokens: 300,
        response_format: { type: 'json_object' },
      });

      const content = response.choices[0]?.message?.content;
      if (content) {
        const parsed = JSON.parse(content);
        return {
          selector: parsed.selector,
          strategy: parsed.strategy || 'ai',
          confidence: parsed.confidence || 0.5,
          reason: parsed.reason || 'AI suggested locator',
        };
      }
    } catch (error) {
      this.logger.warn(`OpenAI locator suggestion failed: ${error}`);
    }

    return null;
  }

  private suggestWithRules(
    _originalSelector: string,
    domElements: DomElement[],
  ): LocatorSuggestion | null {
    const candidates: LocatorSuggestion[] = [];

    for (const el of domElements) {
      if (el.dataTestid) {
        candidates.push({
          selector: `[data-testid="${el.dataTestid}"]`,
          strategy: 'data-testid',
          confidence: 0.85,
          reason: 'data-testid attributes are stable and reliable',
        });
      }

      if (el.ariaLabel) {
        candidates.push({
          selector: `[aria-label="${el.ariaLabel}"]`,
          strategy: 'aria-label',
          confidence: 0.75,
          reason: 'aria-label provides accessibility-based targeting',
        });
      }

      if (el.role && el.name) {
        candidates.push({
          selector: `role=${el.role}[name="${el.name}"]`,
          strategy: 'role+name',
          confidence: 0.7,
          reason: 'Role-based selectors are resilient to DOM changes',
        });
      }

      if (el.placeholder) {
        candidates.push({
          selector: `[placeholder="${el.placeholder}"]`,
          strategy: 'placeholder',
          confidence: 0.65,
          reason: 'Placeholder text is human-readable and stable',
        });
      }

      if (el.id) {
        candidates.push({
          selector: `#${el.id}`,
          strategy: 'id',
          confidence: 0.9,
          reason: 'ID selectors are unique and fast',
        });
      }

      if (el.text && el.text.length > 2 && el.text.length < 50) {
        candidates.push({
          selector: `text="${el.text}"`,
          strategy: 'text',
          confidence: 0.55,
          reason: 'Text content matching for human-readable targeting',
        });
      }
    }

    candidates.sort((a, b) => b.confidence - a.confidence);
    return candidates[0] || null;
  }

  async generateBusinessExplanation(
    originalLocator: string,
    healedLocator: string,
    strategy: string,
  ): Promise<string> {
    if (this.useOpenAi) {
      try {
        const { default: OpenAI } = await import('openai');
        const openai = new OpenAI({ apiKey: this.apiKey });

        const response = await openai.chat.completions.create({
          model: process.env.OPENAI_MODEL || 'gpt-4',
          messages: [
            {
              role: 'system',
              content: 'Explain in simple business terms why a Playwright locator was automatically healed.',
            },
            {
              role: 'user',
              content: `A test locator changed from "${originalLocator}" to "${healedLocator}" using ${strategy} strategy. Why might this happen and what does it mean for the project?`,
            },
          ],
          temperature: 0.3,
          max_tokens: 200,
        });

        return response.choices[0]?.message?.content || 'Locator automatically healed by framework.';
      } catch {
        return 'Locator automatically healed by framework.';
      }
    }

    return `The locator "${originalLocator}" was automatically healed to "${healedLocator}" using ${strategy} strategy. This typically happens when the UI component was updated (e.g., CSS class change, ID change, or DOM restructuring). The framework detected the change and found a working replacement, preventing test failure.`;
  }
}
