import { Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { Logger } from '../utils/logger';
import fs from 'fs-extra';
import path from 'path';

export interface AccessibilityViolation {
  id: string;
  impact: string;
  description: string;
  help: string;
  helpUrl: string;
  tags: string[];
  elements: string[];
}

export interface AccessibilityResult {
  url: string;
  violations: AccessibilityViolation[];
  passes: number;
  violationsCount: number;
  timestamp: string;
  summary: {
    critical: number;
    serious: number;
    moderate: number;
    minor: number;
  };
}

export class AccessibilityService {
  private logger: Logger;

  constructor() {
    this.logger = Logger.getInstance();
  }

  async analyze(page: Page): Promise<AccessibilityResult> {
    this.logger.info('Running accessibility analysis');

    const results = await new AxeBuilder({ page }).analyze();

    const violations: AccessibilityViolation[] = results.violations.map((v) => ({
      id: v.id,
      impact: v.impact || 'unknown',
      description: v.description,
      help: v.help,
      helpUrl: v.helpUrl,
      tags: v.tags,
      elements: v.nodes.map((n) => n.html),
    }));

    const summary = { critical: 0, serious: 0, moderate: 0, minor: 0 };
    for (const v of violations) {
      if (v.impact === 'critical') summary.critical++;
      else if (v.impact === 'serious') summary.serious++;
      else if (v.impact === 'moderate') summary.moderate++;
      else if (v.impact === 'minor') summary.minor++;
    }

    return {
      url: page.url(),
      violations,
      passes: results.passes.length,
      violationsCount: violations.length,
      timestamp: new Date().toISOString(),
      summary,
    };
  }

  async generateReport(result: AccessibilityResult): Promise<string> {
    const reportDir = path.resolve(__dirname, '../../reports');
    fs.ensureDirSync(reportDir);
    const reportPath = path.join(reportDir, 'accessibility-report.json');
    fs.writeJsonSync(reportPath, result, { spaces: 2 });
    this.logger.info(`Accessibility report generated: ${reportPath}`);

    const htmlReport = this.generateHtmlReport(result);
    const htmlPath = path.join(reportDir, 'accessibility-report.html');
    fs.writeFileSync(htmlPath, htmlReport);

    return reportPath;
  }

  private generateHtmlReport(result: AccessibilityResult): string {
    const violationsHtml = result.violations
      .map(
        (v) => `
      <div class="violation ${v.impact}">
        <h3>${v.id}</h3>
        <p><strong>Impact:</strong> ${v.impact}</p>
        <p><strong>Description:</strong> ${v.description}</p>
        <p><strong>Help:</strong> <a href="${v.helpUrl}">${v.help}</a></p>
        <p><strong>Tags:</strong> ${v.tags.join(', ')}</p>
        <details>
          <summary>Affected Elements (${v.elements.length})</summary>
          <ul>${v.elements.map((e) => `<li><code>${e}</code></li>`).join('')}</ul>
        </details>
      </div>`,
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Accessibility Report</title>
<style>
  body { font-family: Arial, sans-serif; margin: 20px; }
  .summary { background: #f0f0f0; padding: 15px; border-radius: 5px; }
  .critical { border-left: 5px solid #dc3545; padding: 10px; margin: 10px 0; }
  .serious { border-left: 5px solid #fd7e14; padding: 10px; margin: 10px 0; }
  .moderate { border-left: 5px solid #ffc107; padding: 10px; margin: 10px 0; }
  .minor { border-left: 5px solid #17a2b8; padding: 10px; margin: 10px 0; }
  code { background: #e8e8e8; padding: 2px 4px; border-radius: 3px; font-size: 12px; }
</style></head>
<body>
  <h1>Accessibility Report</h1>
  <p>URL: ${result.url}</p>
  <p>Generated: ${result.timestamp}</p>
  <div class="summary">
    <h2>Summary</h2>
    <p>Violations: ${result.violationsCount}</p>
    <p>Passes: ${result.passes}</p>
    <p>Critical: ${result.summary.critical} | Serious: ${result.summary.serious} | Moderate: ${result.summary.moderate} | Minor: ${result.summary.minor}</p>
  </div>
  <h2>Violations</h2>
  ${violationsHtml || '<p>No violations found.</p>'}
</body></html>`;
  }
}
