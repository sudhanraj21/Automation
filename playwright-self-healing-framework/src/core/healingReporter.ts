import { HealingResult } from './smartLocator';
import fs from 'fs-extra';
import path from 'path';
import { Logger } from '../utils/logger';

interface HealingReport {
  timestamp: string;
  summary: {
    totalHealingAttempts: number;
    successfulHeals: number;
    failedHeals: number;
    successRate: number;
  };
  healings: HealingResult[];
  failures: HealingResult[];
}

export class HealingReporter {
  private healings: HealingResult[] = [];
  private failures: HealingResult[] = [];
  private logger: Logger;

  constructor() {
    this.logger = Logger.getInstance();
  }

  async addHealing(result: HealingResult): Promise<void> {
    this.healings.push(result);
    this.logger.info(`Healing recorded: ${result.originalLocator} -> ${result.healedLocator}`);
  }

  async addFailure(result: HealingResult): Promise<void> {
    this.failures.push(result);
    this.logger.error(`Healing failure recorded: ${result.originalLocator}`);
  }

  async generateReport(): Promise<string> {
    const reportDir = path.resolve(__dirname, '../../reports');
    fs.ensureDirSync(reportDir);

    const total = this.healings.length + this.failures.length;
    const successRate = total > 0 ? (this.healings.length / total) * 100 : 0;

    const report: HealingReport = {
      timestamp: new Date().toISOString(),
      summary: {
        totalHealingAttempts: total,
        successfulHeals: this.healings.length,
        failedHeals: this.failures.length,
        successRate: parseFloat(successRate.toFixed(2)),
      },
      healings: this.healings,
      failures: this.failures,
    };

    const jsonPath = path.join(reportDir, 'healing-report.json');
    fs.writeJsonSync(jsonPath, report, { spaces: 2 });

    const mdPath = path.join(reportDir, 'healing-report.md');
    const mdContent = this.generateMarkdown(report);
    fs.writeFileSync(mdPath, mdContent);

    const htmlPath = path.join(reportDir, 'healing-report.html');
    const htmlContent = this.generateHtml(report);
    fs.writeFileSync(htmlPath, htmlContent);

    this.logger.info(`Healing reports generated: ${jsonPath}, ${mdPath}, ${htmlPath}`);
    return jsonPath;
  }

  private generateMarkdown(report: HealingReport): string {
    let md = `# Self-Healing Framework Report\n\n`;
    md += `**Generated:** ${report.timestamp}\n\n`;
    md += `## Summary\n\n`;
    md += `| Metric | Value |\n|--------|-------|\n`;
    md += `| Total Attempts | ${report.summary.totalHealingAttempts} |\n`;
    md += `| Successful | ${report.summary.successfulHeals} |\n`;
    md += `| Failed | ${report.summary.failedHeals} |\n`;
    md += `| Success Rate | ${report.summary.successRate}% |\n\n`;

    if (report.healings.length > 0) {
      md += `## Successful Healings\n\n`;
      md += `| Original | Healed | Strategy | Confidence |\n|----------|--------|----------|------------|\n`;
      for (const h of report.healings) {
        md += `| \`${h.originalLocator}\` | \`${h.healedLocator}\` | ${h.strategy} | ${(h.confidence * 100).toFixed(0)}% |\n`;
      }
      md += '\n';
    }

    if (report.failures.length > 0) {
      md += `## Failed Healings\n\n`;
      for (const f of report.failures) {
        md += `- \`${f.originalLocator}\`\n`;
      }
      md += '\n';
    }

    return md;
  }

  private generateHtml(report: HealingReport): string {
    const healRows = report.healings
      .map(
        (h) => `<tr>
        <td><code>${h.originalLocator}</code></td>
        <td><code>${h.healedLocator}</code></td>
        <td>${h.strategy}</td>
        <td>${(h.confidence * 100).toFixed(0)}%</td>
        <td><span class="success">✓</span></td>
      </tr>`,
      )
      .join('');

    const failRows = report.failures
      .map(
        (f) => `<tr>
        <td><code>${f.originalLocator}</code></td>
        <td colspan="4"><span class="failure">✗ Could not heal</span></td>
      </tr>`,
      )
      .join('');

    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>Self-Healing Report</title>
<style>
  body { font-family: Arial, sans-serif; margin: 20px; }
  h1 { color: #333; }
  .summary { background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 15px 0; }
  table { width: 100%; border-collapse: collapse; margin: 15px 0; }
  th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
  th { background: #4a90d9; color: white; }
  .success { color: #28a745; font-weight: bold; }
  .failure { color: #dc3545; font-weight: bold; }
  code { background: #e8e8e8; padding: 2px 4px; border-radius: 3px; }
</style></head>
<body>
  <h1>Self-Healing Framework Report</h1>
  <p>Generated: ${report.timestamp}</p>
  <div class="summary">
    <h2>Summary</h2>
    <p>Total Attempts: ${report.summary.totalHealingAttempts}</p>
    <p>Successful: ${report.summary.successfulHeals}</p>
    <p>Failed: ${report.summary.failedHeals}</p>
    <p>Success Rate: ${report.summary.successRate}%</p>
  </div>
  <h2>Healing Results</h2>
  <table>
    <tr><th>Original Locator</th><th>Healed Locator</th><th>Strategy</th><th>Confidence</th><th>Status</th></tr>
    ${healRows}
    ${failRows}
  </table>
</body></html>`;
  }
}
