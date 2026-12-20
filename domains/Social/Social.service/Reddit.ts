import pAll from 'p-all';
import retry from 'async-retry';
import { Logger } from 'tslog';
import { redis } from '@app/utils/redis';
import { redisKeys } from '@app/constants/redisKeys';
import { wrapRedis } from '@app/utils/wrapRedis';
import { enqueueJob } from '@app/utils/enqueueJob';
import { assertNever } from '@app/utils/assertNever';
import { validateEnv } from '@app/utils/validateEnv';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { isValidRedditPostUrl } from '@app/domains/Automations/Automation.utils/isValidRedditPostUrl';

const log = new Logger({ name: 'RedditService' });

export type RedditPostsSort = 'new' | 'best' | 'hot' | 'top' | 'rising';

export type RedditTimeFilter = 'hour' | 'day' | 'week' | 'month' | 'year' | 'all';

export type RedditComment = {
  id: string;
  body: string;
  author: string;
  score: number;
  created: Date;
  awards: number;
  isStickied: boolean;
  replyCount: number;
  topReplyScore: number;
};

export type RedditPost = {
  title: string;
  text: string;
  url: string;
  author: string;
  subreddit: string;
  score: number;
  numComments: number;
  created: Date;
  isVideo: boolean;
  media: Array<{
    type: 'image' | 'video' | 'audio' | 'text';
    url: string;
  }>;
  thumbnail: string;
  topComments: RedditComment[];
  postKarma?: number;
  subredditDetails?: {
    description?: string | null;
    members?: number | null;
  };
  authorDetails?: {
    profileUrl?: string;
    bioDescription?: string | null;
  };
  postFlair?: string | null;
  embeddedLinks?: string[];
  engagement?: {
    upvotes: number;
    comments: number;
    postKarma: number;
  };
};

type RedditAccessTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
};

type RedditThing<T> = {
  kind: string;
  data: T;
};

type RedditListing<T> = {
  data: {
    children: RedditThing<T>[];
  };
};

type RedditPostData = {
  title: string;
  text: string;
  url: string;
  author: string;
  subreddit: string;
  score: number;
  num_comments: number;
  created_utc: number;
  is_video: boolean;
  is_gallery?: boolean;
  media: {
    reddit_video?: {
      fallback_url?: string;
      hls_url?: string;
      dash_url?: string;
      width?: number;
      height?: number;
    };
    oembed?: {
      type?: string;
      html?: string;
      thumbnail_url?: string;
      width?: number;
      height?: number;
    };
  } | null;
  gallery_data?: {
    items?: Array<{
      media_id: string;
      id: number;
      caption?: string;
    }>;
  };
  thumbnail: string;
  selftext: string;
  permalink: string;
  media_metadata?: Record<
    string,
    {
      s?: {
        u?: string;
        x?: number;
        y?: number;
      };
      status?: string;
      e?: string;
      m?: string;
    }
  >;
  preview?: {
    images?: Array<{
      source?: {
        url?: string;
        width?: number;
        height?: number;
      };
      resolutions?: Array<{
        url?: string;
        width?: number;
        height?: number;
      }>;
    }>;
  };
  link_flair_text?: string;
  author_flair_text?: string;
  subreddit_subscribers?: number;
  subreddit_description?: string;
  domain?: string;
  url_overridden_by_dest?: string;
  ups?: number;
  downs?: number;
  total_awards_received?: number;
  gilded?: number;
  upvote_ratio?: number;
};

type RedditCommentData = {
  id: string;
  body: string;
  author: string;
  score: number;
  created_utc: number;
  total_awards_received: number;
  stickied: boolean;
  replies?: RedditListing<RedditCommentData>;
};

type RedditRuleData = {
  kind: string;
  description: string;
  short_name: string;
  violation_reason: string;
  created_utc: number;
  priority: number;
  description_html?: string;
};

type RedditSubredditRulesResponse = {
  rules: RedditRuleData[];
  site_rules: string[];
  site_rules_flow: {
    _id: string;
    flow_id: string;
    title: string;
    icon_url?: string;
  }[];
};

export type SubredditRule = {
  kind: string;
  name: string;
  description: string;
  violationReason: string;
  created: Date;
  priority: number;
  descriptionHtml?: string;
};

export type SubredditRules = {
  rules: SubredditRule[];
  siteRules: string[];
};

const DEFAULT_CONSTRUCTOR_PARAMS = {
  app: 'Remention',
  version: '1.0',
};

export class RedditService {
  app: string = DEFAULT_CONSTRUCTOR_PARAMS.app;
  version: string = DEFAULT_CONSTRUCTOR_PARAMS.version;

  private accessToken: string | null = null;
  private tokenExpiryTime: number | null = null;

  constructor(
    params: {
      app: string;
      version: string;
    } = DEFAULT_CONSTRUCTOR_PARAMS
  ) {
    this.app = params.app;
    this.version = params.version;
  }

  private getUserAgent() {
    // Reddit asks API clients to identify the developer's Reddit account in the user agent
    const owner = process.env.REDDIT_USERNAME ? ` (by /u/${process.env.REDDIT_USERNAME})` : '';

    return `${this.app}:${validateEnv('REDDIT_CLIENT_ID')}:${this.version}${owner}`;
  }

  private getOutboundHeaders() {
    return {
      Authorization: `Basic ${Buffer.from(
        `${validateEnv('REDDIT_CLIENT_ID')}:${validateEnv('REDDIT_CLIENT_SECRET')}`
      ).toString('base64')}`,
      'User-Agent': this.getUserAgent(),
      'Content-Type': 'application/x-www-form-urlencoded',
    };
  }

  /**
   * NB: Gets the Remention app access token.
   * NOT a user's access token.
   */
  private async getAccessToken() {
    const cachedToken = await redis.get(redisKeys.redditService.accessToken());

    if (cachedToken) {
      this.accessToken = cachedToken as string;
      return cachedToken as string;
    }

    if (this.accessToken && this.tokenExpiryTime && Date.now() < this.tokenExpiryTime - 60000) {
      return this.accessToken;
    }

    log.info('Fetching Reddit access token ...');

    const response = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Basic ${Buffer.from(
          `${validateEnv('REDDIT_CLIENT_ID')}:${validateEnv('REDDIT_CLIENT_SECRET')}`
        ).toString('base64')}`,
      },
      body: 'grant_type=client_credentials',
    });

    if (!response.ok) {
      throw new Error(`Reddit auth error: ${response.status} ${await response.text()}`);
    }

    const data = (await response.json()) as RedditAccessTokenResponse;

    this.accessToken = data.access_token;
    this.tokenExpiryTime = Date.now() + data.expires_in * 1000;

    /**
     * Cache in Redis with expiry 1 minute (60 seconds) before actual token expiry
     */
    const redisExpirySeconds = data.expires_in - 60;

    log.info('Caching Reddit access token in Redis ...', { redisExpirySeconds });

    if (redisExpirySeconds > 0) {
      log.info('Setting Redis cache ...', { redisExpirySeconds });

      await redis.set(redisKeys.redditService.accessToken(), data.access_token, {
        ex: redisExpirySeconds,
      });
    }

    return this.accessToken;
  }

  private async withRetry<T>(operation: () => Promise<T>, errorMessage: string): Promise<T> {
    try {
      // @ts-expect-error retry returns void on bail
      return retry(
        async (bail) => {
          try {
            return await operation();
          } catch (error) {
            log.error(`Retry operation failed: ${errorMessage}`, { error });
            // Bail on specific errors we don't want to retry
            if (
              error instanceof Error &&
              // Don't retry on client errors (4xx)
              (error.message.includes('400') || // Bad request
                error.message.includes('401') || // Unauthorized
                error.message.includes('403') || // Forbidden
                error.message.includes('404') || // Not found
                error.message.includes('429') || // Too many requests
                // Don't retry on gone/permanent errors
                error.message.includes('410')) // Gone
            ) {
              return bail(error as Error);
            }

            throw error; // Will trigger retry
          }
        },
        {
          retries: 3,
          factor: 2, // exponential factor
          minTimeout: 1000, // 1 second
          onRetry: (error, attempt) => {
            log.warn(`Retry attempt ${attempt}/3 failed`, { error });
          },
        }
      );
    } catch (error) {
      log.error(`Operation failed after retries: ${errorMessage}`, { error });

      if (error instanceof Error) {
        throw new Error(`${errorMessage}: ${error.message}`);
      }
      throw new Error(errorMessage);
    }
  }

  private processComment(comment: RedditCommentData): RedditComment {
    const replies = comment.replies?.data?.children || [];
    const replyCount = replies.length;

    /**
     * Get the highest score from all direct replies to this comment.
     * Ignores non-comment replies (kind !== 't1') and defaults to 0 if no valid replies found.
     */
    const topReplyScore = replies.reduce((max: number, reply: any) => {
      if (reply.kind !== 't1') return max;
      return Math.max(max, reply.data.score || 0);
    }, 0);

    return {
      replyCount,
      topReplyScore,
      id: comment.id,
      body: comment.body,
      score: comment.score,
      author: comment.author,
      isStickied: comment.stickied,
      awards: comment.total_awards_received,
      created: new Date(comment.created_utc * 1000),
    };
  }

  private getCommentScore(comment: RedditComment): number {
    let score = comment.score;

    // Award bonus
    score += comment.awards * 10;

    // Reply engagement bonus
    score += comment.replyCount * 5;

    // Bonus for having high-scoring replies
    score += comment.topReplyScore * 0.3;

    // Penalty for stickied comments
    if (comment.isStickied) score *= 0.5;

    return score;
  }

  private sortAndLimitComments(comments: RedditComment[], limit: number): RedditComment[] {
    return comments
      .sort((a, b) => this.getCommentScore(b) - this.getCommentScore(a))
      .slice(0, limit);
  }

  /**
   * Extract media from Reddit post data and return formatted media array
   */
  private extractMediaFromPost(
    postData: RedditPostData,
    max = 1
  ): Array<{
    type: 'image' | 'video' | 'audio' | 'text';
    url: string;
  }> {
    const mediaArray: Array<{
      type: 'image' | 'video' | 'audio' | 'text';
      url: string;
    }> = [];

    // Handle video media
    if (postData.is_video && postData.media?.reddit_video) {
      const videoUrl =
        postData.media.reddit_video.fallback_url ||
        postData.media.reddit_video.hls_url ||
        postData.media.reddit_video.dash_url;

      if (videoUrl) {
        mediaArray.push({
          type: 'video',
          url: videoUrl,
        });

        if (mediaArray.length >= max) return mediaArray;
      }
    }

    // Handle external video platforms (YouTube, Vimeo, etc.)
    if (postData.media?.oembed) {
      const oembed = postData.media.oembed;

      if (oembed.type === 'video' && oembed.html) {
        // Extract video URL from oembed HTML or use thumbnail
        const videoUrl = oembed.thumbnail_url;

        if (videoUrl) {
          mediaArray.push({
            type: 'video',
            url: videoUrl,
          });
        }

        if (mediaArray.length >= max) return mediaArray;
      }
    }

    // Handle images from URL
    if (postData.url && this.isImageUrl(postData.url)) {
      mediaArray.push({
        type: 'image',
        url: postData.url,
      });

      if (mediaArray.length >= max) return mediaArray;
    }

    // Handle gallery images
    if (postData.gallery_data?.items && postData.media_metadata) {
      for (const item of postData.gallery_data.items) {
        const mediaId = item.media_id;
        const metadata = postData.media_metadata[mediaId];

        if (metadata?.s?.u) {
          // Decode HTML entities in URL
          const imageUrl = metadata.s.u.replace(/&amp;/g, '&');
          mediaArray.push({
            type: 'image',
            url: imageUrl,
          });

          if (mediaArray.length >= max) return mediaArray;
        }
      }
    }

    // Handle preview images
    if (postData.preview?.images && postData.preview.images.length > 0) {
      const image = postData.preview.images[0];

      if (image.source?.url) {
        const imageUrl = image.source.url.replace(/&amp;/g, '&');
        // Only add if not already present and it's a valid image URL
        const alreadyExists = mediaArray.some((media) => media.url === imageUrl);

        if (!alreadyExists && this.isImageUrl(imageUrl)) {
          mediaArray.push({
            type: 'image',
            url: imageUrl,
          });

          if (mediaArray.length >= max) return mediaArray;
        }
      }
    }

    return mediaArray.slice(0, max);
  }

  /**
   * Check if a URL points to an image
   */
  private isImageUrl(url: string): boolean {
    try {
      const parsedUrl = new URL(url);
      const pathname = parsedUrl.pathname.toLowerCase();
      const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'];

      // Check if URL ends with image extension
      if (imageExtensions.some((ext) => pathname.endsWith(ext))) {
        return true;
      }

      // Check for Reddit image domains
      if (
        parsedUrl.hostname.includes('i.redd.it') ||
        parsedUrl.hostname.includes('i.imgur.com') ||
        parsedUrl.hostname.includes('preview.redd.it')
      ) {
        return true;
      }

      return false;
    } catch {
      return false;
    }
  }

  /**
   * Extract embedded links from Reddit post content
   */
  private extractEmbeddedLinks(text: string, url?: string): string[] {
    const links: string[] = [];

    // URL regex pattern
    const urlRegex = /https?:\/\/[^\s\]]+/g;
    const matches = text.match(urlRegex);

    if (matches) {
      links.push(...matches);
    }

    // Add the main post URL if it's different from reddit.com
    if (url && !url.includes('reddit.com') && !links.includes(url)) {
      links.push(url);
    }

    return [...new Set(links)]; // Remove duplicates
  }

  /**
   * Get author profile URL
   */
  private getAuthorProfileUrl(username: string): string {
    return `https://www.reddit.com/user/${username}`;
  }

  /**
   * Given a Reddit post URL, return the post data and top N comments
   * @param url Given Reddit post URL
   * @param numTopComments Number of top comments to return (default: 1)
   */
  async getPost(url: string, numTopComments = 1): Promise<RedditPost> {
    log.info('Fetching Reddit post', { url, numTopComments });

    return wrapRedis(
      redisKeys.redditService.getPost(url, numTopComments),
      async () => {
        const accessToken = await this.getAccessToken();

        return this.withRetry(async () => {
          // Clean the URL by removing search params and hash
          const cleanUrl = new URL(url);
          cleanUrl.search = '';
          cleanUrl.hash = '';

          const apiUrl = `https://oauth.reddit.com${cleanUrl.pathname}.json`;

          const response = await fetch(apiUrl, {
            headers: {
              'User-Agent': this.getUserAgent(),
              Authorization: `Bearer ${accessToken}`,
            },
          });

          if (!response.ok) {
            log.error('Reddit API request failed', {
              status: response.status,
              url: apiUrl,
              responseText: await response.text(),
            });

            throw new Error(`Reddit API error: ${response.status}`);
          }

          const [postData, commentData] = (await response.json()) as [
            RedditListing<RedditPostData>,
            RedditListing<RedditCommentData>
          ];

          const post = postData.data.children[0].data;
          const postUrl = `https://www.reddit.com${post.permalink}`;

          const comments = commentData.data.children
            .filter((child) => child.kind === 't1')
            .map((child) => this.processComment(child.data));

          const topComments = this.sortAndLimitComments(comments, numTopComments);

          const media = this.extractMediaFromPost(post);

          log.debug('Successfully fetched Reddit post', {
            title: post.title,
            author: post.author,
            commentCount: commentData.data.children.length,
          });

          return {
            media,
            url: postUrl,
            score: post.score,
            title: post.title,
            author: post.author,
            text: post.selftext,
            topComments: topComments,
            isVideo: post.is_video,
            thumbnail: post.thumbnail,
            subreddit: post.subreddit,
            numComments: post.num_comments,
            created: new Date(post.created_utc * 1000),
            postKarma: post.ups || post.score,
            subredditDetails: {
              description: post.subreddit_description || null,
              members: post.subreddit_subscribers || null,
            },
            authorDetails: {
              profileUrl: this.getAuthorProfileUrl(post.author),
              bioDescription: post.author_flair_text || null,
            },
            postFlair: post.link_flair_text || null,
            embeddedLinks: this.extractEmbeddedLinks(
              post.selftext,
              post.url_overridden_by_dest || post.url
            ),
            engagement: {
              upvotes: post.ups || post.score,
              comments: post.num_comments,
              postKarma: post.ups || post.score,
            },
          };
        }, 'Failed to fetch Reddit post');
      },
      { expireIn: 24 * 60 * 60 } // 24 hours
    );
  }

  /**
   * Fetch rules for a subreddit
   * @param subreddit Name of the subreddit without the 'r/' prefix
   * @returns Subreddit rules including both subreddit-specific rules and site-wide rules
   */
  async getSubredditRules(subreddit: string): Promise<SubredditRules> {
    log.info('Fetching subreddit rules', { subreddit });

    return wrapRedis(
      redisKeys.redditService.subredditRules(subreddit),
      async () => {
        const accessToken = await this.getAccessToken();

        return this.withRetry(async () => {
          const apiUrl = `https://oauth.reddit.com/r/${subreddit}/about/rules`;

          const response = await fetch(apiUrl, {
            headers: {
              'User-Agent': this.getUserAgent(),
              Authorization: `Bearer ${accessToken}`,
            },
          });

          if (!response.ok) {
            log.error('Reddit API request failed', {
              status: response.status,
              url: apiUrl,
              responseText: await response.text(),
              headers: Object.fromEntries(response.headers.entries()),
            });

            throw new Error(`Reddit API error: ${response.status}`);
          }

          const data = (await response.json()) as RedditSubredditRulesResponse;

          // Transform API response to our cleaner interface
          const mappedRules: SubredditRule[] = data.rules.map((rule) => ({
            kind: rule.kind,
            name: rule.short_name,
            description: rule.description,
            violationReason: rule.violation_reason,
            created: new Date(rule.created_utc * 1000),
            priority: rule.priority,
            descriptionHtml: rule.description_html,
          }));

          log.debug('Successfully fetched subreddit rules', {
            subreddit,
            ruleCount: mappedRules.length,
            siteRuleCount: data.site_rules.length,
          });

          return {
            rules: mappedRules,
            siteRules: data.site_rules,
          };
        }, `Failed to fetch rules for subreddit: ${subreddit}`);
      },
      { expireIn: 7 * 24 * 60 * 60 } // 7 days
    );
  }

  /**
   * Get user info
   * @param accessToken - User's Reddit access token
   * @returns User info
   */
  async getUserInfo(params: { accessToken: string }) {
    const response = await fetch('https://oauth.reddit.com/api/v1/me', {
      headers: {
        'User-Agent': this.getUserAgent(),
        Authorization: `Bearer ${params.accessToken}`,
      },
    });

    if (!response.ok) {
      log.error('Reddit User Info request failed', {
        status: response.status,
        url: 'https://oauth.reddit.com/api/v1/me',
      });

      throw new Error(`Reddit User Info request failed: ${response.status}`);
    }

    const data = (await response.json()) as {
      id: string;
      name: string;
      link_karma: number;
      total_karma: number;
      created: number;
      created_utc: number;
      comment_karma: number;
    };

    return {
      id: data.id,
      username: data.name,
      linkKarma: data.link_karma,
      totalKarma: data.total_karma,
      created: data.created_utc * 1000,
      commentKarma: data.comment_karma,
    };
  }

  /**
   * Refresh a user's access token
   * @param refreshToken - User's Reddit refresh token
   * @returns
   */
  async refreshUserAccessToken(params: { refreshToken: string }) {
    const refreshResponse = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: this.getOutboundHeaders(),
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: params.refreshToken,
      }).toString(),
    });

    if (!refreshResponse.ok) {
      return {
        type: 'error',
        error: refreshResponse.statusText,
      } as const;
    }

    const data = (await refreshResponse.json()) as {
      access_token: string;
      expires_in: number;
    };

    const expiresAt = Date.now() + data.expires_in * 1000;

    return {
      type: 'success',
      data: {
        accessToken: data.access_token,
        expiresAt,
      },
    } as const;
  }

  /**
   * Post a comment to a Reddit post
   * Doesn't actually post directly to Reddit, but enqueues the `send-reddit-comment` job
   * (`sendRedditComment`), which refreshes the user's token if needed and posts it.
   * @param scheduleTime - Unix timestamp in seconds to schedule the job to run
   * If not provided, the job runs immediately
   * @param parentId - Reddit post ID to reply to
   * @param content - Content of the comment to post
   * @returns
   */
  async postComment(params: {
    parentId: string;
    content: string;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    platformUserId: string;
    scheduleTime?: number; // unix timestamp in seconds
    testRun?: boolean;
  }) {
    const result = await enqueueJob({
      job: 'send-reddit-comment',
      scheduleTime: params.scheduleTime,
      body: {
        parentId: params.parentId,
        content: params.content,
        testRun: params.testRun,
        projectId: params.projectId,
        workspaceId: params.workspaceId,
        platformUserId: params.platformUserId,
      },
    });

    switch (result.type) {
      case 'success':
        return { type: 'success', data: { content: params.content } } as const;

      case 'error':
        return { type: 'error', error: result.error } as const;

      default:
        return assertNever(result);
    }
  }

  /**
   * Submits a comment to Reddit right away, as the user owning `accessToken`.
   * Use `postComment` to queue one instead.
   */
  async submitComment(params: { accessToken: string; parentId: string; content: string }) {
    const response = await fetch('https://oauth.reddit.com/api/comment', {
      method: 'POST',
      headers: {
        ...this.getOutboundHeaders(),
        Authorization: `Bearer ${params.accessToken}`,
      },
      body: new URLSearchParams({
        api_type: 'json',
        text: params.content,
        thing_id: params.parentId,
      }).toString(),
    });

    if (!response.ok) {
      return {
        type: 'error',
        status: response.status,
        statusText: response.statusText,
      } as const;
    }

    const data: unknown = await response.json();

    return { type: 'success', data } as const;
  }

  /**
   * Get the latest posts from a subreddit
   * @param subreddit Name of the subreddit without the 'r/' prefix
   * @param limit Number of posts to fetch (default: 10)
   * @param sort Type of posts to fetch (default: 'new')
   * @param timeFilter Time range to filter posts by (default: 'all')
   * @returns Array of Reddit posts
   */
  async getLatestSubredditPosts(
    subreddit: string,
    limit = 10,
    sort: RedditPostsSort = 'new',
    timeFilter: RedditTimeFilter = 'all'
  ): Promise<RedditPost[]> {
    log.info('Fetching latest subreddit posts', { subreddit, limit, sort, timeFilter });

    const redisKey = redisKeys.redditService.latestSubredditPosts(
      subreddit,
      limit,
      sort,
      timeFilter
    );

    return wrapRedis(
      redisKey,
      async () => {
        const accessToken = await this.getAccessToken();

        return this.withRetry(async () => {
          const params = new URLSearchParams({
            limit: limit.toString(),
            raw_json: '1',
          });

          if (timeFilter !== 'all') {
            params.append('t', timeFilter);
          }

          const apiUrl = `https://oauth.reddit.com/r/${subreddit}/${sort}.json?${params}`;

          const response = await fetch(apiUrl, {
            headers: {
              'User-Agent': this.getUserAgent(),
              Authorization: `Bearer ${accessToken}`,
            },
          });

          if (!response.ok) {
            log.error('Reddit API request failed', {
              status: response.status,
              url: apiUrl,
              responseText: await response.text(),
              headers: Object.fromEntries(response.headers.entries()),
            });

            throw new Error(`Reddit API error: ${response.status}`);
          }

          const data = (await response.json()) as RedditListing<RedditPostData>;
          const posts = data.data.children;

          if (!posts.length) return [];

          log.debug(`Fetched latest posts from r/${subreddit}`, { numberOfPosts: posts.length });

          return posts.map((post: RedditThing<RedditPostData>) => {
            const postData = post.data;

            return {
              url: `https://www.reddit.com${postData.permalink}`,
              title: postData.title,
              score: postData.score,
              author: postData.author,
              text: postData.selftext,
              isVideo: postData.is_video,
              thumbnail: postData.thumbnail,
              subreddit: postData.subreddit,
              numComments: postData.num_comments,
              media: this.extractMediaFromPost(postData),
              topComments: [], // Empty array since we're not fetching comments
              created: new Date(postData.created_utc * 1000),
              postKarma: postData.ups || postData.score,
              subredditDetails: {
                description: postData.subreddit_description || null,
                members: postData.subreddit_subscribers || null,
              },
              authorDetails: {
                profileUrl: this.getAuthorProfileUrl(postData.author),
                bioDescription: postData.author_flair_text || null,
              },
              postFlair: postData.link_flair_text || null,
              embeddedLinks: this.extractEmbeddedLinks(
                postData.selftext,
                postData.url_overridden_by_dest || postData.url
              ),
              engagement: {
                upvotes: postData.ups || postData.score,
                comments: postData.num_comments,
                postKarma: postData.ups || postData.score,
              },
            };
          });
        }, `Failed to fetch latest posts for subreddit: ${subreddit}`);
      },
      { expireIn: 15 * 60 } // 15 minutes
    );
  }

  /**
   * Fetch multiple Reddit posts by their URLs using the /api/info endpoint
   * @param urls Array of Reddit post URLs to fetch
   * @param numTopComments Number of top comments to return for each post (default: 0)
   * @returns Array of Reddit posts
   */
  async getPosts(urls: string[], numTopComments = 0): Promise<RedditPost[]> {
    log.info('Fetching multiple Reddit posts', { urlCount: urls.length, numTopComments });

    // Validate URLs and filter out invalid ones
    const validUrls = urls.filter((url) => {
      const isValid = isValidRedditPostUrl(url);
      if (!isValid) {
        log.warn('Invalid Reddit URL filtered out', { url });
      }
      return isValid;
    });

    if (validUrls.length === 0) {
      log.warn('No valid Reddit URLs provided');
      return [];
    }

    // Limit to 100 URLs maximum
    const limitedUrls = validUrls.slice(0, 100);

    if (limitedUrls.length < validUrls.length) {
      log.warn(
        `URL count limited to 100, filtered out ${validUrls.length - limitedUrls.length} URLs`
      );
    }

    return wrapRedis(
      redisKeys.redditService.getPosts(limitedUrls, numTopComments),
      async () => {
        const accessToken = await this.getAccessToken();

        return this.withRetry(async () => {
          // Convert URLs to fullnames format expected by Reddit API
          const fullnames = limitedUrls.map((url) => {
            // Extract post ID from URL
            const urlObj = new URL(url);
            const pathSegments = urlObj.pathname.split('/').filter(Boolean);

            let postId: string;
            if (pathSegments[0] === 'comments') {
              // Format: /comments/post_id/...
              postId = pathSegments[1];
            } else if (pathSegments[0] === 'r' && pathSegments[2] === 'comments') {
              // Format: /r/subreddit/comments/post_id/...
              postId = pathSegments[3];
            } else {
              throw new Error(`Invalid Reddit URL format: ${url}`);
            }

            return `t3_${postId}`;
          });

          const params = new URLSearchParams({
            id: fullnames.join(','),
            raw_json: '1',
          });

          const apiUrl = `https://oauth.reddit.com/api/info?${params}`;

          const timeStart = performance.now();

          const response = await fetch(apiUrl, {
            headers: {
              'User-Agent': this.getUserAgent(),
              Authorization: `Bearer ${accessToken}`,
            },
          });

          const timeEnd = performance.now();

          if (!response.ok) {
            log.error('Reddit API request failed', {
              status: response.status,
              url: apiUrl,
              responseText: await response.text(),
            });

            throw new Error(`Reddit API error: ${response.status}`);
          }

          const data = (await response.json()) as RedditListing<RedditPostData>;
          const posts = data.data.children;

          if (!posts.length) {
            log.warn('No posts returned from Reddit API');
            return [];
          }

          log.debug('Successfully fetched Reddit posts from API', {
            requestedCount: limitedUrls.length,
            returnedCount: posts.length,
            timeTaken: timeEnd - timeStart,
          });

          // If we need comments, fetch them for each post
          if (numTopComments > 0) {
            const postWithCommentsFetchers = posts.map((post: RedditThing<RedditPostData>) => {
              return async () => {
                try {
                  const postUrl = `https://www.reddit.com${post.data.permalink}`;
                  return await this.getPost(postUrl, numTopComments);
                } catch (error) {
                  log.warn(`Failed to fetch comments for post: ${post.data.permalink}`, { error });

                  // Return post without comments as fallback
                  const postData = post.data;
                  return {
                    url: `https://www.reddit.com${postData.permalink}`,
                    title: postData.title,
                    score: postData.score,
                    author: postData.author,
                    text: postData.selftext,
                    isVideo: postData.is_video,
                    thumbnail: postData.thumbnail,
                    subreddit: postData.subreddit,
                    numComments: postData.num_comments,
                    media: this.extractMediaFromPost(postData),
                    topComments: [],
                    created: new Date(postData.created_utc * 1000),
                    // Enhanced fields for RedditMentionDetails
                    postKarma: postData.ups || postData.score,
                    subredditDetails: {
                      description: postData.subreddit_description || null,
                      members: postData.subreddit_subscribers || null,
                    },
                    authorDetails: {
                      profileUrl: this.getAuthorProfileUrl(postData.author),
                      bioDescription: postData.author_flair_text || null,
                    },
                    postFlair: postData.link_flair_text || null,
                    embeddedLinks: this.extractEmbeddedLinks(
                      postData.selftext,
                      postData.url_overridden_by_dest || postData.url
                    ),
                    engagement: {
                      upvotes: postData.ups || postData.score,
                      comments: postData.num_comments,
                      postKarma: postData.ups || postData.score,
                    },
                  };
                }
              };
            });

            // Use p-all to fetch posts with comments with concurrency control
            return await pAll(postWithCommentsFetchers, { concurrency: 3 });
          } else {
            // Return posts without comments
            return posts.map((post: RedditThing<RedditPostData>) => {
              const postData = post.data;
              return {
                url: `https://www.reddit.com${postData.permalink}`,
                title: postData.title,
                score: postData.score,
                author: postData.author,
                text: postData.selftext,
                isVideo: postData.is_video,
                thumbnail: postData.thumbnail,
                subreddit: postData.subreddit,
                numComments: postData.num_comments,
                media: this.extractMediaFromPost(postData),
                topComments: [],
                created: new Date(postData.created_utc * 1000),
                // Enhanced fields for RedditMentionDetails
                postKarma: postData.ups || postData.score,
                subredditDetails: {
                  description: postData.subreddit_description || null,
                  members: postData.subreddit_subscribers || null,
                },
                authorDetails: {
                  profileUrl: this.getAuthorProfileUrl(postData.author),
                  bioDescription: postData.author_flair_text || null,
                },
                postFlair: postData.link_flair_text || null,
                embeddedLinks: this.extractEmbeddedLinks(
                  postData.selftext,
                  postData.url_overridden_by_dest || postData.url
                ),
                engagement: {
                  upvotes: postData.ups || postData.score,
                  comments: postData.num_comments,
                  postKarma: postData.ups || postData.score,
                },
              };
            });
          }
        }, 'Failed to fetch Reddit posts');
      },
      { expireIn: 24 * 60 * 60 } // 24 hours
    );
  }
}
