import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class CheckoutPage extends BasePage {
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly emailInput: Locator;
  readonly addressInput: Locator;
  readonly cityInput: Locator;
  readonly zipInput: Locator;
  readonly countrySelect: Locator;
  readonly cardNumberInput: Locator;
  readonly expiryInput: Locator;
  readonly cvvInput: Locator;
  readonly placeOrderButton: Locator;
  readonly orderConfirmation: Locator;
  readonly orderNumber: Locator;
  readonly shippingMethod: Locator;

  constructor(page: Page) {
    super(page);
    this.firstNameInput = page.locator('#first-name, #firstName, input[name="firstName"]');
    this.lastNameInput = page.locator('#last-name, #lastName, input[name="lastName"]');
    this.emailInput = page.locator('#email, input[name="email"]');
    this.addressInput = page.locator('#address, #street, input[name="address"]');
    this.cityInput = page.locator('#city, input[name="city"]');
    this.zipInput = page.locator('#zip, #postal, input[name="zip"]');
    this.countrySelect = page.locator('#country, select[name="country"]');
    this.cardNumberInput = page.locator('#card-number, #cardNumber, input[name="cardNumber"]');
    this.expiryInput = page.locator('#expiry, #exp, input[name="expiry"]');
    this.cvvInput = page.locator('#cvv, #cvc, input[name="cvv"]');
    this.placeOrderButton = page.locator('button:has-text("Place Order"), button:has-text("Pay")');
    this.orderConfirmation = page.locator('[class*="confirmation"], [class*="success"]');
    this.orderNumber = page.locator('[class*="order-number"], [class*="orderNumber"]');
    this.shippingMethod = page.locator('input[name="shipping"]');
  }

  async goto(): Promise<void> {
    await this.navigate('/checkout');
  }

  async fillShippingInfo(info: {
    firstName: string;
    lastName: string;
    email: string;
    address: string;
    city: string;
    zip: string;
    country: string;
  }): Promise<void> {
    await this.fill(this.firstNameInput, info.firstName);
    await this.fill(this.lastNameInput, info.lastName);
    await this.fill(this.emailInput, info.email);
    await this.fill(this.addressInput, info.address);
    await this.fill(this.cityInput, info.city);
    await this.fill(this.zipInput, info.zip);
    await this.selectOption(this.countrySelect, info.country);
  }

  async fillPaymentInfo(cardNumber: string, expiry: string, cvv: string): Promise<void> {
    await this.fill(this.cardNumberInput, cardNumber);
    await this.fill(this.expiryInput, expiry);
    await this.fill(this.cvvInput, cvv);
  }

  async placeOrder(): Promise<void> {
    await this.click(this.placeOrderButton);
  }

  async isOrderConfirmationVisible(): Promise<boolean> {
    return await this.isVisible(this.orderConfirmation);
  }

  async getOrderNumber(): Promise<string> {
    return await this.getText(this.orderNumber);
  }
}
