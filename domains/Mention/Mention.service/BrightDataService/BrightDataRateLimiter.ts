import { Logger } from 'tslog';
import { sleep } from 'radash';
import retry from 'async-retry';

import { BRIGHT_DATA_CONFIG } from './constant';

const logger = new Logger({ name: 'bright-data-rate-limiter' });

/**
 * TODO: This is a simple rate limiter. To be improved as the production test / traffic increases
 */
export class BrightDataRateLimiter {
  /**
   * Execute a function with rate limiting awareness & retries
   */
  public static async executeWithRateLimit<T>(
    platform: string,
    operation: () => Promise<T>,
    maxRetries: number = BRIGHT_DATA_CONFIG.RETRY_CONFIG.MAX_RETRIES
  ): Promise<T> {
    return retry(
      async (bail) => {
        try {
          const result = await operation();
          return result;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);

          // Check if it's a rate limit error (429)
          if (errorMessage.includes('429')) {
            logger.error('Rate limit error from BrightData API', {
              platform,
              error: errorMessage,
            });

            /**
             * Random delay between 5-20 seconds before retrying
             */
            const randomDelay = Math.random() * 15000 + 5000;
            await sleep(randomDelay);
          }

          // For 4xx errors (except 429), don't retry
          if (errorMessage.includes('40') && !errorMessage.includes('429')) {
            logger.error('BrightData API client error, not retrying', {
              platform,
              error: errorMessage,
            });

            bail(error);
          }

          // For other errors, let async-retry handle it
          throw error;
        }
      },
      {
        retries: maxRetries,
        factor: BRIGHT_DATA_CONFIG.RETRY_CONFIG.BACKOFF_FACTOR,
        minTimeout: BRIGHT_DATA_CONFIG.RETRY_CONFIG.RETRY_DELAY_MS,
        maxTimeout: BRIGHT_DATA_CONFIG.RETRY_CONFIG.RETRY_DELAY_MS * 8,
        onRetry: (error, attempt) => {
          logger.warn('BrightData API retry attempt', {
            platform,
            attempt,
            maxRetries,
            error: error instanceof Error ? error.message : String(error),
          });
        },
      }
    );
  }
}
