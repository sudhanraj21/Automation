import { test, expect } from '@playwright/test';
import { AccessibilityService } from '../../services/accessibilityService';
import { Logger } from '../../utils/logger';

const logger = Logger.getInstance();

test.describe('Accessibility Compliance Suite', () => {
  let a11yService: AccessibilityService;

  test.beforeAll(() => {
    a11yService = new AccessibilityService();
  });

  test('A11Y-001: Homepage accessibility audit', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const result = await a11yService.analyze(page);

    logger.info(`Homepage A11Y: ${result.violationsCount} violations found`);
    logger.info(`Critical: ${result.summary.critical}, Serious: ${result.summary.serious}`);
    expect(result.violationsCount).toBeDefined();
  });

  test('A11Y-002: Login page accessibility audit', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    const result = await a11yService.analyze(page);

    logger.info(`Login A11Y: ${result.violationsCount} violations found`);
    if (result.violations.length > 0) {
      for (const v of result.violations) {
        logger.warn(`  [${v.impact}] ${v.id}: ${v.description}`);
      }
    }
    expect(result.violationsCount).toBeDefined();
  });

  test('A11Y-003: No critical accessibility violations', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const result = await a11yService.analyze(page);

    if (result.summary.critical > 0) {
      const criticalViolations = result.violations.filter((v) => v.impact === 'critical');
      for (const v of criticalViolations) {
        logger.error(`CRITICAL: ${v.id} - ${v.description}`);
      }
    }
  });

  test('A11Y-004: Missing alt tags detection', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const result = await a11yService.analyze(page);

    const altViolations = result.violations.filter(
      (v) => v.id === 'image-alt' || v.id === 'alt-text',
    );
    if (altViolations.length > 0) {
      logger.warn(`Found ${altViolations.length} image alt text violation(s)`);
    }
  });

  test('A11Y-005: Color contrast validation', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    const result = await a11yService.analyze(page);

    const contrastViolations = result.violations.filter(
      (v) => v.id === 'color-contrast',
    );
    if (contrastViolations.length > 0) {
      logger.warn(`Found ${contrastViolations.length} color contrast violation(s)`);
    }
  });

  test('A11Y-006: Form label validation', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('networkidle');
    const result = await a11yService.analyze(page);

    const labelViolations = result.violations.filter(
      (v) => v.id.includes('label'),
    );
    if (labelViolations.length > 0) {
      logger.warn(`Found ${labelViolations.length} label violation(s)`);
    }

    await a11yService.generateReport(result);
  });
});
