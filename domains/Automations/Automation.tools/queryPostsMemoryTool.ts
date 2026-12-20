import { z } from 'zod';
import { tool } from 'ai';

import { SupportedDirectPostingSocialIntegration } from '@app/domains/Social/Social.types/SocialProvider';

import { MemoryService, MemoryQueryParams } from '../Automation.service/MemoryService';

const DEFAULT_TIMEFRAME_DAYS = 7;

const inputSchema = z.object({
  /**
   * No `.default()`: the AI SDK (zod v4, output mode) would mark the field as
   * required. The default is applied in `execute` instead.
   */
  timeframeDays: z
    .number()
    .int()
    .min(1)
    .max(30)
    .optional()
    .describe('Number of days to look back (1-30, default: 7)'),
  onlyPromotional: z.boolean().optional().describe('Only return promotional posts'),
  onlyOrganic: z.boolean().optional().describe('Only return organic (non-promotional) posts'),
});

const outputSchema = z.object({
  totalPosts: z.number().describe('Total number of posts found'),
  promotionalPosts: z.number().describe('Number of promotional posts'),
  organicPosts: z.number().describe('Number of organic posts'),
  promotionalRatio: z.number().describe('Percentage of promotional posts (0-100)'),
  recentPosts: z
    .array(
      z.object({
        content: z.string(),
        isPromotional: z.boolean(),
        subreddit: z.string().optional(),
        hoursAgo: z.number(),
        url: z.string(),
      })
    )
    .max(10)
    .describe(
      'Returns up to 10 most recent posts within the specified timeframe. If onlyPromotional=true, returns only promotional posts. If onlyOrganic=true, returns only non-promotional posts.'
    ),
});

type Params = {
  platformUserId: string;
  isTestRun: boolean;
  subreddit?: string;
  platform: SupportedDirectPostingSocialIntegration;
};

/**
 * AI SDK tool that queries a user's posting history (promotional vs organic
 * posts) on Reddit or X.
 */
export const getQueryPostsMemoryTool = ({
  isTestRun,
  platformUserId,
  platform,
  subreddit,
}: Params) =>
  tool({
    description: `Query a user's posting history across supported social platforms (Reddit, Twitter/X).

      Use this tool whenever you need to:
      - Determine the ratio of promotional to organic content in a user's recent posts (e.g., to enforce community rules such as "no more than 10% promotional content")

      - Review a user's recent posting patterns before making or recommending a promotional post

      - Analyze posting activity within a specific subreddit (Reddit only)

      - Respond to user requests or behaviors related to their posting history

      This tool works with Reddit and Twitter/X, with platform-specific filtering capabilities.

      Key features:
      - Calculates the exact percentage of promotional posts for informed decision making

      - Returns up to 10 recent post samples for context and compliance checks

      - Supports filtering by promotional/organic content

      - Supports subreddit filtering for Reddit posts (when subreddit context is available)`,
    inputSchema,
    outputSchema,
    execute: async (input) => {
      const { timeframeDays = DEFAULT_TIMEFRAME_DAYS, onlyPromotional, onlyOrganic } = input;

      const queryParams: MemoryQueryParams = {
        platform,
        onlyOrganic,
        platformUserId,
        onlyPromotional,
        subreddit: subreddit?.toLowerCase(),
        timeframe: { days: timeframeDays },
      };

      try {
        const { posts, totalCount, promotionalCount, organicCount } =
          await MemoryService.queryPosts({
            ...queryParams,
            isTestRun,
          });

        const promotionalRatio = totalCount > 0 ? (promotionalCount / totalCount) * 100 : 0;

        const recentPosts = posts.slice(0, 10).map((post) => ({
          content: post.content.slice(0, 200) + (post.content.length > 200 ? '...' : ''),
          isPromotional: post.isPromotional,
          subreddit: post.subreddit,
          hoursAgo: Math.floor((Date.now() - post.timestamp) / (1000 * 60 * 60)),
          url: post.url,
        }));

        return {
          recentPosts,
          totalPosts: totalCount,
          organicPosts: organicCount,
          promotionalPosts: promotionalCount,
          promotionalRatio: Number(promotionalRatio.toFixed(1)),
        };
      } catch (error) {
        console.error('Error querying Reddit memory:', error);
        throw new Error(
          `Failed to query Reddit memory: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`
        );
      }
    },
  });
