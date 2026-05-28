import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class HomePage extends BasePage {
  readonly searchInput: Locator;
  readonly searchButton: Locator;
  readonly header: Locator;
  readonly navLinks: Locator;
  readonly heroBanner: Locator;
  readonly productCards: Locator;
  readonly footer: Locator;

  constructor(page: Page) {
    super(page);
    this.searchInput = page.locator('input[type="search"], input[name="search"], #search');
    this.searchButton = page.locator('button[type="submit"], button:has-text("Search")');
    this.header = page.locator('header');
    this.navLinks = page.locator('nav a');
    this.heroBanner = page.locator('[class*="hero"], [class*="banner"]');
    this.productCards = page.locator('[class*="product"], [class*="card"]');
    this.footer = page.locator('footer');
  }

  async goto(): Promise<void> {
    await this.navigate('/');
  }

  async searchProduct(productName: string): Promise<void> {
    await this.fill(this.searchInput, productName);
    await this.click(this.searchButton);
  }

  async getHeaderText(): Promise<string> {
    return await this.getText(this.header);
  }

  async getNavLinksCount(): Promise<number> {
    return await this.navLinks.count();
  }

  async isHeroBannerVisible(): Promise<boolean> {
    return await this.isVisible(this.heroBanner);
  }

  async getProductCardsCount(): Promise<number> {
    return await this.productCards.count();
  }

  async clickNavLink(linkText: string): Promise<void> {
    const link = this.page.locator(`nav a:has-text("${linkText}")`).first();
    await this.click(link);
  }

  async getFooterText(): Promise<string> {
    return await this.getText(this.footer);
  }
}
