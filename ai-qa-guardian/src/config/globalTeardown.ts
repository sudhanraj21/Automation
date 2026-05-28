import { FullConfig } from '@playwright/test';
import { Logger } from '../utils/logger';

const logger = Logger.getInstance();

async function globalTeardown(_config: FullConfig): Promise<void> {
  logger.info('AI-QA-Guardian Global Teardown');
  logger.info('Generating final summary...');
}

export default globalTeardown;
