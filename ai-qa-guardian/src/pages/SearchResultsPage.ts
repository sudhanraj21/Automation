import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class SearchResultsPage extends BasePage {
  readonly resultsList: Locator;
  readonly resultItems: Locator;
  readonly noResultsMessage: Locator;
  readonly pagination: Locator;
  readonly sortSelect: Locator;
  readonly filterOptions: Locator;
  readonly resultCount: Locator;

  constructor(page: Page) {
    super(page);
    this.resultsList = page.locator('[class*="results"], [class*="search-results"]');
    this.resultItems = page.locator('[class*="result-item"], [class*="search-result"], .product-card');
    this.noResultsMessage = page.locator('text=No results found');
    this.pagination = page.locator('[class*="pagination"]');
    this.sortSelect = page.locator('select[name="sort"]');
    this.filterOptions = page.locator('[class*="filter"]');
    this.resultCount = page.locator('[class*="result-count"], [class*="count"]');
  }

  async getResultCount(): Promise<number> {
    return await this.resultItems.count();
  }

  async isNoResultsVisible(): Promise<boolean> {
    return await this.isVisible(this.noResultsMessage);
  }

  async clickFirstResult(): Promise<void> {
    await this.click(this.resultItems.first());
  }

  async sortBy(sortOption: string): Promise<void> {
    await this.selectOption(this.sortSelect, sortOption);
  }

  async getResultTitles(): Promise<string[]> {
    const titles: string[] = [];
    const count = await this.resultItems.count();
    for (let i = 0; i < count; i++) {
      const title = await this.resultItems.nth(i).textContent();
      if (title) titles.push(title.trim());
    }
    return titles;
  }
}
