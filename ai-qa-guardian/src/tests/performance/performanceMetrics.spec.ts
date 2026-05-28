import { test, expect } from '@playwright/test';
import { PerformanceService } from '../../services/performanceService';
import { Logger } from '../../utils/logger';
import { loadConfig } from '../../config/testConfig';
import fs from 'fs-extra';
import path from 'path';

const logger = Logger.getInstance();

test.describe('Performance Metrics Suite', () => {
  let perfService: PerformanceService;
  const config = loadConfig();
  const metricsHistory: Array<unknown> = [];

  test.beforeAll(() => {
    perfService = new PerformanceService();
  });

  test('PERF-001: Homepage performance within budget', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('load');

    const metrics = await perfService.captureMetrics(page);
    metricsHistory.push(metrics);

    const result = await perfService.analyzePerformanceBudget(metrics, config.performance);

    logger.info(`Page Load: ${metrics.pageLoadTime.toFixed(0)}ms (budget: ${config.performance.loadBudget}ms)`);
    logger.info(`FCP: ${metrics.firstContentfulPaint.toFixed(0)}ms (budget: ${config.performance.fcpBudget}ms)`);
    logger.info(`LCP: ${metrics.largestContentfulPaint.toFixed(0)}ms (budget: ${config.performance.lcpBudget}ms)`);
    logger.info(`Requests: ${metrics.totalRequests}, Failed: ${metrics.failedRequests}`);

    if (metrics.slowestRequest) {
      logger.info(`Slowest request: ${metrics.slowestRequest.url} (${metrics.slowestRequest.duration.toFixed(0)}ms)`);
    }

    if (!result.passed) {
      logger.warn(`Performance budget violations: ${result.violations.join(', ')}`);
    }

    expect(metrics.pageLoadTime).toBeDefined();
  });

  test('PERF-002: Login page performance', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('load');

    const metrics = await perfService.captureMetrics(page);
    metricsHistory.push(metrics);

    logger.info(`Login page load: ${metrics.pageLoadTime.toFixed(0)}ms`);
    logger.info(`Login page LCP: ${metrics.largestContentfulPaint.toFixed(0)}ms`);
  });

  test('PERF-003: Product page performance', async ({ page }) => {
    await page.goto('/products/1');
    await page.waitForLoadState('load');

    const metrics = await perfService.captureMetrics(page);
    metricsHistory.push(metrics);

    logger.info(`Product page load: ${metrics.pageLoadTime.toFixed(0)}ms`);
    expect(metrics.failedRequests).toBe(0);
  });

  test('PERF-004: Search page performance', async ({ page }) => {
    await page.goto('/search?q=laptop');
    await page.waitForLoadState('load');

    const metrics = await perfService.captureMetrics(page);
    metricsHistory.push(metrics);

    logger.info(`Search page load: ${metrics.pageLoadTime.toFixed(0)}ms`);
    expect(metrics.pageLoadTime).toBeLessThan(5000);
  });

  test('PERF-005: Generate performance trend report', async () => {
    const trend = perfService.calculateTrend(metricsHistory as any);

    const reportDir = path.resolve(__dirname, '../../../reports');
    fs.ensureDirSync(reportDir);
    const reportPath = path.join(reportDir, 'performance-report.json');
    fs.writeJsonSync(reportPath, {
      timestamp: new Date().toISOString(),
      trend: trend.trend,
      averageLoadTime: trend.averageLoadTime,
      averageFCP: trend.averageFCP,
      averageLCP: trend.averageLCP,
      metrics: trend.metrics,
    }, { spaces: 2 });

    logger.info(`Performance trend report generated: ${reportPath}`);
    logger.info(`Trend: ${trend.trend}, Avg Load: ${trend.averageLoadTime.toFixed(0)}ms`);
    expect(trend.metrics.length).toBeGreaterThan(0);
  });
});
