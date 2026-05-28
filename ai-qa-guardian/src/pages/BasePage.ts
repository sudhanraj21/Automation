import { Page, Locator, expect } from '@playwright/test';
import { Logger } from '../utils/logger';

export class BasePage {
  protected page: Page;
  protected logger: Logger;

  constructor(page: Page) {
    this.page = page;
    this.logger = Logger.getInstance();
  }

  async navigate(url: string): Promise<void> {
    this.logger.info(`Navigating to: ${url}`);
    await this.page.goto(url, {
      waitUntil: 'networkidle',
      timeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000'),
    });
  }

  async waitForElement(locator: Locator, timeout = 15000): Promise<void> {
    await locator.waitFor({ state: 'visible', timeout });
  }

  async click(locator: Locator): Promise<void> {
    await this.waitForElement(locator);
    await locator.click();
  }

  async fill(locator: Locator, text: string): Promise<void> {
    await this.waitForElement(locator);
    await locator.fill(text);
  }

  async getText(locator: Locator): Promise<string> {
    await this.waitForElement(locator);
    return await locator.textContent() || '';
  }

  async isVisible(locator: Locator): Promise<boolean> {
    return await locator.isVisible();
  }

  async takeScreenshot(name: string): Promise<string> {
    const screenshotDir = 'screenshots';
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filePath = `${screenshotDir}/${name}-${timestamp}.png`;
    await this.page.screenshot({ path: filePath, fullPage: true });
    this.logger.info(`Screenshot saved: ${filePath}`);
    return filePath;
  }

  async getPageTitle(): Promise<string> {
    return await this.page.title();
  }

  async getCurrentUrl(): Promise<string> {
    return this.page.url();
  }

  async waitForPageLoad(): Promise<void> {
    await this.page.waitForLoadState('networkidle');
  }

  async pressEnter(): Promise<void> {
    await this.page.keyboard.press('Enter');
  }

  async selectOption(locator: Locator, value: string): Promise<void> {
    await locator.selectOption(value);
  }

  async check(locator: Locator): Promise<void> {
    await this.waitForElement(locator);
    await locator.check();
  }

  async uncheck(locator: Locator): Promise<void> {
    await this.waitForElement(locator);
    await locator.uncheck();
  }
}
