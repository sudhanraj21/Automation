import { Page } from '@playwright/test';
import fs from 'fs-extra';
import path from 'path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';
import { Logger } from '../utils/logger';

export interface VisualDiffResult {
  pageName: string;
  hasDiff: boolean;
  diffPercentage: number;
  diffPixels: number;
  baselinePath: string;
  currentPath: string;
  diffPath: string;
  mismatchedElements?: string[];
}

export class VisualRegressionService {
  private logger: Logger;
  private baselineDir: string;
  private currentDir: string;
  private diffDir: string;

  constructor() {
    this.logger = Logger.getInstance();
    this.baselineDir = path.resolve(__dirname, '../../visual-baseline');
    this.currentDir = path.resolve(__dirname, '../../visual-current');
    this.diffDir = path.resolve(__dirname, '../../visual-diff');
    fs.ensureDirSync(this.baselineDir);
    fs.ensureDirSync(this.currentDir);
    fs.ensureDirSync(this.diffDir);
  }

  async captureScreenshot(page: Page, pageName: string): Promise<string> {
    const filePath = path.join(this.currentDir, `${pageName}.png`);
    await page.screenshot({ path: filePath, fullPage: true });
    this.logger.info(`Captured screenshot: ${filePath}`);
    return filePath;
  }

  async saveBaseline(page: Page, pageName: string): Promise<string> {
    const filePath = path.join(this.baselineDir, `${pageName}.png`);
    await page.screenshot({ path: filePath, fullPage: true });
    this.logger.info(`Saved baseline: ${filePath}`);
    return filePath;
  }

  async compare(pageName: string, threshold = 0.05): Promise<VisualDiffResult> {
    const baselinePath = path.join(this.baselineDir, `${pageName}.png`);
    const currentPath = path.join(this.currentDir, `${pageName}.png`);
    const diffPath = path.join(this.diffDir, `${pageName}-diff.png`);

    if (!fs.existsSync(baselinePath)) {
      this.logger.warn(`Baseline not found for ${pageName}, creating from current`);
      fs.copySync(currentPath, baselinePath);
      return {
        pageName,
        hasDiff: false,
        diffPercentage: 0,
        diffPixels: 0,
        baselinePath,
        currentPath,
        diffPath,
      };
    }

    if (!fs.existsSync(currentPath)) {
      return {
        pageName,
        hasDiff: true,
        diffPercentage: 100,
        diffPixels: 0,
        baselinePath,
        currentPath,
        diffPath,
        mismatchedElements: ['Current screenshot not found'],
      };
    }

    const baselineBuffer = fs.readFileSync(baselinePath);
    const currentBuffer = fs.readFileSync(currentPath);

    const baseline = PNG.sync.read(baselineBuffer);
    const current = PNG.sync.read(currentBuffer);

    const width = Math.max(baseline.width, current.width);
    const height = Math.max(baseline.height, current.height);
    const diff = new PNG({ width, height });

    const mismatchedPixels = pixelmatch(
      baseline.data,
      current.data,
      diff.data,
      width,
      height,
      { threshold: 0.1 },
    );

    const totalPixels = width * height;
    const diffPercentage = (mismatchedPixels / totalPixels) * 100;

    fs.writeFileSync(diffPath, PNG.sync.write(diff));

    const hasDiff = diffPercentage > threshold;

    this.logger.info(
      `Visual diff for ${pageName}: ${diffPercentage.toFixed(2)}% changed (threshold: ${threshold * 100}%)`,
    );

    return {
      pageName,
      hasDiff,
      diffPercentage: parseFloat(diffPercentage.toFixed(4)),
      diffPixels: mismatchedPixels,
      baselinePath,
      currentPath,
      diffPath,
    };
  }

  async generateReport(results: VisualDiffResult[]): Promise<string> {
    const reportPath = path.resolve(__dirname, '../../reports/visual-regression-report.json');
    const report = {
      timestamp: new Date().toISOString(),
      totalPages: results.length,
      pagesWithDiff: results.filter((r) => r.hasDiff).length,
      results,
    };
    fs.writeJsonSync(reportPath, report, { spaces: 2 });
    this.logger.info(`Visual regression report generated: ${reportPath}`);
    return reportPath;
  }
}
