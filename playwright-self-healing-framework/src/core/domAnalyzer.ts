import { Page } from '@playwright/test';
import { Logger } from '../utils/logger';

export interface DomElement {
  tag: string;
  id: string;
  classes: string[];
  text: string | null;
  attributes: Record<string, string>;
  role: string | null;
  ariaLabel: string | null;
  placeholder: string | null;
  dataTestid: string | null;
  name: string | null;
  type: string | null;
  rect: { x: number; y: number; width: number; height: number } | null;
}

export interface DomSnapshot {
  url: string;
  timestamp: string;
  elements: DomElement[];
  html: string;
}

export class DomSnapshotAnalyzer {
  private page: Page;
  private logger: Logger;

  constructor(page: Page) {
    this.page = page;
    this.logger = Logger.getInstance();
  }

  async captureSnapshot(): Promise<DomElement[]> {
    this.logger.debug('Capturing DOM snapshot');

    const elements = await this.page.evaluate(() => {
      const result: Array<{
        tag: string;
        id: string;
        classes: string[];
        text: string | null;
        attributes: Record<string, string>;
        role: string | null;
        ariaLabel: string | null;
        placeholder: string | null;
        dataTestid: string | null;
        name: string | null;
        type: string | null;
        rect: { x: number; y: number; width: number; height: number } | null;
      }> = [];

      const interactiveTags = new Set([
        'a', 'button', 'input', 'select', 'textarea', 'label',
        'img', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'span', 'div', 'p', 'li', 'nav', 'header', 'footer',
        'form', 'section', 'article', 'main',
      ]);

      const allElements = document.querySelectorAll('*');
      for (const el of allElements) {
        const tag = el.tagName.toLowerCase();
        if (!interactiveTags.has(tag)) continue;

        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        const attrs: Record<string, string> = {};
        for (let i = 0; i < el.attributes.length; i++) {
          const attr = el.attributes[i];
          attrs[attr.name] = attr.value;
        }

        result.push({
          tag,
          id: el.id || '',
          classes: Array.from(el.classList),
          text: (el as HTMLElement).innerText?.substring(0, 100).trim() || null,
          attributes: attrs,
          role: el.getAttribute('role'),
          ariaLabel: el.getAttribute('aria-label'),
          placeholder: el.getAttribute('placeholder'),
          dataTestid: el.getAttribute('data-testid') || el.getAttribute('data-test-id'),
          name: el.getAttribute('name'),
          type: el.getAttribute('type'),
          rect: {
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
          },
        });
      }

      return result;
    });

    this.logger.debug(`Captured ${elements.length} DOM elements`);
    return elements;
  }

  async captureFullHtml(): Promise<string> {
    return await this.page.content();
  }

  findElementById(elements: DomElement[], id: string): DomElement | undefined {
    return elements.find((el) => el.id === id);
  }

  findElementsByTag(elements: DomElement[], tag: string): DomElement[] {
    return elements.filter((el) => el.tag === tag.toLowerCase());
  }

  findElementsByText(elements: DomElement[], text: string): DomElement[] {
    const lower = text.toLowerCase();
    return elements.filter((el) => el.text?.toLowerCase().includes(lower));
  }

  findElementByDataTestid(elements: DomElement[], testid: string): DomElement | undefined {
    return elements.find((el) => el.dataTestid === testid);
  }

  findElementByAriaLabel(elements: DomElement[], label: string): DomElement | undefined {
    return elements.find((el) => el.ariaLabel === label);
  }
}
