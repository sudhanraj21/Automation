import { defineConfig, devices } from '@playwright/test';
import path from 'path';

require('dotenv').config();

const BASE_URL = process.env.BASE_URL || 'https://example.com';
const HEADLESS = process.env.HEADLESS !== 'false';

export default defineConfig({
  testDir: './src/tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: process.env.CI ? 2 : 1,
  reporter: [
    ['html', { outputFolder: 'playwright-report' }],
    ['json', { outputFile: 'playwright-report/test-results.json' }],
    ['junit', { outputFile: 'playwright-report/junit.xml' }],
    ['allure-playwright', { outputFolder: 'allure-results' }],
    ['list'],
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'on',
    video: 'on-first-retry',
    headless: HEADLESS,
    navigationTimeout: parseInt(process.env.NAVIGATION_TIMEOUT || '30000'),
    actionTimeout: parseInt(process.env.RETRY_TIMEOUT || '15000'),
  },

  projects: [
    {
      name: 'ui',
      testMatch: 'src/tests/ui/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'api',
      testMatch: 'src/tests/api/**/*.spec.ts',
      use: { baseURL: process.env.API_BASE_URL || 'https://api.example.com' },
    },
    {
      name: 'visual',
      testMatch: 'src/tests/visual/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'performance',
      testMatch: 'src/tests/performance/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'accessibility',
      testMatch: 'src/tests/accessibility/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile',
      testMatch: 'src/tests/ui/**/*.spec.ts',
      use: { ...devices['iPhone 13'] },
    },
    {
      name: 'ai',
      testMatch: 'src/tests/ai/**/*.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  globalSetup: path.resolve(__dirname, 'src/config/globalSetup.ts'),
  globalTeardown: path.resolve(__dirname, 'src/config/globalTeardown.ts'),
});
