import { Logger } from '../utils/logger';
import fs from 'fs-extra';
import path from 'path';

export interface DefectInput {
  failedTests: Array<{
    testName: string;
    error: string;
    screenshot?: string;
  }>;
  apiFailures: Array<{
    endpoint: string;
    statusCode: number;
    error: string;
  }>;
  performanceMetrics?: Record<string, number>;
  accessibilityViolations?: Array<{
    id: string;
    impact: string;
    description: string;
  }>;
  visualDiffs?: Array<{
    pageName: string;
    diffPercentage: number;
  }>;
}

export interface DefectAnalysis {
  severity: 'critical' | 'high' | 'medium' | 'low';
  rootCause: string;
  businessImpact: string;
  recommendedFix: string;
  affectedArea: string;
  confidence: number;
}

export interface AiReport {
  timestamp: string;
  summary: string;
  defects: DefectAnalysis[];
  overallHealth: 'healthy' | 'warning' | 'critical';
  recommendations: string[];
}

export class AiDefectAnalyzer {
  private logger: Logger;
  private useOpenAi: boolean;
  private apiKey: string;

  constructor() {
    this.logger = Logger.getInstance();
    this.apiKey = process.env.OPENAI_API_KEY || '';
    this.useOpenAi = this.apiKey.length > 0;
  }

  async analyze(input: DefectInput): Promise<AiReport> {
    this.logger.info('Starting AI defect analysis');

    if (this.useOpenAi) {
      return await this.analyzeWithOpenAI(input);
    }
    return this.analyzeWithRules(input);
  }

  private async analyzeWithOpenAI(input: DefectInput): Promise<AiReport> {
    try {
      const { default: OpenAI } = await import('openai');
      const openai = new OpenAI({ apiKey: this.apiKey });

      const prompt = this.buildPrompt(input);

      const response = await openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4',
        messages: [
          {
            role: 'system',
            content: `You are a Senior QA Engineer and AI Defect Analyst. Analyze the test failures and generate a structured defect report. Provide severity, root cause, business impact, and recommended fix for each defect.`,
          },
          { role: 'user', content: prompt },
        ],
        temperature: 0.3,
        max_tokens: 2000,
      });

      const content = response.choices[0]?.message?.content || '';
      return this.parseAiResponse(content, input);
    } catch (error) {
      this.logger.warn(`OpenAI analysis failed: ${error}. Falling back to rules engine.`);
      return this.analyzeWithRules(input);
    }
  }

  private analyzeWithRules(input: DefectInput): AiReport {
    const defects: DefectAnalysis[] = [];

    for (const test of input.failedTests) {
      defects.push(this.analyzeFailedTest(test));
    }

    for (const api of input.apiFailures) {
      defects.push(this.analyzeApiFailure(api));
    }

    if (input.performanceMetrics) {
      defects.push(this.analyzePerformance(input.performanceMetrics));
    }

    if (input.accessibilityViolations) {
      for (const v of input.accessibilityViolations) {
        defects.push(this.analyzeAccessibility(v));
      }
    }

    if (input.visualDiffs) {
      for (const v of input.visualDiffs) {
        defects.push(this.analyzeVisualDiff(v));
      }
    }

    const criticalCount = defects.filter((d) => d.severity === 'critical').length;
    const highCount = defects.filter((d) => d.severity === 'high').length;

    let overallHealth: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (criticalCount > 0) overallHealth = 'critical';
    else if (highCount > 1) overallHealth = 'warning';

    return {
      timestamp: new Date().toISOString(),
      summary: `Found ${defects.length} defect(s): ${criticalCount} critical, ${highCount} high. Overall health: ${overallHealth}.`,
      defects,
      overallHealth,
      recommendations: this.generateRecommendations(defects),
    };
  }

  private analyzeFailedTest(test: { testName: string; error: string; screenshot?: string }): DefectAnalysis {
    const errorLower = test.error.toLowerCase();
    let severity: DefectAnalysis['severity'] = 'medium';
    let rootCause = 'Unknown test failure';
    let businessImpact = 'Unknown impact';
    let affectedArea = 'UI';

    if (errorLower.includes('timeout') || errorLower.includes('navigation')) {
      severity = 'high';
      rootCause = 'Page or element timed out – possible performance degradation or DOM change';
      businessImpact = 'Users may experience slow page loads or broken interactions';
      affectedArea = 'Performance';
    } else if (errorLower.includes('404') || errorLower.includes('not found')) {
      severity = 'critical';
      rootCause = 'Resource or page not found – possible broken deployment or removed endpoint';
      businessImpact = 'Users cannot access critical features, leading to drop-offs';
      affectedArea = 'UI/API';
    } else if (errorLower.includes('auth') || errorLower.includes('login') || errorLower.includes('401') || errorLower.includes('403')) {
      severity = 'critical';
      rootCause = 'Authentication or authorization failure – possible session or token issue';
      businessImpact = 'Users cannot log in, blocking all authenticated workflows';
      affectedArea = 'Authentication';
    } else if (errorLower.includes('selector') || errorLower.includes('locator') || errorLower.includes('element')) {
      severity = 'high';
      rootCause = 'Element locator broken – possible UI change or A/B test deployment';
      businessImpact = 'Automated flows break, requiring manual maintenance';
      affectedArea = 'UI';
    }

    return {
      severity,
      rootCause,
      businessImpact,
      recommendedFix: `Investigate test: ${test.testName}. Error: ${test.error}. Check recent deployments for changes.`,
      affectedArea,
      confidence: 0.75,
    };
  }

  private analyzeApiFailure(api: { endpoint: string; statusCode: number; error: string }): DefectAnalysis {
    let severity: DefectAnalysis['severity'] = 'high';
    let rootCause = `API ${api.endpoint} returned ${api.statusCode}`;
    let businessImpact = 'Backend service may be degraded';

    if (api.statusCode >= 500) {
      severity = 'critical';
      rootCause = `Server error on ${api.endpoint} – possible backend crash or database issue`;
      businessImpact = 'Core service unavailable, affecting all dependent features';
    } else if (api.statusCode === 429) {
      severity = 'high';
      rootCause = `Rate limiting on ${api.endpoint} – possible traffic spike`;
      businessImpact = 'Users may experience throttling or blocked requests';
    } else if (api.statusCode >= 400) {
      severity = 'high';
      rootCause = `Client error on ${api.endpoint} – possible contract change or missing data`;
      businessImpact = 'API consumers may break, causing data inconsistency';
    }

    return {
      severity,
      rootCause,
      businessImpact,
      recommendedFix: `Review API ${api.endpoint}. Check server logs, verify request/response contract, validate recent deployments.`,
      affectedArea: 'API',
      confidence: 0.85,
    };
  }

  private analyzePerformance(metrics: Record<string, number>): DefectAnalysis {
    const slowPages = Object.entries(metrics).filter(([, time]) => time > 3000);
    if (slowPages.length === 0) {
      return {
        severity: 'low',
        rootCause: 'Performance within acceptable thresholds',
        businessImpact: 'No immediate business impact',
        recommendedFix: 'Continue monitoring performance trends',
        affectedArea: 'Performance',
        confidence: 0.9,
      };
    }

    return {
      severity: 'high',
      rootCause: `Slow page load detected: ${slowPages.map(([p]) => p).join(', ')}`,
      businessImpact: 'Users may abandon slow pages, increasing bounce rate and reducing conversions',
      recommendedFix: 'Optimize images, implement lazy loading, review API response times, consider CDN',
      affectedArea: 'Performance',
      confidence: 0.8,
    };
  }

  private analyzeAccessibility(violation: { id: string; impact: string; description: string }): DefectAnalysis {
    const severityMap: Record<string, DefectAnalysis['severity']> = {
      critical: 'critical',
      serious: 'high',
      moderate: 'medium',
      minor: 'low',
    };

    return {
      severity: severityMap[violation.impact] || 'medium',
      rootCause: `Accessibility violation: ${violation.id} – ${violation.description}`,
      businessImpact: 'Users with disabilities cannot access content, risking ADA/WCAG compliance violations',
      recommendedFix: `Fix violation ${violation.id}. Reference: https://dequeuniversity.com/rules/axe/4.8/${violation.id}`,
      affectedArea: 'Accessibility',
      confidence: 0.85,
    };
  }

  private analyzeVisualDiff(v: { pageName: string; diffPercentage: number }): DefectAnalysis {
    const severity: DefectAnalysis['severity'] = v.diffPercentage > 10 ? 'critical' : v.diffPercentage > 5 ? 'high' : 'medium';

    return {
      severity,
      rootCause: `Visual change detected on ${v.pageName} (${v.diffPercentage.toFixed(2)}% difference)`,
      businessImpact: 'UI changes may confuse users or indicate unintended deployment changes',
      recommendedFix: `Review visual diff for ${v.pageName}. Verify with design team if changes are intentional.`,
      affectedArea: 'Visual',
      confidence: 0.7,
    };
  }

  private generateRecommendations(defects: DefectAnalysis[]): string[] {
    const recommendations = new Set<string>();

    for (const defect of defects) {
      if (defect.recommendedFix) {
        recommendations.add(defect.recommendedFix);
      }
    }

    if (defects.some((d) => d.affectedArea === 'Performance')) {
      recommendations.add('Schedule a performance audit with Lighthouse CI');
    }
    if (defects.some((d) => d.affectedArea === 'Accessibility')) {
      recommendations.add('Schedule accessibility review with manual testing');
    }
    if (defects.filter((d) => d.severity === 'critical').length > 1) {
      recommendations.add('Critical defects detected – consider rollback or hotfix deployment');
    }

    return Array.from(recommendations);
  }

  private buildPrompt(input: DefectInput): string {
    let prompt = 'Analyze the following QA test failures and generate a structured defect report:\n\n';

    if (input.failedTests.length > 0) {
      prompt += '## Failed UI Tests\n';
      for (const test of input.failedTests) {
        prompt += `- Test: ${test.testName}\n  Error: ${test.error}\n`;
      }
    }

    if (input.apiFailures.length > 0) {
      prompt += '\n## API Failures\n';
      for (const api of input.apiFailures) {
        prompt += `- Endpoint: ${api.endpoint} (${api.statusCode}): ${api.error}\n`;
      }
    }

    if (input.performanceMetrics) {
      prompt += '\n## Performance Metrics\n';
      for (const [key, value] of Object.entries(input.performanceMetrics)) {
        prompt += `- ${key}: ${value}ms\n`;
      }
    }

    return prompt;
  }

  private parseAiResponse(content: string, _input: DefectInput): AiReport {
    const defect: DefectAnalysis = {
      severity: 'high',
      rootCause: content.substring(0, 200),
      businessImpact: 'AI analysis detected issues requiring attention',
      recommendedFix: 'Review AI analysis report and investigate failures',
      affectedArea: 'Multiple',
      confidence: 0.6,
    };

    return {
      timestamp: new Date().toISOString(),
      summary: `AI analysis complete. Review details below.`,
      defects: [defect],
      overallHealth: 'warning',
      recommendations: ['Review the detailed AI report for specific actions'],
    };
  }

  async generateReport(analysis: AiReport): Promise<string> {
    const reportDir = path.resolve(__dirname, '../../reports');
    fs.ensureDirSync(reportDir);
    const reportPath = path.join(reportDir, 'AI_Defect_Report.md');

    const severityColors: Record<string, string> = {
      critical: '🔴',
      high: '🟠',
      medium: '🟡',
      low: '🟢',
    };

    let md = `# AI Defect Analysis Report\n\n`;
    md += `**Generated:** ${analysis.timestamp}\n\n`;
    md += `## Summary\n\n${analysis.summary}\n\n`;
    md += `**Overall Health:** ${analysis.overallHealth === 'critical' ? '🔴 Critical' : analysis.overallHealth === 'warning' ? '🟠 Warning' : '🟢 Healthy'}\n\n`;

    md += `## Defect Details\n\n`;
    for (const defect of analysis.defects) {
      md += `### ${severityColors[defect.severity] || '⚪'} [${defect.severity.toUpperCase()}] ${defect.affectedArea}\n\n`;
      md += `| Field | Value |\n|-------|-------|\n`;
      md += `| **Root Cause** | ${defect.rootCause} |\n`;
      md += `| **Business Impact** | ${defect.businessImpact} |\n`;
      md += `| **Recommended Fix** | ${defect.recommendedFix} |\n`;
      md += `| **Confidence** | ${(defect.confidence * 100).toFixed(0)}% |\n\n`;
    }

    md += `## Recommendations\n\n`;
    for (const rec of analysis.recommendations) {
      md += `- ${rec}\n`;
    }

    md += `\n---\n*Generated by AI-QA-Guardian Analysis Engine*\n`;

    fs.writeFileSync(reportPath, md);
    this.logger.info(`AI defect report generated: ${reportPath}`);
    return reportPath;
  }
}
