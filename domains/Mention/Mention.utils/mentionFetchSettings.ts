import { getNumberEnv, getOptionalNumberEnv } from '@app/utils/getNumberEnv';

import { MentionPlatform } from '../Mention.types/Mention';

/**
 * Cost settings for mention fetching. Every default matches the app's original
 * hardcoded behaviour; the env vars only let an operator change it.
 */

/**
 * Hours between follow-up mention runs for every platform except Bluesky
 */
export const DEFAULT_MENTION_FETCH_INTERVAL_HOURS = 48;

/**
 * Bluesky's own API has a high failure rate, so it runs more often
 */
export const DEFAULT_BLUESKY_FETCH_INTERVAL_HOURS = 12;

/**
 * Extra hours a follow-up run searches beyond its interval, so posts published
 * around a run's start aren't missed. Mentions are de-duplicated by URL.
 */
export const MENTION_LOOKBACK_OVERLAP_HOURS = 2;

/**
 * Most results one search may return (`MAX_MENTIONS_FETCH_LIMIT`).
 * Default 100, or 10 outside production (local development).
 */
export const getMentionFetchLimit = () =>
  getNumberEnv('MAX_MENTIONS_FETCH_LIMIT', process.env.NODE_ENV === 'production' ? 100 : 10);

/**
 * Most characters of page text Exa returns per result (`MENTION_TEXT_MAX_CHARACTERS`).
 * Undefined (the default) means no cap.
 */
export const getMentionTextMaxCharacters = () =>
  getOptionalNumberEnv('MENTION_TEXT_MAX_CHARACTERS');

/**
 * Hours between follow-up runs for a platform (`MENTION_FETCH_INTERVAL_HOURS`,
 * `BLUESKY_FETCH_INTERVAL_HOURS`)
 */
export const getMentionFetchIntervalHours = (platform: MentionPlatform) =>
  platform === 'bsky'
    ? getNumberEnv('BLUESKY_FETCH_INTERVAL_HOURS', DEFAULT_BLUESKY_FETCH_INTERVAL_HOURS)
    : getNumberEnv('MENTION_FETCH_INTERVAL_HOURS', DEFAULT_MENTION_FETCH_INTERVAL_HOURS);

/**
 * How far back a follow-up run searches: the platform's interval plus a small
 * overlap, so consecutive runs cover every hour between them.
 */
export const getMentionLookbackHours = (platform: MentionPlatform) =>
  getMentionFetchIntervalHours(platform) + MENTION_LOOKBACK_OVERLAP_HOURS;

export type TavilyTimeRange = 'day' | 'week' | 'month' | 'year';

const TAVILY_TIME_RANGE_HOURS: Record<TavilyTimeRange, number> = {
  day: 24,
  week: 24 * 7,
  month: 24 * 30,
  year: 24 * 365,
};

/**
 * Tavily (X, Reddit) only takes a coarse time range: the smallest one that
 * covers the follow-up lookback window. Initial runs search the last month.
 */
export const getTavilyTimeRange = (
  platform: MentionPlatform,
  isInitialRun: boolean
): TavilyTimeRange => {
  if (isInitialRun) {
    return 'month';
  }

  const lookbackHours = getMentionLookbackHours(platform);
  const ranges: TavilyTimeRange[] = ['day', 'week', 'month'];

  return ranges.find((range) => lookbackHours <= TAVILY_TIME_RANGE_HOURS[range]) ?? 'year';
};

/**
 * How far back a follow-up search actually reaches, in hours: the lookback
 * window, or Tavily's coarser time range for X and Reddit
 */
export const getFollowUpSearchWindowHours = (platform: MentionPlatform) =>
  platform === 'x' || platform === 'reddit'
    ? TAVILY_TIME_RANGE_HOURS[getTavilyTimeRange(platform, false)]
    : getMentionLookbackHours(platform);
