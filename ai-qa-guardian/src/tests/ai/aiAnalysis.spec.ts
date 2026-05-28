import { test, expect } from '@playwright/test';
import { AiDefectAnalyzer, DefectInput } from '../../ai/aiDefectAnalyzer';
import { Logger } from '../../utils/logger';

const logger = Logger.getInstance();

test.describe('AI Defect Analysis Engine', () => {
  let analyzer: AiDefectAnalyzer;

  test.beforeAll(() => {
    analyzer = new AiDefectAnalyzer();
  });

  test('AI-001: Analyze UI test failures', async () => {
    const input: DefectInput = {
      failedTests: [
        {
          testName: 'Login with valid credentials',
          error: 'TimeoutError: page.waitForSelector timed out after 30000ms waiting for selector "#submit-btn"',
        },
        {
          testName: 'Add to cart',
          error: 'Error: expect(received).toBeVisible() - Element not found in DOM',
        },
      ],
      apiFailures: [],
    };

    const report = await analyzer.analyze(input);
    logger.info(`AI Analysis: ${report.defects.length} defects found`);
    expect(report.defects.length).toBeGreaterThan(0);
    expect(report.overallHealth).toBeDefined();
  });

  test('AI-002: Analyze API failures', async () => {
    const input: DefectInput = {
      failedTests: [],
      apiFailures: [
        {
          endpoint: '/api/users',
          statusCode: 500,
          error: 'Internal Server Error',
        },
        {
          endpoint: '/api/orders',
          statusCode: 503,
          error: 'Service Unavailable',
        },
      ],
    };

    const report = await analyzer.analyze(input);
    const apiDefects = report.defects.filter((d) => d.affectedArea === 'API');
    expect(apiDefects.length).toBeGreaterThan(0);
    logger.info(`API defects analyzed: ${apiDefects.length}`);
  });

  test('AI-003: Analyze performance issues', async () => {
    const input: DefectInput = {
      failedTests: [],
      apiFailures: [],
      performanceMetrics: {
        'homepage': 4200,
        'login': 3100,
        'checkout': 5600,
      },
    };

    const report = await analyzer.analyze(input);
    expect(report.defects.length).toBeGreaterThan(0);
    logger.info(`Performance analysis complete`);
  });

  test('AI-004: Analyze accessibility violations', async () => {
    const input: DefectInput = {
      failedTests: [],
      apiFailures: [],
      accessibilityViolations: [
        {
          id: 'color-contrast',
          impact: 'serious',
          description: 'Elements must have sufficient color contrast',
        },
        {
          id: 'image-alt',
          impact: 'critical',
          description: 'Images must have alternate text',
        },
      ],
    };

    const report = await analyzer.analyze(input);
    expect(report.defects.length).toBeGreaterThan(0);
    logger.info(`Accessibility analysis complete`);
  });

  test('AI-005: Analyze visual diffs', async () => {
    const input: DefectInput = {
      failedTests: [],
      apiFailures: [],
      visualDiffs: [
        { pageName: 'homepage', diffPercentage: 12.5 },
        { pageName: 'login-page', diffPercentage: 3.2 },
      ],
    };

    const report = await analyzer.analyze(input);
    expect(report.defects.length).toBeGreaterThan(0);
    logger.info(`Visual diff analysis complete`);
  });

  test('AI-006: Generate comprehensive AI report', async () => {
    const input: DefectInput = {
      failedTests: [
        {
          testName: 'User Registration',
          error: 'Error: Element not found - #register-form',
        },
      ],
      apiFailures: [
        {
          endpoint: '/api/login',
          statusCode: 503,
          error: 'Service Unavailable',
        },
      ],
      performanceMetrics: {
        'dashboard': 4500,
      },
      accessibilityViolations: [
        {
          id: 'aria-required-children',
          impact: 'critical',
          description: 'ARIA attributes must have required children',
        },
      ],
      visualDiffs: [
        { pageName: 'dashboard', diffPercentage: 8.1 },
      ],
    };

    const report = await analyzer.analyze(input);
    await analyzer.generateReport(report);

    expect(report.defects.length).toBeGreaterThan(0);
    expect(report.recommendations.length).toBeGreaterThan(0);
    logger.info(`Comprehensive AI report generated with ${report.defects.length} defects`);
  });
});
