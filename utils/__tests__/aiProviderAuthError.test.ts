/**
 * @jest-environment node
 */
import { APICallError, RetryError } from 'ai';

import {
  getAiProviderAuthErrorStatus,
  getAiProviderAuthErrorMessage,
} from '../ai/aiProviderAuthError';

const apiCallError = (statusCode: number) =>
  new APICallError({
    statusCode,
    requestBodyValues: {},
    message: `status ${statusCode}`,
    url: 'https://generativelanguage.googleapis.com',
  });

describe('getAiProviderAuthErrorStatus', () => {
  it('returns 401 and 403 from the provider', () => {
    expect(getAiProviderAuthErrorStatus(apiCallError(401))).toBe(401);
    expect(getAiProviderAuthErrorStatus(apiCallError(403))).toBe(403);
  });

  it('ignores other API errors and non-API errors', () => {
    expect(getAiProviderAuthErrorStatus(apiCallError(429))).toBeUndefined();
    expect(getAiProviderAuthErrorStatus(apiCallError(500))).toBeUndefined();
    expect(getAiProviderAuthErrorStatus(new Error('boom'))).toBeUndefined();
    expect(getAiProviderAuthErrorStatus(undefined)).toBeUndefined();
  });

  it('unwraps the AI SDK RetryError', () => {
    const error = new RetryError({
      message: 'retries failed',
      reason: 'maxRetriesExceeded',
      errors: [apiCallError(403)],
    });

    expect(getAiProviderAuthErrorStatus(error)).toBe(403);
  });

  it('finds the auth error among aggregated errors', () => {
    const error = Object.assign(new Error('AggregateError with 2 errors'), {
      errors: [new Error('other'), apiCallError(401)],
    });

    expect(getAiProviderAuthErrorStatus(error)).toBe(401);
  });
});

describe('getAiProviderAuthErrorMessage', () => {
  it('names the env var to fix', () => {
    expect(getAiProviderAuthErrorMessage(403)).toContain('GEMINI_API_KEY');
  });
});
