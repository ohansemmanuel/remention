import { Redis } from '@upstash/redis';
import { validateEnv } from './validateEnv';

export const redis = new Redis({
  url: validateEnv('UPSTASH_REDIS_REST_URL'),
  token: validateEnv('UPSTASH_REDIS_REST_TOKEN'),
});

/**
 * Optional separate database for automation test runs, so they don't touch
 * real post limits and memory. Falls back to the main database when unset.
 */
export const redisDev =
  process.env.UPSTASH_REDIS_REST_URL_DEV && process.env.UPSTASH_REDIS_REST_TOKEN_DEV
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL_DEV,
        token: process.env.UPSTASH_REDIS_REST_TOKEN_DEV,
      })
    : redis;

/**
 * Deletes Redis keys matching a pattern using SCAN + DEL
 */
export const deleteKeysByPattern = async (redis: Redis, pattern: string): Promise<number> => {
  let cursor: number = 0;
  const keysToDelete: string[] = [];

  do {
    const [nextCursor, keys] = await redis.scan(cursor, {
      match: pattern,
      count: 100,
    });
    cursor = typeof nextCursor === 'string' ? parseInt(nextCursor, 10) : nextCursor;
    keysToDelete.push(...keys);
  } while (cursor !== 0);

  if (keysToDelete.length > 0) {
    const deletedCount = await redis.del(...keysToDelete);
    return deletedCount;
  }

  return 0;
};
