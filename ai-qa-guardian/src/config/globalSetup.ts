import { FullConfig } from '@playwright/test';
import { Logger } from '../utils/logger';

const logger = Logger.getInstance();

async function globalSetup(_config: FullConfig): Promise<void> {
  logger.info('========================================');
  logger.info('  AI-QA-Guardian Global Setup');
  logger.info('  AI-Powered Website Health Monitoring');
  logger.info('========================================');

  const requiredVars = ['BASE_URL'];
  const missing = requiredVars.filter((v) => !process.env[v]);

  if (missing.length > 0) {
    logger.warn(`Missing environment variables: ${missing.join(', ')}`);
    logger.warn('Using defaults where available');
  }

  logger.info(`Target URL: ${process.env.BASE_URL || 'https://example.com'}`);
  logger.info(`Headless mode: ${process.env.HEADLESS !== 'false'}`);
  logger.info('Global setup complete');
}

export default globalSetup;
