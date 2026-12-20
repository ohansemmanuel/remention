import retry from 'async-retry';
import { AtpAgent } from '@atproto/api';
import { endOfDay, subDays, subHours } from 'date-fns';

import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { isFeatureEnabled } from '@app/utils/features';
import { getMentionPlatformFeature } from '@app/constants/features';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import {
  PLATFORM_DOMAINS,
  TAVILY_SEARCH_DOMAINS,
  TavilyOnlyPlatform,
} from '../Mention.service/constant';
import { Mention, MentionPlatform } from '../Mention.types/Mention';
import { filterMentionsByDomain } from '../Mention.utils/filterMentionsByDomain';
import {
  TavilyTimeRange,
  getTavilyTimeRange,
  getMentionFetchLimit,
  getMentionLookbackHours,
  getMentionTextMaxCharacters,
} from '../Mention.utils/mentionFetchSettings';

import { BlueskyFetcher } from './BlueskyFetcher';

type ExaSearchResult = {
  id: string;
  url: string;
  text: string | null;
  title: string | null;
  score?: number;
  author?: string;
  image?: string;
  publishedDate?: string;
};

type TavilySearchResult = {
  url: string;
  title: string;
  content: string;
  score: number;
  published_date?: string;
};

type FetchFromExaParams = {
  keyword: Keyword;
  platform: MentionPlatform;
  withContent?: boolean;
  startPublishedDate?: string;
  endPublishedDate?: string;
  fetchLimit?: number;
};

type FetchFromTavilyParams = {
  keyword: Keyword;
  /**
   * Deliberately narrower than MentionPlatform: only platforms Exa cannot
   * index belong on Tavily. Widening this should be a conscious decision.
   */
  platform: TavilyOnlyPlatform;
  timeRange: TavilyTimeRange;
  fetchLimit?: number;
};

let lastBlueskyAgentLoginTime = 0;
let blueskyAgent: AtpAgent | null = null;
const TOKEN_REFRESH_INTERVAL = 50 * 60 * 1000; // 50 minutes in milliseconds

async function getBlueskyAgent() {
  const now = Date.now();
  const needsLogin =
    !blueskyAgent ||
    !lastBlueskyAgentLoginTime ||
    now - lastBlueskyAgentLoginTime > TOKEN_REFRESH_INTERVAL;

  if (!blueskyAgent) {
    blueskyAgent = new AtpAgent({
      service: 'https://bsky.social',
    });
  }

  if (needsLogin) {
    try {
      await BlueskyFetcher.loginAgent(blueskyAgent);
      lastBlueskyAgentLoginTime = now;
    } catch (error) {
      // Reset the agent if login fails
      blueskyAgent = null;
      throw error;
    }
  }

  return blueskyAgent;
}

export class MentionFetcher {
  private static getExaOptimisedValue(value: string, platform: MentionPlatform) {
    if (platform === 'linkedin') {
      return `Here's a post about ${value}:`;
    }

    return value;
  }

  private static getSearchQuery(keyword: Keyword, platform: MentionPlatform) {
    return keyword.query || this.getExaOptimisedValue(keyword.value, platform);
  }

  private static isDevMode() {
    return !!process.env.FIRESTORE_EMULATOR_HOST;
  }

  private static async fetchFromExa({
    keyword,
    platform,
    withContent = true,
    endPublishedDate,
    startPublishedDate,
    fetchLimit,
  }: FetchFromExaParams): Promise<Mention[]> {
    // Force withContent to false for Facebook and Threads
    const shouldFetchContent =
      platform === 'facebook' || platform === 'threads' ? false : withContent;

    const EXA_API_KEY = process.env.EXA_AI_API_KEY;
    const EXA_API_URL = 'https://api.exa.ai/search';

    if (!EXA_API_KEY) {
      throw new Error('Exa API key not configured');
    }

    const normalisedLimit = fetchLimit ?? getMentionFetchLimit();
    const textMaxCharacters = getMentionTextMaxCharacters();

    const body = {
      type: 'auto',
      endPublishedDate,
      startPublishedDate,
      numResults: normalisedLimit,
      includeDomains: PLATFORM_DOMAINS[platform],
      ...(shouldFetchContent
        ? {
            contents: {
              text: textMaxCharacters ? { maxCharacters: textMaxCharacters } : true,
            },
          }
        : {}),
      query: this.getSearchQuery(keyword, platform),
    };

    console.log('Fetching from Exa', { ...body });

    const response = await fetch(EXA_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${EXA_API_KEY}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`Exa API error: ${response.status} ${await response.text()}`);
    }

    const data = await response.json();
    const rawResults = data.results as ExaSearchResult[];

    return rawResults.map((result) => ({
      platform,
      isRead: false,
      id: result.id,
      url: result.url,
      keyword: keyword.value,
      title: result.title || '',
      author: result.author || 'Unknown',
      text: result.text || result.title || '',
      timestamp: result.publishedDate
        ? new Date(result.publishedDate).getTime()
        : new Date().getTime(), // we need timestamp for proper sorting / filtering on the FE. When enriched, this will be overridden if available.
    }));
  }

  private static async fetchFromTavily({
    keyword,
    platform,
    timeRange = 'month',
    fetchLimit,
  }: FetchFromTavilyParams): Promise<Mention[]> {
    const { TAVILY_API_KEY } = process.env;
    const TAVILY_API_URL = 'https://api.tavily.com/search';

    if (!TAVILY_API_KEY) {
      throw new Error('Tavily API key not configured');
    }

    const normalisedLimit = fetchLimit ?? getMentionFetchLimit();

    const body = {
      search_depth: 'basic',
      time_range: timeRange,
      api_key: TAVILY_API_KEY,
      max_results: normalisedLimit,
      query: keyword.query || keyword.value,
      include_domains: TAVILY_SEARCH_DOMAINS[platform],
    };

    console.log('Fetching from Tavily', { ...body });

    const response = await fetch(TAVILY_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`Tavily API error: ${response.status} ${await response.text()}`);
    }

    const data = await response.json();
    const rawResults = data.results as TavilySearchResult[];

    return rawResults.map((result) => ({
      platform,
      id: result.url,
      isRead: false,
      url: result.url,
      author: 'Unknown',
      keyword: keyword.value,
      title: result.title || '',
      text: result.content || result.title || '',
      timestamp: result.published_date
        ? new Date(result.published_date).getTime()
        : new Date().getTime(), // we need a timestamp for proper sorting/filtering on the FE. When enriched, this will be overridden if available.
    }));
  }

  /**
   * Initial runs search the last 30 days. Follow-up runs search back over the
   * platform's whole run interval plus a small overlap, so no gap opens between
   * runs; overlapping results are de-duplicated by URL when stored.
   */
  private static getExaFetchDateRange(platform: MentionPlatform, isInitialRun: boolean) {
    const now = new Date();

    return {
      endPublishedDate: endOfDay(now).toISOString(),
      startPublishedDate: isInitialRun
        ? subDays(now, 30).toISOString()
        : subHours(now, getMentionLookbackHours(platform)).toISOString(),
    };
  }

  public static async fetch({
    keyword,
    platform,
    isInitialRun,
    bskyAgent,
    fetchLimit,
  }: {
    keyword: Keyword;
    platform: MentionPlatform;
    isInitialRun: boolean;
    bskyAgent?: AtpAgent | null;
    fetchLimit?: number; // Optional limit on number of mentions to fetch
  }): Promise<Mention[]> {
    const platformFeature = getMentionPlatformFeature(platform);

    /**
     * Platforms backed by an optional service (e.g. Tavily for X and Reddit)
     * return no mentions when it is not configured, so the workflow carries
     * on and keeps its schedule instead of failing.
     */
    if (platformFeature && !isFeatureEnabled(platformFeature)) {
      console.info('Skipping mention fetch: platform search is not configured', {
        platform,
        platformFeature,
        keyword: keyword.value,
      });

      return [];
    }

    /**
     * Caching is useful here incase there's failed retried runs.
     * e.g., because the AI agent enrichment fails.
     * We don't want to keep calling the upstream APIs unnecessarily.
     */
    return wrapRedis(
      redisKeys.mentions.byKeywordPlatform(keyword.id, platform),
      async () =>
        retry(
          async () => {
            let results: Mention[];

            /**
             * Exa serves every platform except X and Reddit, neither of which
             * it indexes at all. Bluesky prefers its own free first-party API
             * and only falls back to Exa when that fails.
             */
            const fetchFromExaForPlatform = async () => {
              const { startPublishedDate, endPublishedDate } = this.getExaFetchDateRange(
                platform,
                isInitialRun
              );

              console.log('Fetching mentions from Exa', {
                platform,
                endPublishedDate,
                startPublishedDate,
                keyword: keyword.value,
                isInitialRun,
              });

              return this.fetchFromExa({
                keyword,
                platform,
                startPublishedDate,
                endPublishedDate,
                fetchLimit,
              });
            };

            switch (platform) {
              case 'bsky':
                if (!isFeatureEnabled('blueskySearch')) {
                  results = await fetchFromExaForPlatform();
                  break;
                }

                try {
                  /**
                   * BlueskyFetcher includes its own retry logic.
                   * Pass the agent if available.
                   */
                  results = await BlueskyFetcher.fetch({
                    keyword,
                    isInitialRun,
                    fetchLimit,
                    globalAgent: bskyAgent ?? (await getBlueskyAgent()),
                  });
                } catch (error) {
                  console.warn('BlueskyFetcher failed, falling back to Exa');
                  console.error(error);

                  results = await fetchFromExaForPlatform();
                }
                break;

              /**
               * Exa's index contains no x.com or reddit.com content, so these
               * two stay on Tavily.
               * TODO: move both onto their first-party APIs to drop Tavily
               * from mention fetching entirely.
               */
              case 'x':
              case 'reddit': {
                console.log('Fetching mentions from Tavily', {
                  platform,
                  keyword: keyword.value,
                  isInitialRun,
                });

                results = await this.fetchFromTavily({
                  keyword,
                  platform,
                  timeRange: getTavilyTimeRange(platform, isInitialRun),
                  fetchLimit,
                });

                break;
              }

              default: {
                results = await fetchFromExaForPlatform();

                console.log(
                  `Fetched ${results.length} Exa results in ${
                    isInitialRun ? 'an initial run' : 'a subsequent run'
                  } from platform ${platform}`
                );

                break;
              }
            }

            const validMentions = filterMentionsByDomain(results, platform, 'MentionFetcher');

            console.log('Mention fetching and filtering completed', {
              platform,
              keyword: keyword.value,
              originalCount: results.length,
              filteredCount: validMentions.length,
            });

            return validMentions;
          },
          {
            retries: 3,
            factor: 2,
            minTimeout: 1000,
            maxTimeout: 10000,
            onRetry: (error: Error, attempt: number) => {
              console.warn(
                `Fetching mentions for keyword ${keyword.value} on platform ${platform} failed, retrying...`,
                {
                  attemptNumber: attempt,
                  retriesLeft: 3 - attempt,
                  error: error instanceof Error ? error.message : String(error),
                }
              );
            },
          }
        ),
      {
        expireIn: 30 * 60, // 30 minutes in seconds - must be less than the default 1hr fetch interval
        skipCacheIfEmpty: true, // Skip caching if the results array is empty
      }
    );
  }
}
