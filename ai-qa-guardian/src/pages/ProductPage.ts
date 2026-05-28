import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class ProductPage extends BasePage {
  readonly productName: Locator;
  readonly productPrice: Locator;
  readonly productDescription: Locator;
  readonly addToCartButton: Locator;
  readonly quantitySelector: Locator;
  readonly productImages: Locator;
  readonly reviews: Locator;
  readonly addToWishlist: Locator;

  constructor(page: Page) {
    super(page);
    this.productName = page.locator('[class*="product-name"], [class*="productName"], h1');
    this.productPrice = page.locator('[class*="price"], [class*="Price"]');
    this.productDescription = page.locator('[class*="description"], [class*="Description"]');
    this.addToCartButton = page.locator('button:has-text("Add to Cart"), button:has-text("Add to cart")');
    this.quantitySelector = page.locator('input[type="number"], select[name="quantity"]');
    this.productImages = page.locator('[class*="product-image"], [class*="gallery"] img');
    this.reviews = page.locator('[class*="review"], [class*="Review"]');
    this.addToWishlist = page.locator('button:has-text("Wishlist"), button:has-text("Save")');
  }

  async goto(productId: string): Promise<void> {
    await this.navigate(`/products/${productId}`);
  }

  async getProductName(): Promise<string> {
    return await this.getText(this.productName);
  }

  async getProductPrice(): Promise<string> {
    return await this.getText(this.productPrice);
  }

  async addToCart(): Promise<void> {
    await this.click(this.addToCartButton);
  }

  async setQuantity(quantity: string): Promise<void> {
    await this.fill(this.quantitySelector, quantity);
  }

  async isAddToCartEnabled(): Promise<boolean> {
    return await this.addToCartButton.isEnabled();
  }
}
