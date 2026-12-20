import { Logger } from 'tslog';
import { Redis } from '@upstash/redis';

import { redis, redisDev } from '@app/utils/redis';
import { redisKeys } from '@app/constants/redisKeys';
import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

import { classifyMemoryContent } from './classifyMemoryContent';

export type PostMemoryEntry = {
  id: string;
  url: string;
  content: string;
  timestamp: number;
  platformUserId: string;
  isPromotional: boolean;
  platform: SupportedDirectPostingSocialIntegration;

  author?: string;
  title?: string;
  subreddit?: string; // For Reddit posts
};

export type MemoryQueryParams = {
  platformUserId: string;
  platform: SupportedDirectPostingSocialIntegration;
  subreddit?: string;
  timeframe?: {
    days?: number;
    hours?: number;
  };
  onlyPromotional?: boolean;
  onlyOrganic?: boolean;
};

type SavePostParams = {
  url: string;
  reply: string;
  isTestRun: boolean;
  retentionDays: number;
  platformUserId: string;

  title?: string;
  author?: string;
} & (
  | {
      platform: 'x';
    }
  | {
      platform: 'reddit';
      subreddit: string;
    }
  | {
      platform: 'bsky';
    }
);

const log = new Logger({ name: 'MemoryService' });

/**
 * MemoryService handles storing and retrieving user's post history for context-aware replies.
 *
 * Simple approach: Store complete PostMemoryEntry objects in Redis sorted sets with expiration.
 */
export class MemoryService {
  private static getRedisClient(isTestRun?: boolean): Redis {
    return isTestRun ? redisDev : redis;
  }

  /**
   * Save a post to memory with automatic content classification
   */
  static async savePost(params: SavePostParams): Promise<{
    isPromotional: boolean;
    message: string;
    entryId?: string;
  }> {
    const {
      url,
      title,
      author,
      reply,
      platform,
      retentionDays,
      platformUserId,
      isTestRun = false,
    } = params;

    log.info('Saving post to memory', params);

    const redisClient = this.getRedisClient(isTestRun);

    const isPromotional = await this.classifyContent({
      url,
      reply,
      isTestRun,
      platformUserId,
    });

    const timestamp = Date.now();
    const subreddit = platform === 'reddit' ? params.subreddit.toLowerCase() : undefined;

    const entryId = `${platform}_${platformUserId}${
      subreddit ? `_r/${subreddit}` : ''
    }_${timestamp}`;

    // Create complete memory entry
    const memoryEntry: PostMemoryEntry = {
      url,
      author,
      title,
      platform,
      subreddit,
      timestamp,
      id: entryId,
      isPromotional,
      content: reply,
      platformUserId,
    };

    // Store complete entry in a single sorted set per user/platform
    const postsKey = redisKeys.memory.posts({
      platform,
      isTestRun,
      platformUserId,
      subspace: subreddit,
    });

    // Store complete entry as JSON with timestamp as score
    await redisClient.zadd(postsKey, {
      score: timestamp,
      member: JSON.stringify(memoryEntry),
    });

    // Set expiration on the entire key
    const expirationSeconds = retentionDays * 24 * 60 * 60;
    await redisClient.expire(postsKey, expirationSeconds);

    log.info(`Post saved to memory (${isPromotional ? 'promotional' : 'organic'})`, {
      entryId,
      isPromotional,
    });

    return {
      entryId,
      isPromotional,
      message: `Post saved to memory (${isPromotional ? 'promotional' : 'organic'})`,
    };
  }

  /**
   * Query posts from memory based on various criteria
   */
  static async queryPosts(params: MemoryQueryParams & { isTestRun?: boolean }): Promise<{
    posts: PostMemoryEntry[];
    totalCount: number;
    promotionalCount: number;
    organicCount: number;
  }> {
    const {
      platform,
      subreddit,
      timeframe,
      onlyOrganic,
      onlyPromotional,
      platformUserId,
      isTestRun = false,
    } = params;

    log.info('Querying posts from memory', params);

    const redisClient = this.getRedisClient(isTestRun);

    // Calculate time range
    const now = Date.now();
    let minTimestamp = 0;

    if (timeframe) {
      const hoursBack = (timeframe.days || 0) * 24 + (timeframe.hours || 0);
      minTimestamp = now - hoursBack * 60 * 60 * 1000;
    }

    // Get posts from Redis sorted set
    const postsKey = redisKeys.memory.posts({
      platform,
      isTestRun,
      platformUserId,
      subspace: subreddit,
    });

    log.info('Querying Redis with parameters', {
      postsKey,
      minTimestamp,
      timeframe,
    });

    // Query posts using score-based range (timestamps as scores)
    const rawEntries = await redisClient.zrange(postsKey, minTimestamp, now, {
      byScore: true,
    });

    const queriedPosts: PostMemoryEntry[] = rawEntries
      .map((entry: any) => {
        try {
          if (typeof entry === 'string') {
            return JSON.parse(entry) as PostMemoryEntry;
          }
          if (typeof entry === 'object' && entry !== null) {
            return entry as PostMemoryEntry;
          }
          return null;
        } catch {
          return null;
        }
      })
      .filter((post): post is PostMemoryEntry => post !== null);

    log.info('Parsed posts before filtering', {
      allPostsCount: queriedPosts.length,
      firstPost: queriedPosts[0],
    });

    // Apply promotional filters
    let filteredPosts = queriedPosts;

    if (onlyPromotional) {
      filteredPosts = queriedPosts.filter((post) => post.isPromotional);
    } else if (onlyOrganic) {
      filteredPosts = queriedPosts.filter((post) => !post.isPromotional);
    }

    // Sort by timestamp (newest first)
    const posts = filteredPosts.sort((a, b) => b.timestamp - a.timestamp);

    const promotionalCount = posts.filter((p) => p.isPromotional).length;
    const organicCount = posts.filter((p) => !p.isPromotional).length;

    log.info('Posts queried from memory', {
      organicCount,
      promotionalCount,
      totalCount: posts.length,
    });

    return {
      posts,
      organicCount,
      promotionalCount,
      totalCount: posts.length,
    };
  }

  /**
   * Classify content as promotional or organic using AI
   */
  private static async classifyContent(params: {
    reply: string;
    platformUserId: string;
    url: string;
    isTestRun?: boolean;
  }): Promise<boolean> {
    const { reply, platformUserId, url, isTestRun = false } = params;

    const redisClient = this.getRedisClient(isTestRun);
    const cacheKey = redisKeys.memory.classification({
      url,
      isTestRun,
      platformUserId,
    });

    // Check cache first
    const cached = await redisClient.get(cacheKey);

    if (cached !== null) {
      return cached === 'promotional';
    }

    // Use AI to classify content
    const result = await classifyMemoryContent({ content: reply });

    const isPromotional = result.toLowerCase().includes('promotional');

    // Cache the result for 24 hours
    await redisClient.setex(cacheKey, 24 * 60 * 60, isPromotional ? 'promotional' : 'organic');

    return isPromotional;
  }
}
