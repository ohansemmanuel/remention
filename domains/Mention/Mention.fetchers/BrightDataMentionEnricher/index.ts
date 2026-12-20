import { Logger } from 'tslog';
import { assertNever } from '@app/utils/assertNever';
import { valueOrNull } from '@app/utils/valueOrNull';
import {
  Mention,
  RedditMention,
  TikTokMention,
  ThreadsMention,
  TwitterMention,
  BlueskyMention,
  LinkedInMention,
  FacebookMention,
  YoutubeMention,
  MentionPlatform,
  InstagramMention,
  MentionWithRelevance,
  MentionWithDataEnrichment,
} from '../../Mention.types/Mention';
import { BrightDataService } from '../../Mention.service/BrightDataService';
import {
  LinkedInScrapePostData,
  TwitterScrapePostData,
  RedditScrapePostData,
  FacebookScrapePostData,
  ThreadsScrapePostData,
  InstagramScrapePostData,
  TikTokScrapePostData,
  BlueskyScrapePostData,
  YoutubeScrapePostData,
} from '../../Mention.service/BrightDataService/types';

const logger = new Logger({ name: 'bright-data-fetcher' });

type EnrichmentResult<T extends MentionWithDataEnrichment = MentionWithDataEnrichment> = {
  success: boolean;
  enrichedMention?: T;
  error?: string;
  originalMention: Mention | MentionWithRelevance;
  circuitBreakerOpen?: boolean;
};

export class BrightDataMentionEnricher {
  /**
   * Enrich a single mention with additional data from Bright Data
   */
  public static async enrichMention(
    mention: Mention | MentionWithRelevance
  ): Promise<EnrichmentResult> {
    try {
      // Check if platform is supported by Bright Data
      if (!BrightDataService.isPlatformSupported(mention.platform)) {
        logger.info('Platform not supported by Bright Data, skipping enrichment', {
          platform: mention.platform,
          url: mention.url,
        });

        return {
          success: false,
          error: `Platform ${mention.platform} not supported by Bright Data`,
          originalMention: mention,
        };
      }

      logger.info('Enriching mention with Bright Data', {
        platform: mention.platform,
        url: mention.url,
        id: mention.id,
      });

      // Scrape the URL with Bright Data
      const scrapeResponse = await BrightDataService.scrapeUrl(mention.platform, mention.url);

      if (!scrapeResponse.success || !scrapeResponse.data) {
        logger.warn('Bright Data scrape failed for mention', {
          platform: mention.platform,
          url: mention.url,
          error: scrapeResponse.error,
        });

        return {
          success: false,
          error: scrapeResponse.error || 'No data returned from Bright Data',
          originalMention: mention,
        };
      }

      // Parse the response based on platform
      const enrichedMention = this.parseBrightDataResponse(mention, scrapeResponse.data);

      logger.info('Successfully enriched mention with Bright Data', {
        platform: mention.platform,
        url: mention.url,
        hasEngagement: !!enrichedMention.engagement,
        hasAuthorDetails: !!enrichedMention.authorDetails,
      });

      return {
        success: true,
        enrichedMention,
        originalMention: mention,
      };
    } catch (error) {
      logger.error('Error enriching mention with Bright Data', {
        platform: mention.platform,
        url: mention.url,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        originalMention: mention,
      };
    }
  }

  /**
   * Enrich multiple mentions with additional data from Bright Data
   */
  public static async enrichMentions(
    mentions: (Mention | MentionWithRelevance)[]
  ): Promise<EnrichmentResult[]> {
    logger.info('Enriching multiple mentions with Bright Data', {
      totalMentions: mentions.length,
      platforms: [...new Set(mentions.map((m) => m.platform))],
    });

    // Group mentions by platform for batch processing
    const mentionsByPlatform = this.groupMentionsByPlatform(mentions);
    const results: EnrichmentResult[] = [];

    // Process each platform's mentions
    await Promise.all(
      Array.from(mentionsByPlatform.entries()).map(async ([platform, platformMentions]) => {
        if (!BrightDataService.isPlatformSupported(platform)) {
          logger.info('Platform not supported by Bright Data, skipping enrichment', {
            platform,
            mentionCount: platformMentions.length,
          });

          // Add failed results for all mentions of this platform
          platformMentions.forEach((mention) => {
            results.push({
              success: false,
              originalMention: mention,
              error: `Platform ${platform} not supported by Bright Data`,
            });
          });

          return;
        }

        // Extract URLs for batch scraping
        const urls = platformMentions.map((m) => m.url);

        // Scrape URLs in batches
        const scrapeResponses = await BrightDataService.scrapeUrls(platform, urls);

        // Build a map from URL to mention for this platform
        const urlToMention = new Map<string, Mention | MentionWithRelevance>();
        platformMentions.forEach((mention) => {
          urlToMention.set(mention.url, mention);
        });

        // Map from mention URL to EnrichmentResult
        const urlToEnrichmentResult = new Map<string, EnrichmentResult>();

        // Process all responses
        scrapeResponses.forEach((scrapeResponse) => {
          if (scrapeResponse.success && scrapeResponse.data) {
            const responseUrl = scrapeResponse.data.url || scrapeResponse.data.post_url;
            const mention = responseUrl ? urlToMention.get(responseUrl) : undefined;

            if (mention) {
              try {
                const enrichedMention = this.parseBrightDataResponse(mention, scrapeResponse.data);
                urlToEnrichmentResult.set(mention.url, {
                  success: true,
                  enrichedMention,
                  originalMention: mention,
                });
              } catch (error) {
                urlToEnrichmentResult.set(mention.url, {
                  success: false,
                  originalMention: mention,
                  error: error instanceof Error ? error.message : String(error),
                });
              }
            }
          }
        });

        // For any mention not in the map, add a failed result
        platformMentions.forEach((mention) => {
          if (!urlToEnrichmentResult.has(mention.url)) {
            urlToEnrichmentResult.set(mention.url, {
              success: false,
              error: 'No data returned from Bright Data',
              originalMention: mention,
            });
          }
        });

        // Collect results in the original order
        const resultsForPlatform = platformMentions.map(
          (mention) => urlToEnrichmentResult.get(mention.url)!
        );

        results.push(...resultsForPlatform);
      })
    );

    const successCount = results.filter((r) => r.success).length;

    logger.info('Completed enriching mentions with Bright Data', {
      totalMentions: mentions.length,
      successfulEnrichments: successCount,
      failedEnrichments: mentions.length - successCount,
    });

    return results;
  }

  /**
   * Parse Bright Data response based on platform and return platform-specific mention type
   */
  private static parseBrightDataResponse(
    mention: Mention | MentionWithRelevance,
    brightDataResponse: any
  ): MentionWithDataEnrichment {
    switch (mention.platform) {
      case 'linkedin':
        return this.parseLinkedInResponse(mention, brightDataResponse);

      case 'x':
        return this.parseTwitterResponse(mention, brightDataResponse);

      case 'reddit':
        return this.parseRedditResponse(mention, brightDataResponse);

      case 'facebook':
        return this.parseFacebookResponse(mention, brightDataResponse);

      case 'threads':
        return this.parseThreadsResponse(mention, brightDataResponse);

      case 'instagram':
        return this.parseInstagramResponse(mention, brightDataResponse);

      case 'tiktok':
        return this.parseTikTokResponse(mention, brightDataResponse);

      case 'bsky':
        return this.parseBlueskyResponse(mention, brightDataResponse);

      case 'youtube':
        return this.parseYoutubeResponse(mention, brightDataResponse);

      default:
        logger.warn('Unknown platform for Bright Data parsing');
        return assertNever(mention.platform);
    }
  }

  /**
   * Parse LinkedIn-specific response
   */
  private static parseLinkedInResponse(
    baseMention: Mention | MentionWithRelevance,
    data: any
  ): LinkedInMention {
    const postData = data as LinkedInScrapePostData;

    return {
      ...baseMention,
      platform: 'linkedin',
      timestamp: postData.date_posted
        ? new Date(postData.date_posted).getTime()
        : baseMention.timestamp,
      engagement: {
        likes: valueOrNull(postData.num_likes),
        comments: valueOrNull(postData.num_comments),
      },
      authorDetails: {
        profileUrl: valueOrNull(postData.use_url),
        userTitle: valueOrNull(postData.user_title),
        followers: valueOrNull(postData.user_followers),
        accountType: valueOrNull(postData.account_type),
        profileImageUrl: valueOrNull(postData.author_profile_pic),
      },
      metadata: {
        title: valueOrNull(postData.title),
        hashtags: valueOrNull(postData.hashtags),
        content: valueOrNull(postData.post_text),
        postType: valueOrNull(postData.post_type),
        timestamp: valueOrNull(postData.date_posted),
        contentHtml: valueOrNull(postData.post_text_html),
      },
      media: {
        images: valueOrNull(postData.images),
        videos: valueOrNull(postData.videos),
      },
    };
  }

  /**
   * Parse Twitter/X-specific response
   */
  private static parseTwitterResponse(
    baseMention: Mention | MentionWithRelevance,
    data: any
  ): TwitterMention {
    const postData = data as TwitterScrapePostData;

    return {
      ...baseMention,
      platform: 'x',
      timestamp: postData.date_posted
        ? new Date(postData.date_posted).getTime()
        : baseMention.timestamp,
      engagement: {
        likes: valueOrNull(postData.likes),
        retweets: valueOrNull(postData.reposts),
        replies: valueOrNull(postData.replies),
        bookmarks: valueOrNull(postData.bookmarks),
        views: valueOrNull(postData.views),
      },
      authorDetails: {
        followers: valueOrNull(postData.followers),
        verified: valueOrNull(postData.is_verified),
        profileUrl: valueOrNull(postData.profile_image_link),
        profileImageUrl: valueOrNull(postData.profile_image_link),
        username: valueOrNull(postData.user_posted),
      },
      metadata: {
        timestamp: valueOrNull(postData.date_posted),
        content: valueOrNull(postData.description),
      },
      media: {
        images: valueOrNull(postData.photos),
        videos: valueOrNull(postData.videos),
      },
    };
  }

  /**
   * Parse Reddit-specific response
   */
  private static parseRedditResponse(
    baseMention: Mention | MentionWithRelevance,
    data: any
  ): RedditMention {
    const postData = data as RedditScrapePostData;

    return {
      ...baseMention,
      platform: 'reddit',
      timestamp: postData.date_posted
        ? new Date(postData.date_posted).getTime()
        : baseMention.timestamp,
      engagement: {
        likes: null,
        upvotes: valueOrNull(postData.num_upvotes),
        comments: valueOrNull(postData.num_comments),
        postKarma: valueOrNull(postData.post_karma),
      },
      metadata: {
        tag: valueOrNull(postData.tag),
        title: valueOrNull(postData.title),
        content: valueOrNull(postData.description),
        subreddit: valueOrNull(postData.community_name),
        timestamp: valueOrNull(postData.date_posted),
        communityDescription: valueOrNull(postData.community_description),
        communityMembers: valueOrNull(postData.community_members_num),
        embeddedLinks: valueOrNull(postData.embedded_links),
      },
      authorDetails: {
        profileUrl: valueOrNull(`https://reddit.com/user/${postData.user_posted}`),
        username: valueOrNull(postData.user_posted),
        bioDescription: valueOrNull(postData.bio_description),
      },
      media: {
        images: valueOrNull(postData.photos),
        videos: valueOrNull(postData.videos),
      },
    };
  }

  /**
   * Parse Facebook-specific response
   */
  private static parseFacebookResponse(
    baseMention: Mention | MentionWithRelevance,
    data: any
  ): FacebookMention {
    const postData = data as FacebookScrapePostData;

    return {
      ...baseMention,
      platform: 'facebook',
      timestamp: postData.date_posted
        ? new Date(postData.date_posted).getTime()
        : baseMention.timestamp,
      engagement: {
        likes: valueOrNull(postData.likes),
        comments: valueOrNull(postData.num_comments),
        shares: valueOrNull(postData.num_shares),
      },
      authorDetails: {
        profileUrl: valueOrNull(postData.user_url),
        username: valueOrNull(postData.user_username_raw),
        profileImageUrl: valueOrNull(postData.avatar_image_url),
        isVerified: valueOrNull(postData.page_is_verified),
        profileId: valueOrNull(postData.profile_id),
      },
      metadata: {
        content: valueOrNull(postData.content),
        postId: valueOrNull(postData.post_id),
        postType: valueOrNull(postData.post_type),
        hashtags: valueOrNull(postData.hashtags),
        timestamp: valueOrNull(postData.date_posted),
        title: valueOrNull(postData.post_external_title),
        isSponsored: valueOrNull(postData.is_sponsored),
      },
      media: {
        images: valueOrNull(postData.post_image ? [postData.post_image] : []),
        videos: valueOrNull(
          postData.attachments?.filter((a) => a.type === 'video').map((a) => a.video_url) || []
        ),
      },
    };
  }

  /**
   * Parse Threads-specific response
   */
  private static parseThreadsResponse(
    baseMention: Mention | MentionWithRelevance,
    data: any
  ): ThreadsMention {
    const postData = data as ThreadsScrapePostData;

    return {
      ...baseMention,
      platform: 'threads',
      engagement: {
        likes: postData.likes,
        replies: postData.replies,
        reposts: postData.reposts,
      },
      authorDetails: {
        profileUrl: postData.profile_url,
      },
      metadata: {
        postType: 'threads_post',
        timestamp: postData.timestamp,
        content: valueOrNull(postData.content) ?? '',
      },
    };
  }

  /**
   * Parse Instagram-specific response
   */
  private static parseInstagramResponse(
    baseMention: Mention | MentionWithRelevance,
    data: any
  ): InstagramMention {
    const postData = data as InstagramScrapePostData;

    return {
      ...baseMention,
      platform: 'instagram',
      engagement: {
        likes: postData.likes,
        comments: postData.comments,
      },
      authorDetails: {
        profileUrl: postData.profile_url,
      },
      media: {
        images: postData.media_urls,
      },
      metadata: {
        timestamp: postData.timestamp,
        postType: 'instagram_post',
      },
    };
  }

  /**
   * Parse TikTok-specific response
   */
  private static parseTikTokResponse(
    baseMention: Mention | MentionWithRelevance,
    data: any
  ): TikTokMention {
    const postData = data as TikTokScrapePostData;

    return {
      ...baseMention,
      platform: 'tiktok',
      engagement: {
        likes: postData.likes,
        comments: postData.comments,
        shares: postData.shares,
      },
      authorDetails: {
        profileUrl: postData.profile_url,
      },
      media: {
        videoUrl: postData.video_url,
      },
      metadata: {
        timestamp: postData.timestamp,
        postType: 'tiktok_video',
      },
    };
  }

  /**
   * Parse Bluesky-specific response
   */
  private static parseBlueskyResponse(
    baseMention: Mention | MentionWithRelevance,
    data: any
  ): BlueskyMention {
    const postData = data as BlueskyScrapePostData;

    return {
      ...baseMention,
      platform: 'bsky',
      engagement: {
        likes: postData.likes,
        reposts: postData.reposts,
        replies: postData.replies,
      },
      authorDetails: {
        profileUrl: postData.profile_url,
        handle: postData.author, // Extract handle from author field
      },
      metadata: {
        timestamp: postData.timestamp,
        postType: 'bluesky_post',
        content: valueOrNull(postData.content) ?? '',
      },
    };
  }

  /**
   * Parse YouTube-specific response
   */
  private static parseYoutubeResponse(
    baseMention: Mention | MentionWithRelevance,
    data: any
  ): YoutubeMention {
    const postData = data as YoutubeScrapePostData;
    return {
      ...baseMention,
      platform: 'youtube',
      timestamp: postData.date_posted
        ? new Date(postData.date_posted).getTime()
        : baseMention.timestamp,
      engagement: {
        likes: postData.likes ?? 0,
        views: postData.views ?? 0,
        comments: postData.num_comments ?? 0,
      },
      authorDetails: {
        profileUrl: postData.channel_url,
        channelUrl: postData.channel_url,
        username: postData.youtuber,
        handle: postData.handle_name,
        avatarUrl: postData.avatar_img_channel,
        subscribers: postData.subscribers,
        verified: postData.verified,
      },
      metadata: {
        postType: postData.post_type,
        timestamp: postData.date_posted,
        description: postData.description,
        videoId: postData.video_id,
        videoLength: postData.video_length,
        transcript: postData.transcript,
        tags: postData.tags,
        isSponsored: postData.is_sponsored,
        isAgeRestricted: postData.is_age_restricted,
      },
      media: {
        videoUrl: postData.video_url,
        previewImage: postData.preview_image,
      },
    };
  }

  /**
   * Group mentions by platform for batch processing
   */
  private static groupMentionsByPlatform(
    mentions: (Mention | MentionWithRelevance)[]
  ): Map<MentionPlatform, (Mention | MentionWithRelevance)[]> {
    const grouped = new Map<MentionPlatform, (Mention | MentionWithRelevance)[]>();

    mentions.forEach((mention) => {
      if (!grouped.has(mention.platform)) {
        grouped.set(mention.platform, []);
      }
      grouped.get(mention.platform)!.push(mention);
    });

    return grouped;
  }

  /**
   * Get enrichment statistics
   */
  public static getEnrichmentStats(results: EnrichmentResult[]): {
    total: number;
    successful: number;
    failed: number;
    successRate: number;
    errorsByPlatform: Record<MentionPlatform, number>;
  } {
    const stats = {
      total: results.length,
      successful: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      successRate: 0,
      errorsByPlatform: {} as Record<MentionPlatform, number>,
    };

    stats.successRate = (stats.successful / stats.total) * 100;

    // Count errors by platform
    results.forEach((result) => {
      if (!result.success) {
        const { platform } = result.originalMention;
        stats.errorsByPlatform[platform] = (stats.errorsByPlatform[platform] || 0) + 1;
      }
    });

    return stats;
  }

  /**
   * Type-safe enrichment for specific platforms
   */
  public static async enrichTwitterMention(
    mention: (Mention | MentionWithRelevance) & { platform: 'x' }
  ): Promise<EnrichmentResult<TwitterMention>> {
    const result = await this.enrichMention(mention);
    return result as EnrichmentResult<TwitterMention>;
  }

  public static async enrichLinkedInMention(
    mention: (Mention | MentionWithRelevance) & { platform: 'linkedin' }
  ): Promise<EnrichmentResult<LinkedInMention>> {
    const result = await this.enrichMention(mention);
    return result as EnrichmentResult<LinkedInMention>;
  }

  public static async enrichRedditMention(
    mention: (Mention | MentionWithRelevance) & { platform: 'reddit' }
  ): Promise<EnrichmentResult<RedditMention>> {
    const result = await this.enrichMention(mention);
    return result as EnrichmentResult<RedditMention>;
  }

  public static async enrichFacebookMention(
    mention: (Mention | MentionWithRelevance) & { platform: 'facebook' }
  ): Promise<EnrichmentResult<FacebookMention>> {
    const result = await this.enrichMention(mention);
    return result as EnrichmentResult<FacebookMention>;
  }

  public static async enrichThreadsMention(
    mention: (Mention | MentionWithRelevance) & { platform: 'threads' }
  ): Promise<EnrichmentResult<ThreadsMention>> {
    const result = await this.enrichMention(mention);
    return result as EnrichmentResult<ThreadsMention>;
  }

  public static async enrichInstagramMention(
    mention: (Mention | MentionWithRelevance) & { platform: 'instagram' }
  ): Promise<EnrichmentResult<InstagramMention>> {
    const result = await this.enrichMention(mention);
    return result as EnrichmentResult<InstagramMention>;
  }

  public static async enrichTikTokMention(
    mention: (Mention | MentionWithRelevance) & { platform: 'tiktok' }
  ): Promise<EnrichmentResult<TikTokMention>> {
    const result = await this.enrichMention(mention);
    return result as EnrichmentResult<TikTokMention>;
  }

  public static async enrichBlueskyMention(
    mention: (Mention | MentionWithRelevance) & { platform: 'bsky' }
  ): Promise<EnrichmentResult<BlueskyMention>> {
    const result = await this.enrichMention(mention);
    return result as EnrichmentResult<BlueskyMention>;
  }
}
