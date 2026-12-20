import { Logger } from 'tslog';
import * as postmark from 'postmark';

import { validateEnv } from '@app/utils/validateEnv';
import { isFeatureEnabled, logFeatureDisabledOnce } from '@app/utils/features';

const logger = new Logger({ name: 'PostmarkEmailService' });

export interface SendEmailDigestPostmarkPayload {
  to: string;
  from: string;
  htmlBody: string;
  subject: string;
  type: 'email_digest' | 'operator_notification';
}

export class PostmarkEmailService {
  private static client: postmark.ServerClient | null = null;

  /**
   * Get or create Postmark client
   */
  private static getClient(): postmark.ServerClient {
    this.client ??= new postmark.ServerClient(validateEnv('POSTMARK_SERVER_TOKEN'));

    return this.client;
  }

  /**
   * Send an email via Postmark
   */
  static async send(payload: SendEmailDigestPostmarkPayload): Promise<
    | {
        success: boolean;
        messageId: string;
      }
    | {
        success: false;
        error: string;
      }
  > {
    /**
     * Email is optional: without Postmark, skip sending (logged once) instead of failing
     */
    if (!isFeatureEnabled('email')) {
      logFeatureDisabledOnce('email');

      return { success: false, error: 'Email is not configured on this server' };
    }

    try {
      const client = this.getClient();
      const { to, from, subject, htmlBody, type } = payload;

      logger.info('Sending email via Postmark', {
        to,
        subject,
        type,
        from,
      });

      const result = await client.sendEmail({
        From: from,
        To: to,
        Subject: subject,
        HtmlBody: htmlBody,
        MessageStream: 'outbound',
        TrackOpens: true,
      });

      logger.info('Email sent successfully via Postmark', {
        messageId: result.MessageID,
        to: payload.to,
      });

      return {
        success: true,
        messageId: result.MessageID,
      };
    } catch (error) {
      logger.error('Failed to send email via Postmark', {
        error,
        to: payload.to,
      });

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Send emails in batch with rate limiting
   */
  static async sendBatch(
    payloads: SendEmailDigestPostmarkPayload[],
    options?: {
      batchSize?: number;
      delayMs?: number;
    }
  ): Promise<{
    total: number;
    successful: number;
    failed: number;
    results: Array<{ success: boolean; messageId?: string; error?: string }>;
  }> {
    const { batchSize = 50, delayMs = 1000 } = options || {};

    const results: Array<{ success: boolean; messageId?: string; error?: string }> = [];
    let successful = 0;
    let failed = 0;

    logger.info('Starting batch email send', {
      total: payloads.length,
      batchSize,
      delayMs,
    });

    // Create batches
    const batches: SendEmailDigestPostmarkPayload[][] = [];
    for (let i = 0; i < payloads.length; i += batchSize) {
      batches.push(payloads.slice(i, i + batchSize));
    }

    // Process batches sequentially
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex += 1) {
      const batch = batches[batchIndex];

      // eslint-disable-next-line no-await-in-loop
      const batchResults = await Promise.all(batch.map((payload) => this.send(payload)));

      results.push(...batchResults);

      const successCount = batchResults.filter((r) => r.success).length;
      const failCount = batchResults.length - successCount;

      successful += successCount;
      failed += failCount;

      // Delay between batches to respect rate limits
      if (batchIndex < batches.length - 1) {
        // eslint-disable-next-line no-await-in-loop
        await new Promise((resolve) => {
          setTimeout(resolve, delayMs);
        });
      }
    }

    logger.info('Batch email send complete', {
      total: payloads.length,
      successful,
      failed,
    });

    return {
      total: payloads.length,
      successful,
      failed,
      results,
    };
  }
}
