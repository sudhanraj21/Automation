import { test, expect } from '@playwright/test';
import { SmartLocator } from '../core/smartLocator';
import { Logger } from '../utils/logger';

const logger = Logger.getInstance();

test.describe('Self-Healing Framework Demo @healing @demo', () => {
  test('SH-001: Heal a broken ID locator', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const smart = new SmartLocator(page);

    const brokenId = '#broken-submit-button';

    try {
      const { locator, healed } = await smart.locate(brokenId);
      expect(locator).toBeDefined();

      if (healed) {
        logger.info(`SUCCESS: Healed "${healed.originalLocator}" -> "${healed.healedLocator}" (${healed.strategy}, ${(healed.confidence * 100).toFixed(0)}%)`);
      } else {
        logger.info('Primary locator worked (expected failure for demo)');
      }
    } catch (error) {
      logger.error(`Healing failed for ${brokenId}: ${error}`);
      throw error;
    }
  });

  test('SH-002: Heal a broken CSS class locator', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const smart = new SmartLocator(page);
    const brokenClass = '.old-button-class';

    try {
      const { locator, healed } = await smart.locate(brokenClass);
      expect(locator).toBeDefined();

      if (healed) {
        logger.info(`SUCCESS: Healed "${healed.originalLocator}" -> "${healed.healedLocator}" (${healed.strategy})`);
        expect(healed.confidence).toBeGreaterThan(0.3);
      }
    } catch (error) {
      logger.error(`Healing failed for ${brokenClass}: ${error}`);
      throw error;
    }
  });

  test('SH-003: Heal using data-testid fallback', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const smart = new SmartLocator(page);
    const selector = '#nonexistent-login-btn';

    const { locator, healed } = await smart.locate(selector);
    expect(locator).toBeDefined();

    if (healed) {
      logger.info(`Healed via data-testid: ${healed.healedLocator}`);
      expect(healed.strategy).toMatch(/data-testid|aria-label|role/i);
    }
  });

  test('SH-004: Heal a form input locator', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');

    const smart = new SmartLocator(page);

    await smart.fill('#broken-email-input', 'test@example.com');
    await smart.fill('#broken-password-input', 'password123');

    expect(await smart.isVisible('[data-testid="submit"]')).toBeTruthy();

    logger.info('Form inputs healed successfully');
  });

  test('SH-005: Click a healed button', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const smart = new SmartLocator(page);

    const brokenSelector = '#broken-cta-button';
    await smart.click(brokenSelector);

    await page.waitForTimeout(500);
    logger.info(`Clicked healed button: ${brokenSelector}`);
  });

  test('SH-006: Generate healing report', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    const smart = new SmartLocator(page);

    const selectors = [
      '#broken-submit-button',
      '#nonexistent-login-btn',
      '.old-button-class',
    ];

    for (const selector of selectors) {
      try {
        await smart.locate(selector);
      } catch {
        logger.warn(`Could not heal: ${selector}`);
      }
    }

    const reportPath = await smart.generateReport();
    logger.info(`Healing report generated: ${reportPath}`);
    expect(reportPath).toBeTruthy();
  });
});
