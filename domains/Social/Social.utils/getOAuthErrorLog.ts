import { AxiosError } from 'axios';

/**
 * Loggable summary of an OAuth callback error. Axios errors carry the request config
 * (authorization code, client credentials), so only the status and provider response
 * are kept.
 */
export const getOAuthErrorLog = (error: unknown) => {
  if (error instanceof AxiosError) {
    return {
      message: error.message,
      status: error.response?.status,
      response: error.response?.data,
    };
  }

  return { message: error instanceof Error ? error.message : String(error) };
};
