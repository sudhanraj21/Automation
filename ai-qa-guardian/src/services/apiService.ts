import { APIRequestContext, APIResponse } from '@playwright/test';
import { Logger } from '../utils/logger';

export interface ApiTestResult {
  endpoint: string;
  statusCode: number;
  responseTime: number;
  passed: boolean;
  errors: string[];
  responseBody?: unknown;
}

export interface ApiHealthSummary {
  totalTests: number;
  passed: number;
  failed: number;
  averageResponseTime: number;
  endpoints: ApiTestResult[];
  timestamp: string;
}

export class ApiService {
  private request: APIRequestContext;
  private logger: Logger;
  private baseUrl: string;

  constructor(request: APIRequestContext, baseUrl: string) {
    this.request = request;
    this.logger = Logger.getInstance();
    this.baseUrl = baseUrl;
  }

  async get(endpoint: string, options?: Record<string, unknown>): Promise<APIResponse> {
    const startTime = Date.now();
    const response = await this.request.get(`${this.baseUrl}${endpoint}`, options);
    const responseTime = Date.now() - startTime;
    this.logger.info(`GET ${endpoint} -> ${response.status()} (${responseTime}ms)`);
    return response;
  }

  async post(endpoint: string, data?: unknown, options?: Record<string, unknown>): Promise<APIResponse> {
    const startTime = Date.now();
    const response = await this.request.post(`${this.baseUrl}${endpoint}`, {
      data,
      ...options,
    });
    const responseTime = Date.now() - startTime;
    this.logger.info(`POST ${endpoint} -> ${response.status()} (${responseTime}ms)`);
    return response;
  }

  async put(endpoint: string, data?: unknown, options?: Record<string, unknown>): Promise<APIResponse> {
    const startTime = Date.now();
    const response = await this.request.put(`${this.baseUrl}${endpoint}`, {
      data,
      ...options,
    });
    const responseTime = Date.now() - startTime;
    this.logger.info(`PUT ${endpoint} -> ${response.status()} (${responseTime}ms)`);
    return response;
  }

  async delete(endpoint: string, options?: Record<string, unknown>): Promise<APIResponse> {
    const startTime = Date.now();
    const response = await this.request.delete(`${this.baseUrl}${endpoint}`, options);
    const responseTime = Date.now() - startTime;
    this.logger.info(`DELETE ${endpoint} -> ${response.status()} (${responseTime}ms)`);
    return response;
  }

  async validateStatusCode(response: APIResponse, expected: number): Promise<boolean> {
    const actual = response.status();
    return actual === expected;
  }

  async validateResponseTime(response: APIResponse, maxTime: number): Promise<boolean> {
    const startTime = Date.now();
    await response.body();
    return (Date.now() - startTime) < maxTime;
  }

  async validateSchema(response: APIResponse, requiredFields: string[]): Promise<string[]> {
    const errors: string[] = [];
    try {
      const body = await response.json();
      for (const field of requiredFields) {
        if (!(field in body)) {
          errors.push(`Missing required field: ${field}`);
        }
      }
    } catch {
      errors.push('Failed to parse response body as JSON');
    }
    return errors;
  }

  async testEndpoint(endpoint: string, expectedStatus = 200, requiredFields?: string[]): Promise<ApiTestResult> {
    const errors: string[] = [];
    const startTime = Date.now();

    try {
      const response = await this.get(endpoint);
      const responseTime = Date.now() - startTime;

      const statusOk = await this.validateStatusCode(response, expectedStatus);
      if (!statusOk) {
        errors.push(`Expected status ${expectedStatus}, got ${response.status()}`);
      }

      if (requiredFields && requiredFields.length > 0) {
        const schemaErrors = await this.validateSchema(response, requiredFields);
        errors.push(...schemaErrors);
      }

      return {
        endpoint,
        statusCode: response.status(),
        responseTime,
        passed: errors.length === 0,
        errors,
      };
    } catch (error) {
      return {
        endpoint,
        statusCode: 0,
        responseTime: Date.now() - startTime,
        passed: false,
        errors: [`Request failed: ${error instanceof Error ? error.message : String(error)}`],
      };
    }
  }

  generateHealthSummary(results: ApiTestResult[]): ApiHealthSummary {
    const passed = results.filter((r) => r.passed).length;
    const totalResponseTime = results.reduce((sum, r) => sum + r.responseTime, 0);

    return {
      totalTests: results.length,
      passed,
      failed: results.length - passed,
      averageResponseTime: results.length > 0 ? totalResponseTime / results.length : 0,
      endpoints: results,
      timestamp: new Date().toISOString(),
    };
  }
}
