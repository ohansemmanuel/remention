import { MentionPlatform } from '../Mention.types/Mention';

export const PLATFORM_DOMAINS: Record<MentionPlatform, string[]> = {
  bsky: ['bsky.app'],
  reddit: ['reddit.com'],
  facebook: ['facebook.com'],
  x: ['x.com', 'twitter.com'],
  linkedin: ['linkedin.com'],
  instagram: ['instagram.com'],
  threads: ['threads.com'],
  tiktok: ['tiktok.com'],
  youtube: ['youtube.com', 'youtu.be'],
} as const;

/**
 * Platforms Exa cannot serve.
 *
 * Neither x.com nor reddit.com appears in Exa's index at all (both block AI
 * crawlers), so searches scoped to those domains return zero results
 * regardless of search type or date range. They stay on Tavily until we move
 * them onto their first-party APIs.
 */
export type TavilyOnlyPlatform = Extract<MentionPlatform, 'x' | 'reddit'>;

/**
 * Tavily-specific domain patterns for more targeted search results.
 * These patterns focus on actual content URLs rather than general domains.
 */
export const TAVILY_SEARCH_DOMAINS: Record<TavilyOnlyPlatform, string[]> = {
  x: ['x.com/*/status'],
  reddit: ['reddit.com/*/*/comments'],
} as const;
