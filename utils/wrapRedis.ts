import { isObject, isEmpty, isArray } from 'radash';
import { redis } from './redis';

type WrapRedisOptions = {
  expireIn?: number; // Time in seconds
  skipCacheIfEmpty?: string | boolean; // Key to check for emptiness before caching. Works with objects and arrays (boolean is used for arrays).
};

export async function wrapRedis<T>(
  key: string,
  fn: () => Promise<T>,
  options: WrapRedisOptions = {
    expireIn: 60, // 60 seconds
  }
): Promise<T> {
  // Try to get cached data
  const cached = await redis.get(key);
  if (cached) {
    return cached as T;
  }

  // If no cached data, execute the promise
  const data = await fn();

  let shouldCache = true;

  // Check for empty data
  if (options.skipCacheIfEmpty && isObject(data) && typeof options.skipCacheIfEmpty === 'string') {
    const value = (data as Record<string, unknown>)[options.skipCacheIfEmpty];

    if (isEmpty(value)) {
      shouldCache = false;
    }
  }

  if (options.skipCacheIfEmpty && isArray(data)) {
    if (data.length === 0) {
      shouldCache = false;
    }
  }

  // Cache the result with optional expiry
  if (shouldCache) {
    try {
      if (options.expireIn) {
        await redis.set(key, data, { ex: options.expireIn });
      } else {
        await redis.set(key, data);
      }
    } catch (error) {
      console.error('Failed to set Redis cache:', error);
    }
  }

  /**
   * Return the data regardless of whether the cache was set or not.
   * This is to ensure that the function always returns a value.
   * This could fail e.g., for Linkedin where the results could be large and exceed
   * the 1MB limit for Redis (our current plan limit)
   */

  return data;
}
