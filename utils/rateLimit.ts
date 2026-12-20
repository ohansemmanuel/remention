import { Ratelimit } from '@upstash/ratelimit';
import { redis } from './redis';

/**
 * Creates a sliding-window rate limiter (10 requests per 10 seconds by default).
 * Analytics are off: they add Redis writes on every call and nothing reads them.
 */
export const rateLimit = (
  requests: number = 10,
  seconds: `${number} ms` | `${number} s` | `${number} m` | `${number} h` | `${number} d` = '10 s'
) =>
  new Ratelimit({
    redis,
    analytics: false,
    prefix: 'remention',
    limiter: Ratelimit.slidingWindow(requests, seconds),
  });
