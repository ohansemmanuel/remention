import { Logger } from 'tslog';
import { cluster, sleep } from 'radash';

import { validateEnv } from '@app/utils/validateEnv';
import { FeatureDisabledError, isFeatureEnabled } from '@app/utils/features';

import {
  BrightDataScrapeRequest,
  BrightDataScrapeResponse,
  BrightDataSnapshotResult,
  BrightDataSnapshotStatus,
  BrightDataTimeoutResponse,
} from './types';
import { BRIGHT_DATA_CONFIG } from './constant';
import { BrightDataRateLimiter } from './BrightDataRateLimiter';

import { MentionPlatform } from '../../Mention.types/Mention';

const logger = new Logger({ name: 'bright-data-service' });

export class BrightDataService {
  private static readonly BASE_URL = BRIGHT_DATA_CONFIG.API_BASE_URL;

  /**
   * Read on use (not at import), since BrightData is the optional `mentionEnrichment` feature
   */
  private static getApiKey() {
    if (!isFeatureEnabled('mentionEnrichment')) {
      throw new FeatureDisabledError('mentionEnrichment');
    }

    return validateEnv('BRIGHT_DATA_API_KEY');
  }

  /**
   * Get the dataset ID for a specific platform
   */
  private static getDatasetId(platform: MentionPlatform): string {
    const datasetId =
      BRIGHT_DATA_CONFIG.DATASET_IDS[platform as keyof typeof BRIGHT_DATA_CONFIG.DATASET_IDS];

    if (!datasetId) {
      throw new Error(`No Bright Data dataset configured for platform: ${platform}`);
    }
    return datasetId;
  }

  /**
   * Monitor the status of a snapshot (for 202 timeout responses)
   */
  public static async monitorSnapshot(snapshotId: string): Promise<BrightDataSnapshotStatus> {
    try {
      const response = await fetch(`${this.BASE_URL}/snapshots/${snapshotId}/status`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.getApiKey()}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(30000), // 30 second timeout for status check
      });

      if (!response.ok) {
        throw new Error(`Snapshot status check failed: ${response.status} ${response.statusText}`);
      }

      const status = await response.json();
      return status as BrightDataSnapshotStatus;
    } catch (error) {
      logger.error('Error monitoring snapshot status', {
        snapshotId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Download completed snapshot data
   */
  public static async downloadSnapshot(snapshotId: string): Promise<BrightDataSnapshotResult> {
    try {
      const response = await fetch(`${this.BASE_URL}/snapshots/${snapshotId}/download`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${this.getApiKey()}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(60000), // 60 second timeout for download
      });

      if (!response.ok) {
        throw new Error(`Snapshot download failed: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();

      return {
        data,
        snapshot_id: snapshotId,
        status: 'completed',
      } as BrightDataSnapshotResult;
    } catch (error) {
      logger.error('Error downloading snapshot', {
        snapshotId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Wait for snapshot completion and retrieve data
   */
  public static async waitForSnapshotCompletion(
    snapshotId: string,
    maxWaitTimeMs: number = 300000, // 5 minutes default
    pollIntervalMs: number = 5000 // 5 seconds default
  ): Promise<BrightDataSnapshotResult> {
    const startTime = Date.now();

    logger.info('Waiting for snapshot completion', {
      snapshotId,
      maxWaitTimeMs,
      pollIntervalMs,
    });

    const checkSnapshot = async (): Promise<BrightDataSnapshotResult> => {
      if (Date.now() - startTime >= maxWaitTimeMs) {
        throw new Error(`Snapshot monitoring timed out after ${maxWaitTimeMs}ms`);
      }

      try {
        const status = await this.monitorSnapshot(snapshotId);

        logger.info('Snapshot status check', {
          snapshotId,
          status: status.status,
          progress: status.progress,
        });

        if (status.status === 'completed') {
          logger.info('Snapshot completed, downloading data', { snapshotId });
          return await this.downloadSnapshot(snapshotId);
        }

        if (status.status === 'failed') {
          throw new Error(`Snapshot failed: ${status.message || 'Unknown error'}`);
        }

        // Wait before next poll, then recurse
        await sleep(pollIntervalMs);

        return checkSnapshot();
      } catch (error) {
        logger.error('Error during snapshot monitoring', {
          snapshotId,
          error: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    };

    return checkSnapshot();
  }

  /**
   * Scrape a single URL using Bright Data's synchronous API with rate limiting
   * Handles 202 timeout responses by waiting for completion
   * @see https://docs.brightdata.com/api-reference/web-scraper-api/synchronous-requests
   */
  public static async scrapeUrl(
    platform: MentionPlatform,
    url: string,
    additionalParams: Record<string, any> = {},
    waitForTimeout: boolean = true // Whether to wait for 202 responses to complete
  ): Promise<BrightDataScrapeResponse> {
    return BrightDataRateLimiter.executeWithRateLimit(platform, async () => {
      try {
        const datasetId = this.getDatasetId(platform);

        const requestBody: BrightDataScrapeRequest = {
          input: [
            {
              url,
              ...additionalParams,
            },
          ],
        };

        logger.info('Scraping URL with Bright Data', {
          platform,
          url,
          datasetId,
          additionalParams,
        });

        const response = await fetch(
          `${this.BASE_URL}/scrape?dataset_id=${datasetId}&format=json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${this.getApiKey()}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody),
            // Add timeout
            signal: AbortSignal.timeout(BRIGHT_DATA_CONFIG.RATE_LIMITS.REQUEST_TIMEOUT_MS),
          }
        );

        if (response.status === 202) {
          // Handle timeout - request is still processing
          const timeoutData = (await response.json()) as BrightDataTimeoutResponse;
          logger.warn('Bright Data request timed out, snapshot created', {
            platform,
            url,
            snapshotId: timeoutData.snapshot_id,
          });

          if (waitForTimeout) {
            try {
              logger.info('Waiting for snapshot completion', {
                platform,
                url,
                snapshotId: timeoutData.snapshot_id,
              });

              const snapshotResult = await this.waitForSnapshotCompletion(timeoutData.snapshot_id);

              logger.info('Snapshot completed successfully', {
                platform,
                url,
                snapshotId: timeoutData.snapshot_id,
              });

              return {
                success: true,
                data: snapshotResult.data,
              };
            } catch (error) {
              logger.error('Failed to wait for snapshot completion', {
                platform,
                url,
                snapshotId: timeoutData.snapshot_id,
                error: error instanceof Error ? error.message : String(error),
              });

              return {
                success: false,
                error: `Snapshot processing failed: ${
                  error instanceof Error ? error.message : String(error)
                }`,
                status: 202,
                snapshot_id: timeoutData.snapshot_id,
              };
            }
          } else {
            // Return snapshot ID for manual handling
            return {
              success: false,
              error: `Request timed out. Snapshot ID: ${timeoutData.snapshot_id}`,
              status: 202,
              snapshot_id: timeoutData.snapshot_id,
            };
          }
        }

        if (!response.ok) {
          const errorText = await response.text();
          logger.error('Bright Data API error', {
            status: response.status,
            statusText: response.statusText,
            error: errorText,
            platform,
            url,
          });

          // Throw error for rate limiter to handle
          throw new Error(`Bright Data API error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();

        logger.info('Bright Data scrape successful', {
          platform,
          url,
          dataLength: JSON.stringify(data).length,
        });

        return {
          success: true,
          data,
        };
      } catch (error) {
        logger.error('Bright Data scrape failed', {
          platform,
          url,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        });

        // Re-throw for rate limiter to handle
        throw error;
      }
    }).catch((error) => ({
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }));
  }

  /**
   * Scrape multiple URLs using Bright Data's synchronous API with rate limiting
   * Note: Limited to 20 URLs per request as per Bright Data docs
   */
  public static async scrapeUrls(
    platform: MentionPlatform,
    urls: string[],
    additionalParams: Record<string, any> = {},
    waitForTimeout: boolean = true // Whether to wait for 202 responses to complete
  ): Promise<BrightDataScrapeResponse[]> {
    const maxUrlsPerRequest = BRIGHT_DATA_CONFIG.RATE_LIMITS.SYNC_MAX_URLS_PER_REQUEST;

    if (urls.length > maxUrlsPerRequest) {
      logger.warn('Bright Data sync API limited to 20 URLs, processing in batches', {
        platform,
        totalUrls: urls.length,
        maxUrlsPerRequest,
      });
    }

    const results: BrightDataScrapeResponse[] = [];

    const batches = cluster(urls, maxUrlsPerRequest).map((batch, batchIndex) => ({
      batch,
      batchIndex: batchIndex + 1,
    }));

    await Promise.all(
      batches.map(async ({ batch, batchIndex }) => {
        const batchResult = await BrightDataRateLimiter.executeWithRateLimit(platform, async () => {
          try {
            const datasetId = this.getDatasetId(platform);

            const requestBody: BrightDataScrapeRequest = {
              input: batch.map((url) => ({
                url,
                ...additionalParams,
              })),
            };

            logger.info('Scraping URL batch with Bright Data', {
              platform,
              batchSize: batch.length,
              batchIndex,
              datasetId,
            });

            const response = await fetch(
              `${this.BASE_URL}/scrape?dataset_id=${datasetId}&format=json`,
              {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${this.getApiKey()}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody),
                // Add timeout
                signal: AbortSignal.timeout(BRIGHT_DATA_CONFIG.RATE_LIMITS.REQUEST_TIMEOUT_MS),
              }
            );

            if (response.status === 202) {
              // Handle timeout - request is still processing
              const timeoutData = (await response.json()) as BrightDataTimeoutResponse;

              logger.warn('Bright Data batch request timed out, snapshot created', {
                platform,
                batchSize: batch.length,
                snapshotId: timeoutData.snapshot_id,
              });

              if (waitForTimeout) {
                try {
                  logger.info('Waiting for batch snapshot completion', {
                    platform,
                    batchSize: batch.length,
                    snapshotId: timeoutData.snapshot_id,
                  });

                  const snapshotResult = await this.waitForSnapshotCompletion(
                    timeoutData.snapshot_id
                  );

                  logger.info('Batch snapshot completed successfully', {
                    platform,
                    batchSize: batch.length,
                    snapshotId: timeoutData.snapshot_id,
                  });

                  return snapshotResult.data;
                } catch (error) {
                  logger.error('Failed to wait for batch snapshot completion', {
                    platform,
                    batchSize: batch.length,
                    snapshotId: timeoutData.snapshot_id,
                    error: error instanceof Error ? error.message : String(error),
                  });

                  return batch.map(() => ({
                    success: false,
                    error: `Snapshot processing failed: ${
                      error instanceof Error ? error.message : String(error)
                    }`,
                    status: 202,
                    snapshot_id: timeoutData.snapshot_id,
                  }));
                }
              } else {
                // Return error responses for all URLs in this batch
                return batch.map(() => ({
                  success: false,
                  error: `Request timed out. Snapshot ID: ${timeoutData.snapshot_id}`,
                  status: 202,
                  snapshot_id: timeoutData.snapshot_id,
                }));
              }
            }

            if (!response.ok) {
              const errorText = await response.text();
              logger.error('Bright Data batch API error', {
                status: response.status,
                statusText: response.statusText,
                error: errorText,
                platform,
                batchSize: batch.length,
              });

              // Throw error for rate limiter to handle
              throw new Error(`Bright Data API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();

            logger.info('Bright Data batch scrape successful', {
              platform,
              batchSize: batch.length,
              dataLength: JSON.stringify(data).length,
            });

            return data;
          } catch (error) {
            logger.error('Bright Data batch scrape failed', {
              platform,
              batchSize: batch.length,
              error: error instanceof Error ? error.message : String(error),
            });

            // Re-throw for rate limiter to handle
            throw error;
          }
        }).catch((error) =>
          // Return error responses for all URLs in this batch
          batch.map(() => ({
            success: false,
            error: error instanceof Error ? error.message : String(error),
          }))
        );

        // Process the response data for each URL
        if (Array.isArray(batchResult)) {
          batchResult.forEach((item) => {
            if (typeof item === 'object' && 'success' in item) {
              // This is already an error response
              results.push(item as BrightDataScrapeResponse);
            } else {
              // This is successful data
              results.push({
                success: true,
                data: item,
              });
            }
          });
        } else if (typeof batchResult === 'object' && 'success' in batchResult) {
          // Single error response
          results.push(batchResult as BrightDataScrapeResponse);
        } else {
          // Single successful result
          results.push({
            success: true,
            data: batchResult,
          });
        }
      })
    );

    return results;
  }

  /**
   * Validate if a platform is supported by Bright Data
   */
  public static isPlatformSupported(platform: MentionPlatform): boolean {
    return platform in BRIGHT_DATA_CONFIG.DATASET_IDS;
  }

  /**
   * Get supported platforms
   */
  public static getSupportedPlatforms(): MentionPlatform[] {
    return Object.keys(BRIGHT_DATA_CONFIG.DATASET_IDS) as MentionPlatform[];
  }
}
