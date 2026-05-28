import { test, expect } from '@playwright/test';
import { ApiService, ApiTestResult } from '../../services/apiService';
import { Logger } from '../../utils/logger';

const logger = Logger.getInstance();

test.describe('API Health & Validation Suite', () => {
  let apiService: ApiService;

  test.beforeEach(async ({ request }) => {
    const baseUrl = process.env.API_BASE_URL || 'https://jsonplaceholder.typicode.com';
    apiService = new ApiService(request, baseUrl);
  });

  test('API-001: GET endpoint returns 200', async () => {
    const result = await apiService.testEndpoint('/posts/1', 200, ['userId', 'id', 'title', 'body']);
    expect(result.passed).toBe(true);
    logger.info(`API-001: ${result.endpoint} -> ${result.statusCode} (${result.responseTime}ms)`);
  });

  test('API-002: GET list endpoint returns array', async () => {
    const response = await apiService.get('/posts');
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThan(0);
    logger.info(`API-002: Retrieved ${body.length} posts`);
  });

  test('API-003: POST creates resource', async () => {
    const response = await apiService.post('/posts', {
      title: 'test title',
      body: 'test body',
      userId: 1,
    });
    expect(response.status()).toBe(201);
    const body = await response.json();
    expect(body).toHaveProperty('id');
    logger.info(`API-003: Created resource with id ${body.id}`);
  });

  test('API-004: Response time within SLA', async () => {
    const startTime = Date.now();
    await apiService.get('/posts');
    const responseTime = Date.now() - startTime;
    expect(responseTime).toBeLessThan(3000);
    logger.info(`API-004: Response time ${responseTime}ms (SLA: 3000ms)`);
  });

  test('API-005: 404 handling for invalid endpoint', async () => {
    const response = await apiService.get('/nonexistent-endpoint');
    expect(response.status()).toBe(404);
    logger.info('API-005: 404 correctly returned for invalid endpoint');
  });

  test('API-006: Schema validation - required fields present', async () => {
    const response = await apiService.get('/posts/1');
    const body = await response.json();
    expect(body).toHaveProperty('userId');
    expect(body).toHaveProperty('id');
    expect(body).toHaveProperty('title');
    expect(body).toHaveProperty('body');
    logger.info('API-006: All required fields present');
  });

  test('API-007: Contract validation - field types', async () => {
    const response = await apiService.get('/posts/1');
    const body = await response.json();
    expect(typeof body.userId).toBe('number');
    expect(typeof body.id).toBe('number');
    expect(typeof body.title).toBe('string');
    expect(typeof body.body).toBe('string');
    logger.info('API-007: Field types validated');
  });

  test('API-008: Health check endpoint', async () => {
    const endpoints = ['/posts', '/comments', '/users'];
    const results: ApiTestResult[] = [];

    for (const endpoint of endpoints) {
      const result = await apiService.testEndpoint(endpoint, 200);
      results.push(result);
    }

    const allPassed = results.every((r) => r.passed);
    const passedCount = results.filter((r) => r.passed).length;
    logger.info(`API-008: ${passedCount}/${endpoints.length} endpoints healthy`);
    expect(allPassed).toBe(true);
  });

  test('API-009: Generate API health summary', async () => {
    const endpoints = [
      { path: '/posts/1', expectedStatus: 200, fields: ['userId', 'id', 'title', 'body'] },
      { path: '/comments/1', expectedStatus: 200, fields: ['postId', 'id', 'name', 'email', 'body'] },
      { path: '/users/1', expectedStatus: 200, fields: ['id', 'name', 'username', 'email'] },
    ];

    const results: ApiTestResult[] = [];
    for (const ep of endpoints) {
      const result = await apiService.testEndpoint(ep.path, ep.expectedStatus, ep.fields);
      results.push(result);
    }

    const summary = apiService.generateHealthSummary(results);
    logger.info(`API Health Summary: ${summary.passed}/${summary.totalTests} passed, avg ${summary.averageResponseTime.toFixed(0)}ms`);

    expect(summary.passed).toBe(summary.totalTests);
  });
});
