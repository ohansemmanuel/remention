import { APICallError, RetryError } from 'ai';

const AUTH_ERROR_STATUS_CODES = [401, 403];

/**
 * The HTTP status (401 or 403) when the AI provider rejected the API key, otherwise
 * undefined. Looks inside the AI SDK's RetryError and aggregated errors (e.g. from
 * radash `parallel`). Retrying these never helps: the key has to be fixed.
 */
export const getAiProviderAuthErrorStatus = (error: unknown): number | undefined => {
  if (RetryError.isInstance(error)) {
    return getAiProviderAuthErrorStatus(error.lastError);
  }

  if (APICallError.isInstance(error)) {
    return error.statusCode && AUTH_ERROR_STATUS_CODES.includes(error.statusCode)
      ? error.statusCode
      : undefined;
  }

  if (error instanceof Error && 'errors' in error && Array.isArray(error.errors)) {
    return error.errors
      .map((innerError: unknown) => getAiProviderAuthErrorStatus(innerError))
      .find((statusCode) => statusCode !== undefined);
  }

  return undefined;
};

/**
 * One log line for the person running the instance, naming the env var to fix
 */
export const getAiProviderAuthErrorMessage = (statusCode: number) =>
  `Gemini rejected the API key (${statusCode}): check GEMINI_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY) and that the Gemini API is enabled for its Google project`;
