import { Logger } from 'tslog';
import retry from 'async-retry';
import { endOfDay, subDays, subHours } from 'date-fns';
import { AppBskyFeedDefs, AtpAgent } from '@atproto/api';

import { validateEnv } from '@app/utils/validateEnv';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import { BlueskyMention } from '@app/domains/Mention/Mention.types/Mention';

import {
  getMentionFetchLimit,
  getMentionLookbackHours,
} from '../Mention.utils/mentionFetchSettings';

/**
 * Bluesky's searchPosts accepts at most 100 results per request
 */
const BLUESKY_MAX_SEARCH_LIMIT = 100;

type FetchFromBlueskyParams = {
  keyword: Keyword;
  cursor?: string;
  limit?: number;
  startTime?: Date;
  endTime?: Date;
  sort?: 'top' | 'latest';
  globalAgent: AtpAgent | null;
};

const logger = new Logger({ name: 'bluesky-fetcher' });

export class BlueskyFetcher {
  private static async getAgent(globalAgent: AtpAgent | null): Promise<AtpAgent> {
    if (globalAgent) {
      return globalAgent;
    }

    // If no external agent provided, create a new one
    const agent = new AtpAgent({
      service: 'https://bsky.social',
    });

    await this.loginAgent(agent);
    return agent;
  }

  public static async loginAgent(agent: AtpAgent): Promise<void> {
    logger.info('Logging in to Bluesky API');

    try {
      await agent.login({
        identifier: validateEnv('BLUESKY_HANDLE'),
        password: validateEnv('BLUESKY_APP_PASSWORD'),
      });

      logger.info('Successfully logged in to Bluesky API');
    } catch (error) {
      logger.error('Failed to login to Bluesky API', {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Execute a Bluesky API request with automatic authentication handling
   * This centralizes all authentication logic in one place
   */
  public static async executeWithAuth<T>(
    agent: AtpAgent,
    operation: (agent: AtpAgent) => Promise<T>
  ): Promise<T> {
    try {
      // First attempt with current authentication
      const result = await operation(agent);
      return result;
    } catch (error) {
      // If authentication error, try to re-login and retry once
      if (
        error instanceof Error &&
        'status' in error &&
        typeof error.status === 'number' &&
        error.status === 401
      ) {
        logger.warn('Authentication error, attempting to re-login', {
          error: error instanceof Error ? error.message : String(error),
        });

        // Re-login with the same agent
        await this.loginAgent(agent);

        const result = await operation(agent);
        return result;
      }

      // Re-throw any other errors
      throw error;
    }
  }

  private static getSearchQuery(keyword: Keyword): string {
    if (keyword.query) {
      return keyword.query;
    }

    return keyword.value.includes(' ') ? `"${keyword.value}"` : keyword.value;
  }

  /**
   * Transform a Bluesky PostView into Mention format with BlueskyMention fields
   */
  private static transformPostToMention(
    post: AppBskyFeedDefs.PostView,
    keyword: Keyword
  ): BlueskyMention {
    const { text, langs, facets } = post.record as {
      text: string;
      langs?: string[];
      facets?: any[];
    };

    // Extract hashtags from facets
    const hashtags: string[] = [];
    if (facets) {
      facets.forEach((facet) => {
        if (facet.features) {
          facet.features.forEach((feature: any) => {
            if (feature.$type === 'app.bsky.richtext.facet#tag' && feature.tag) {
              hashtags.push(feature.tag);
            }
          });
        }
      });
    }

    // Extract media
    const media: any = {};
    if (post.embed) {
      if (post.embed.$type === 'app.bsky.embed.images#view' && post.embed.images) {
        const imagesEmbed = post.embed as any;
        media.images = imagesEmbed.images?.map((img: any) => img.fullsize);
      }

      if (post.embed.$type === 'app.bsky.embed.video#view' && post.embed.playlist) {
        const videoEmbed = post.embed as any;
        media.videos = [videoEmbed.playlist];
      }

      if (post.embed.$type === 'app.bsky.embed.external#view' && post.embed.external) {
        const externalEmbed = post.embed as any;
        media.external = {
          url: externalEmbed.external?.uri,
          title: externalEmbed.external?.title,
          description: externalEmbed.external?.description,
          thumbnail: externalEmbed.external?.thumb,
        };
      }
    }

    // Check if user has verified status based on labels
    const isVerified =
      post.author.labels?.some((label) => label.val === 'verified' || label.val === 'official') ||
      false;

    // Determine post type
    const postType = post.reply ? 'bluesky_reply' : 'bluesky_post';

    const blueskyMention: BlueskyMention = {
      // Base fields
      id: post.uri,
      url: `https://bsky.app/profile/${post.author.handle}/post/${post.uri.split('/').pop()}`,
      text,
      title: `${text.slice(0, 50)}...`,
      author: post.author.handle,
      keyword: keyword.value,
      timestamp: new Date(post.indexedAt).getTime(),
      platform: 'bsky' as const,
      isRead: false,

      // Bluesky-specific fields
      engagement: {
        likes: post.likeCount || 0,
        reposts: post.repostCount || 0,
        replies: post.replyCount || 0,
        quotes: post.quoteCount || 0,
      },
      authorDetails: {
        profileUrl: `https://bsky.app/profile/${post.author.handle}`,
        handle: post.author.handle,
        displayName: post.author.displayName,
        avatar: post.author.avatar,
        description: (post.author.description as string) || undefined,
        followersCount: (post.author as any).followersCount || undefined,
        verified: isVerified,
      },
      metadata: {
        postType,
        timestamp: post.indexedAt,
        language: langs?.[0],
        hashtags: hashtags.length > 0 ? hashtags : undefined,
        content: text,
      },
      media: Object.keys(media).length > 0 ? media : undefined,
    };

    return blueskyMention;
  }

  private static async fetchFromBluesky({
    keyword,
    cursor,
    endTime,
    startTime,
    globalAgent,
    limit,
    sort = 'latest',
  }: FetchFromBlueskyParams): Promise<BlueskyMention[]> {
    // Get agent (either external or create new)
    const agent = await this.getAgent(globalAgent);
    const query = this.getSearchQuery(keyword);

    const normalisedLimit = Math.min(limit ?? getMentionFetchLimit(), BLUESKY_MAX_SEARCH_LIMIT);

    logger.info('Fetching from Bluesky', {
      query,
      cursor,
      limit: normalisedLimit,
      endTime: endTime?.toISOString(),
      startTime: startTime?.toISOString(),
    });

    const response = await retry(
      async (bail) => {
        try {
          return await this.executeWithAuth(agent, async (authenticatedAgent) =>
            authenticatedAgent.app.bsky.feed.searchPosts({
              q: query,
              cursor,
              limit: normalisedLimit,
              sort,
              since: startTime?.toISOString(),
              until: endTime?.toISOString(),
            })
          );
        } catch (error) {
          /**
           * If it's a 4xx error (other than 401), don't retry as it's likely a client error
           * Note: 401 errors are already handled in executeWithAuth
           */
          if (error instanceof Error && 'status' in error && typeof error.status === 'number') {
            if (error.status >= 400 && error.status < 500 && error.status !== 401) {
              return bail(error);
            }
          }

          throw error;
        }
      },
      {
        retries: 3,
        factor: 2,
        minTimeout: 1000,
        maxTimeout: 10000,
        onRetry: (error, attempt) => {
          logger.warn(`Retry attempt ${attempt} for Bluesky API call`, {
            error: error instanceof Error ? error.message : String(error),
            query,
            retriesLeft: 3 - attempt,
          });
        },
      }
    );

    if (!response) {
      logger.warn('No response from Bluesky API', {
        query,
        cursor,
        limit,
        endTime: endTime?.toISOString(),
        startTime: startTime?.toISOString(),
      });

      throw new Error('No response from Bluesky API');
    }

    const { data } = response;

    return data.posts.map((post: AppBskyFeedDefs.PostView) =>
      this.transformPostToMention(post, keyword)
    );
  }

  /**
   * Follow-up runs search back over Bluesky's whole run interval plus a small
   * overlap, so no posts fall between runs; duplicates are dropped by URL.
   */
  private static getDateRange(isInitialRun: boolean) {
    const now = new Date();
    return {
      endTime: endOfDay(now),
      startTime: isInitialRun ? subDays(now, 30) : subHours(now, getMentionLookbackHours('bsky')),
    };
  }

  public static async fetch({
    keyword,
    isInitialRun,
    globalAgent,
    fetchLimit,
  }: {
    keyword: Keyword;
    isInitialRun: boolean;
    globalAgent: AtpAgent | null;
    fetchLimit?: number;
  }) {
    const { startTime, endTime } = this.getDateRange(isInitialRun);

    logger.info('Fetching Bluesky mentions', {
      keyword: keyword.value,
      endTime: endTime.toISOString(),
      startTime: startTime.toISOString(),
      fetchLimit,
    });

    const results = await this.fetchFromBluesky({
      keyword,
      endTime,
      startTime,
      globalAgent,
      limit: fetchLimit,
      sort: isInitialRun ? 'top' : 'latest',
    });

    logger.info(
      `Fetched ${results.length} Bluesky results in ${
        isInitialRun ? 'an initial run' : 'a subsequent run'
      }`
    );

    return results;
  }
}
