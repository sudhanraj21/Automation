import { test, expect } from '@playwright/test';
import { VisualRegressionService } from '../../services/visualRegressionService';
import { Logger } from '../../utils/logger';

const logger = Logger.getInstance();

test.describe('Visual Regression Suite', () => {
  let visualService: VisualRegressionService;

  test.beforeAll(() => {
    visualService = new VisualRegressionService();
  });

  test('VISUAL-001: Homepage visual validation', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await visualService.captureScreenshot(page, 'homepage');
    const result = await visualService.compare('homepage');
    logger.info(`Homepage visual diff: ${result.diffPercentage}%`);
    expect(result.hasDiff).toBe(false);
  });

  test('VISUAL-002: Login page visual validation', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    await visualService.captureScreenshot(page, 'login-page');
    const result = await visualService.compare('login-page');
    logger.info(`Login page visual diff: ${result.diffPercentage}%`);
    expect(result.hasDiff).toBe(false);
  });

  test('VISUAL-003: Product page visual validation', async ({ page }) => {
    await page.goto('/products/1');
    await page.waitForLoadState('networkidle');
    await visualService.captureScreenshot(page, 'product-page');
    const result = await visualService.compare('product-page');
    logger.info(`Product page visual diff: ${result.diffPercentage}%`);
    expect(result.hasDiff).toBe(false);
  });

  test('VISUAL-004: Mobile responsive visual validation', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await visualService.captureScreenshot(page, 'homepage-mobile');
    const result = await visualService.compare('homepage-mobile');
    logger.info(`Mobile homepage visual diff: ${result.diffPercentage}%`);
    expect(result.hasDiff).toBe(false);
  });
});
