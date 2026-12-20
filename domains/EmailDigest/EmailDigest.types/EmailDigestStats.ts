import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

export interface EmailDigestMentionStats {
  // total mentions, high, medium, low
  total: number;
  // total number of high priority mentions
  high: number;
  // total number of medium priority mentions
  medium: number;
  // total number of low priority mentions
  low: number;
  // map of platform to number of mentions
  byPlatform: Record<MentionPlatform, number>;
  // map of keyword to number of mentions
  byKeywords: Record<string, number>;
  // percentage change in mentions, high, medium, low from previous period
  percentageChange: {
    total: number;
    high: number;
    medium: number;
    low: number;
    byPlatform: Record<MentionPlatform, number>;
    byKeywords: Record<string, number>;
  };
}
