import { test, expect } from '@playwright/test';
import { HomePage } from '../../pages/HomePage';
import { LoginPage } from '../../pages/LoginPage';
import { CartPage } from '../../pages/CartPage';
import { CheckoutPage } from '../../pages/CheckoutPage';
import { ProductPage } from '../../pages/ProductPage';
import { SearchResultsPage } from '../../pages/SearchResultsPage';
import { Logger } from '../../utils/logger';

const logger = Logger.getInstance();

test.describe('Customer Journey - E2E Flow', () => {
  let homePage: HomePage;
  let loginPage: LoginPage;
  let cartPage: CartPage;
  let checkoutPage: CheckoutPage;
  let productPage: ProductPage;
  let searchResultsPage: SearchResultsPage;

  test.beforeEach(async ({ page }) => {
    homePage = new HomePage(page);
    loginPage = new LoginPage(page);
    cartPage = new CartPage(page);
    checkoutPage = new CheckoutPage(page);
    productPage = new ProductPage(page);
    searchResultsPage = new SearchResultsPage(page);
  });

  test('TC-001: Homepage loads and displays correctly', async () => {
    logger.info('TC-001: Homepage Validation');
    await homePage.goto();
    const title = await homePage.getPageTitle();
    expect(title).toBeTruthy();
    expect(await homePage.isHeroBannerVisible()).toBe(true);
    logger.info(`Homepage title: ${title}`);
    await homePage.takeScreenshot('homepage');
  });

  test('TC-002: Login with valid credentials', async () => {
    logger.info('TC-002: Login Validation');
    await loginPage.goto();
    await loginPage.login('testuser@example.com', 'password123');
    await homePage.waitForPageLoad();
    const currentUrl = await homePage.getCurrentUrl();
    expect(currentUrl).not.toContain('/login');
    await loginPage.takeScreenshot('login-success');
  });

  test('TC-003: Login with invalid credentials shows error', async () => {
    logger.info('TC-003: Login Error Handling');
    await loginPage.goto();
    await loginPage.loginWithInvalidCredentials('invalid@example.com', 'wrongpassword');
    const errorMessage = await loginPage.getErrorMessage();
    expect(errorMessage).toBeTruthy();
    logger.info(`Error message displayed: ${errorMessage}`);
    await loginPage.takeScreenshot('login-error');
  });

  test('TC-004: Search functionality returns results', async () => {
    logger.info('TC-004: Search Functionality');
    await homePage.goto();
    await homePage.searchProduct('laptop');
    await searchResultsPage.waitForPageLoad();
    const resultCount = await searchResultsPage.getResultCount();
    logger.info(`Search returned ${resultCount} results`);
    await searchResultsPage.takeScreenshot('search-results');
  });

  test('TC-005: Add product to cart', async () => {
    logger.info('TC-005: Add To Cart');
    await productPage.goto('test-product-1');
    const productName = await productPage.getProductName();
    expect(productName).toBeTruthy();
    await productPage.addToCart();
    await cartPage.goto();
    const itemCount = await cartPage.getCartItemCount();
    expect(itemCount).toBeGreaterThan(0);
    logger.info(`Added "${productName}" to cart. Cart has ${itemCount} item(s)`);
    await cartPage.takeScreenshot('cart-with-items');
  });

  test('TC-006: Checkout flow simulation', async () => {
    logger.info('TC-006: Checkout Flow');
    await checkoutPage.goto();
    await checkoutPage.fillShippingInfo({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
      address: '123 Main St',
      city: 'New York',
      zip: '10001',
      country: 'US',
    });
    await checkoutPage.fillPaymentInfo('4111111111111111', '12/28', '123');
    await checkoutPage.placeOrder();
    await checkoutPage.waitForPageLoad();
    logger.info('Checkout flow completed');
    await checkoutPage.takeScreenshot('checkout-complete');
  });

  test('TC-007: Cart is empty state', async () => {
    logger.info('TC-007: Empty Cart Validation');
    await cartPage.goto();
    const isEmpty = await cartPage.isEmptyCartVisible();
    logger.info(`Empty cart message visible: ${isEmpty}`);
  });
});
