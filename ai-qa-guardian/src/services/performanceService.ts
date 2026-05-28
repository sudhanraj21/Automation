import { Page } from '@playwright/test';
import { Logger } from '../utils/logger';

export interface PerformanceMetrics {
  url: string;
  pageLoadTime: number;
  domContentLoadedTime: number;
  firstContentfulPaint: number;
  largestContentfulPaint: number;
  slowestRequest: {
    url: string;
    duration: number;
  } | null;
  failedRequests: number;
  totalRequests: number;
  timestamp: string;
}

export interface PerformanceTrend {
  metrics: PerformanceMetrics[];
  averageLoadTime: number;
  averageFCP: number;
  averageLCP: number;
  trend: 'improving' | 'stable' | 'degrading';
}

export class PerformanceService {
  private logger: Logger;

  constructor() {
    this.logger = Logger.getInstance();
  }

  async captureMetrics(page: Page): Promise<PerformanceMetrics> {
    this.logger.info('Capturing performance metrics');

    const metrics = await page.evaluate(() => {
      const perf = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];

      let slowest: { url: string; duration: number } | null = null;
      let failedCount = 0;

      for (const resource of resources) {
        if (resource.duration > (slowest?.duration || 0)) {
          slowest = { url: resource.name, duration: resource.duration };
        }
        if (resource.responseStatus && resource.responseStatus >= 400) {
          failedCount++;
        }
      }

      const paintEntries = performance.getEntriesByType('paint');
      const fcp = paintEntries.find((e) => e.name === 'first-contentful-paint');

      return {
        pageLoadTime: perf.loadEventEnd - perf.startTime,
        domContentLoadedTime: perf.domContentLoadedEventEnd - perf.startTime,
        firstContentfulPaint: fcp?.startTime || 0,
        totalRequests: resources.length,
        failedRequests: failedCount,
        slowest,
      };
    });

    const lcp = await this.getLargestContentfulPaint(page);

    return {
      url: page.url(),
      pageLoadTime: metrics.pageLoadTime,
      domContentLoadedTime: metrics.domContentLoadedTime,
      firstContentfulPaint: metrics.firstContentfulPaint,
      largestContentfulPaint: lcp,
      slowestRequest: metrics.slowest,
      failedRequests: metrics.failedRequests,
      totalRequests: metrics.totalRequests,
      timestamp: new Date().toISOString(),
    };
  }

  private async getLargestContentfulPaint(page: Page): Promise<number> {
    try {
      return await page.evaluate(() => {
        return new Promise<number>((resolve) => {
          if (performance.getEntriesByType('largest-contentful-paint').length > 0) {
            const entries = performance.getEntriesByType('largest-contentful-paint');
            resolve(entries[entries.length - 1]?.startTime || 0);
          } else {
            resolve(0);
          }
        });
      });
    } catch {
      return 0;
    }
  }

  async analyzePerformanceBudget(
    metrics: PerformanceMetrics,
    budgets: { load: number; fcp: number; lcp: number },
  ): Promise<{ passed: boolean; violations: string[] }> {
    const violations: string[] = [];

    if (metrics.pageLoadTime > budgets.load) {
      violations.push(
        `Page load time ${metrics.pageLoadTime.toFixed(0)}ms exceeds budget of ${budgets.load}ms`,
      );
    }
    if (metrics.firstContentfulPaint > budgets.fcp && metrics.firstContentfulPaint > 0) {
      violations.push(
        `FCP ${metrics.firstContentfulPaint.toFixed(0)}ms exceeds budget of ${budgets.fcp}ms`,
      );
    }
    if (metrics.largestContentfulPaint > budgets.lcp && metrics.largestContentfulPaint > 0) {
      violations.push(
        `LCP ${metrics.largestContentfulPaint.toFixed(0)}ms exceeds budget of ${budgets.lcp}ms`,
      );
    }
    if (metrics.failedRequests > 0) {
      violations.push(`Found ${metrics.failedRequests} failed request(s)`);
    }

    return {
      passed: violations.length === 0,
      violations,
    };
  }

  calculateTrend(metricsList: PerformanceMetrics[]): PerformanceTrend {
    if (metricsList.length < 2) {
      return {
        metrics: metricsList,
        averageLoadTime: metricsList[0]?.pageLoadTime || 0,
        averageFCP: metricsList[0]?.firstContentfulPaint || 0,
        averageLCP: metricsList[0]?.largestContentfulPaint || 0,
        trend: 'stable',
      };
    }

    const recent = metricsList.slice(-5);
    const avgLoad = recent.reduce((s, m) => s + m.pageLoadTime, 0) / recent.length;
    const avgFCP = recent.reduce((s, m) => s + m.firstContentfulPaint, 0) / recent.length;
    const avgLCP = recent.reduce((s, m) => s + m.largestContentfulPaint, 0) / recent.length;

    const firstHalf = recent.slice(0, Math.floor(recent.length / 2));
    const secondHalf = recent.slice(Math.floor(recent.length / 2));
    const firstAvg = firstHalf.reduce((s, m) => s + m.pageLoadTime, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((s, m) => s + m.pageLoadTime, 0) / secondHalf.length;

    let trend: 'improving' | 'stable' | 'degrading' = 'stable';
    const diff = secondAvg - firstAvg;
    if (diff < -100) trend = 'improving';
    else if (diff > 100) trend = 'degrading';

    return { metrics: recent, averageLoadTime: avgLoad, averageFCP: avgFCP, averageLCP: avgLCP, trend };
  }
}
