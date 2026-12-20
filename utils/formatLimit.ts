export const UNLIMITED_LABEL = 'Unlimited';

/**
 * A limit as shown to users: the number, or "Unlimited" for plans without one
 * (stored as Infinity, which becomes null once cached as JSON). Self-hosted
 * limits are real numbers (`utils/selfHostedLimits.ts`) and are shown as such.
 */
export const formatLimit = (limit: number | null) =>
  limit === null || !Number.isFinite(limit) ? UNLIMITED_LABEL : String(limit);

/**
 * "3 / 20", or "3 / Unlimited" when there is no limit
 */
export const formatUsage = (current: number, limit: number | null) =>
  `${current} / ${formatLimit(limit)}`;
