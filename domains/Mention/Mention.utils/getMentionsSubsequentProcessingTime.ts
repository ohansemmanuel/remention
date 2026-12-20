import { addHours, getUnixTime } from 'date-fns';

import { MentionPlatform } from '../Mention.types/Mention';
import { getMentionFetchIntervalHours } from './mentionFetchSettings';

/**
 * When the next follow-up mention run for a platform should start.
 *
 * Every platform searches through Exa or Tavily, which charge per search, so
 * follow-up runs default to every 48 hours (MENTION_FETCH_INTERVAL_HOURS) to
 * keep API costs down. Bluesky uses its own free API but has a high failure
 * rate, so it defaults to every 12 hours (BLUESKY_FETCH_INTERVAL_HOURS).
 * Each run searches back over its whole interval (see `getMentionLookbackHours`).
 */
export const getMentionsSubsequentProcessingTime = (platform: MentionPlatform) =>
  getUnixTime(addHours(new Date(), getMentionFetchIntervalHours(platform)));
