import { defineConfig } from '@playwright/test';
import path from 'path';

require('dotenv').config();

export default defineConfig({
  testDir: './src',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'playwright-report/healing-results.json' }],
    ['allure-playwright', { outputFolder: 'allure-results' }],
    ['list'],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3001',
    trace: 'on',
    screenshot: 'on',
    video: 'on-first-retry',
    headless: process.env.HEADLESS !== 'false',
    navigationTimeout: 30000,
    actionTimeout: 15000,
  },
  timeout: 60000,
});
