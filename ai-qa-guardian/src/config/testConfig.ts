export interface TestConfig {
  baseUrl: string;
  apiBaseUrl: string;
  headless: boolean;
  retryTimeout: number;
  navigationTimeout: number;
  executionTimeout: number;
  visualThreshold: number;
  performance: {
    loadBudget: number;
    fcpBudget: number;
    lcpBudget: number;
  };
  ai: {
    apiKey: string;
    model: string;
  };
  notifications: {
    email: {
      host: string;
      port: number;
      user: string;
      pass: string;
      to: string;
    };
    slack: {
      webhookUrl: string;
    };
  };
}

export function loadConfig(): TestConfig {
  return {
    baseUrl: process.env.BASE_URL || 'https://example.com',
    apiBaseUrl: process.env.API_BASE_URL || 'https://api.example.com',
    headless: process.env.HEADLESS !== 'false',
    retryTimeout: parseInt(process.env.RETRY_TIMEOUT || '30000', 10),
    navigationTimeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000', 10),
    executionTimeout: parseInt(process.env.EXECUTION_TIMEOUT || '60000', 10),
    visualThreshold: parseFloat(process.env.VISUAL_THRESHOLD || '0.05'),
    performance: {
      loadBudget: parseInt(process.env.PERFORMANCE_BUDGET_LOAD || '3000', 10),
      fcpBudget: parseInt(process.env.PERFORMANCE_BUDGET_FCP || '2000', 10),
      lcpBudget: parseInt(process.env.PERFORMANCE_BUDGET_LCP || '2500', 10),
    },
    ai: {
      apiKey: process.env.OPENAI_API_KEY || '',
      model: process.env.OPENAI_MODEL || 'gpt-4',
    },
    notifications: {
      email: {
        host: process.env.SMTP_HOST || '',
        port: parseInt(process.env.SMTP_PORT || '587', 10),
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || '',
        to: process.env.NOTIFICATION_EMAIL || '',
      },
      slack: {
        webhookUrl: process.env.SLACK_WEBHOOK_URL || '',
      },
    },
  };
}
