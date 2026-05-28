import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class CartPage extends BasePage {
  readonly cartItems: Locator;
  readonly checkoutButton: Locator;
  readonly cartTotal: Locator;
  readonly emptyCartMessage: Locator;
  readonly removeItemButton: Locator;
  readonly quantityInput: Locator;
  readonly continueShoppingLink: Locator;

  constructor(page: Page) {
    super(page);
    this.cartItems = page.locator('[class*="cart-item"], [class*="cartItem"]');
    this.checkoutButton = page.locator('button:has-text("Checkout"), a:has-text("Checkout")');
    this.cartTotal = page.locator('[class*="total"], [class*="Total"]');
    this.emptyCartMessage = page.locator('text=Your cart is empty');
    this.removeItemButton = page.locator('button:has-text("Remove"), button:has-text("Delete")');
    this.quantityInput = page.locator('input[type="number"]');
    this.continueShoppingLink = page.locator('a:has-text("Continue Shopping")');
  }

  async goto(): Promise<void> {
    await this.navigate('/cart');
  }

  async getCartItemCount(): Promise<number> {
    return await this.cartItems.count();
  }

  async clickCheckout(): Promise<void> {
    await this.click(this.checkoutButton);
  }

  async getCartTotal(): Promise<string> {
    return await this.getText(this.cartTotal);
  }

  async isEmptyCartVisible(): Promise<boolean> {
    return await this.isVisible(this.emptyCartMessage);
  }

  async removeFirstItem(): Promise<void> {
    await this.click(this.removeItemButton.first());
  }

  async changeQuantity(quantity: string): Promise<void> {
    await this.fill(this.quantityInput.first(), quantity);
  }

  async clickContinueShopping(): Promise<void> {
    await this.click(this.continueShoppingLink);
  }
}
