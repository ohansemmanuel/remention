import { Logger } from 'tslog';

import { redisKeys } from '@app/constants/redisKeys';

import { redis } from './redis';
import { storage } from './storage';
import { isFeatureEnabled } from './features';

const log = new Logger({ name: 'workflow-temp-store' });

/**
 * Long enough for any workflow run to read its payloads back
 */
const REDIS_TTL_SECONDS = 60 * 60 * 24;

const isObjectStorageEnabled = () => isFeatureEnabled('objectStorage');

/**
 * Temporary JSON payloads passed between workflow steps, which are too large
 * for QStash step results. Uses object storage (the optional `objectStorage`
 * feature) when configured, otherwise Upstash Redis with a 24h expiry.
 */
export const workflowTempStore = {
  async put(storageKey: string, data: unknown) {
    if (!isObjectStorageEnabled()) {
      await redis.set(redisKeys.workflowTempStore.payload(storageKey), JSON.stringify(data), {
        ex: REDIS_TTL_SECONDS,
      });
      return;
    }

    await storage.upload(storageKey, Buffer.from(JSON.stringify(data), 'utf-8'), {
      contentType: 'application/json',
    });
  },

  async get<T>(storageKey: string): Promise<T> {
    if (!isObjectStorageEnabled()) {
      const data = await redis.get<T>(redisKeys.workflowTempStore.payload(storageKey));

      if (data === null) {
        throw new Error(`Temporary workflow payload not found or expired: ${storageKey}`);
      }

      return data;
    }

    const response = await storage.fetch(storageKey);

    if (!response.ok) {
      throw new Error(`Failed to fetch temporary workflow payload: ${response.status}`);
    }

    return response.json();
  },

  async delete(storageKey: string) {
    if (!isObjectStorageEnabled()) {
      await redis.del(redisKeys.workflowTempStore.payload(storageKey));
      return;
    }

    await storage.delete(storageKey);
  },

  /**
   * Deletes without failing the caller. Temporary payloads also expire on their own.
   */
  async deleteQuietly(storageKey: string, context: Record<string, unknown>) {
    try {
      await this.delete(storageKey);
      log.info('Deleted temporary workflow payload', { storageKey, ...context });
    } catch (error) {
      log.warn('Failed to delete temporary workflow payload', {
        storageKey,
        ...context,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },
};
