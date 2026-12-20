import { z } from 'zod';
import { Logger } from 'tslog';
import { WorkflowContext } from '@upstash/workflow';
import { createWorkflow } from '@upstash/workflow/nextjs';

import { normaliseUniqueURL } from '@app/utils/normaliseUniqueURL';
import { RedditService, RedditPost } from '@app/domains/Social/Social.service/Reddit';
import { RedditMention, MentionWithRelevance } from '@app/domains/Mention/Mention.types/Mention';

import { calculateEnrichmentStats } from '../utils/calculateEnrichmentStats';
import { createEnrichmentErrorResults } from '../utils/createEnrichmentErrorResults';
import { EnrichmentResult, EnrichmentWorkflowResponse } from '../types/workflow.types';
import { handlePotentialLargeDataResponse } from '../utils/handlePotentialLargeDataResponse';
import { retrievePotentialLargeDataResponse } from '../utils/retrievePotentialLargeDataResponse';

export const maxDuration = 300; // 5 minutes

const redditService = new RedditService();

const logger = new Logger({ name: 'enrich-reddit-posts' });

const MAX_URLS_PER_REQUEST = 100;

const requestPayloadSchema = z.object({
  mentions: z.union([
    z.object({
      type: z.literal('data'),
      data: z.array(
        z.object({
          id: z.string(),
          url: z.string(),
          text: z.string(),
          title: z.string(),
          author: z.string(),
          keyword: z.string(),
          timestamp: z.number().nullable(),
          platform: z.literal('reddit'),
          relevance: z.object({
            reason: z.string(),
            rating: z.enum(['high', 'medium', 'low']),
            ratingScore: z.number(),
          }),
          isRead: z.boolean().optional(),
        })
      ),
    }),
    z.object({
      type: z.literal('url'),
      url: z.string(),
    }),
  ]),
});

type RedditEnrichmentResult = EnrichmentResult<RedditMention>;

/**
 * Convert RedditPost to RedditMentionDetails
 */
const mapRedditPostToMentionDetails = (
  mention: MentionWithRelevance,
  redditPost: RedditPost
): RedditMention => {
  /**
   * `created` can arrive as different types depending on the code path:
   *   - Date object  → direct API fetch (no cache hit)
   *   - ISO string   → after JSON round-trip (wrapRedis cache or workflow serialisation)
   *   - number       → epoch seconds if raw Reddit API data leaks through
   *
   * We normalise to a Date here so downstream code can call getTime() safely.
   */
  const created =
    redditPost.created instanceof Date
      ? redditPost.created
      : typeof redditPost.created === 'number'
      ? new Date(redditPost.created < 1e12 ? redditPost.created * 1000 : redditPost.created)
      : new Date(redditPost.created);

  return {
    ...mention,
    timestamp: created.getTime(),
    platform: 'reddit' as const,
    engagement: redditPost.engagement
      ? {
          likes: null,
          upvotes: redditPost.engagement.upvotes,
          comments: redditPost.engagement.comments,
          postKarma: redditPost.engagement.postKarma,
        }
      : {
          likes: null,
          upvotes: redditPost.score,
          comments: redditPost.numComments,
          postKarma: redditPost.score,
        },
    metadata: {
      subreddit: redditPost.subreddit,
      timestamp: created.toISOString(),
      tag: redditPost.postFlair || '',
      communityDescription: redditPost.subredditDetails?.description || '',
      communityMembers: redditPost.subredditDetails?.members || 0,
      embeddedLinks: redditPost.embeddedLinks || [],
      title: redditPost.title,
      content: redditPost.text,
    },
    authorDetails: {
      profileUrl:
        redditPost.authorDetails?.profileUrl || `https://www.reddit.com/user/${redditPost.author}`,
      username: redditPost.author,
      bioDescription: redditPost.authorDetails?.bioDescription || '',
    },
    media: {
      images: redditPost.media.filter((m) => m.type === 'image').map((m) => m.url),
      videos: redditPost.media.filter((m) => m.type === 'video').map((m) => m.url),
    },
  };
};

const enrichRedditPostsWorkflowHandler = async (context: WorkflowContext) => {
  /**
   * Step 1: Validate payload and resolve mentions
   */
  const validatedPayload = await context.run('Validate payload and resolve mentions', async () => {
    logger.debug('Starting enrichRedditPostsWorkflow', {
      payload: context.requestPayload,
      workflowRunId: context.workflowRunId,
    });

    const validationResult = requestPayloadSchema.safeParse(context.requestPayload);

    if (!validationResult.success) {
      logger.error('Invalid payload for enrichRedditPostsWorkflow', {
        errors: validationResult.error.issues,
      });

      return null;
    }

    return validationResult.data;
  });

  if (!validatedPayload) {
    console.error('Invalid payload for enrichRedditPostsWorkflow');

    await context.cancel();

    return {
      success: false,
      results: {
        type: 'data' as const,
        data: [],
      },
      stats: {
        total: 0,
        failed: 0,
        successful: 0,
        successRate: '0.0%',
      },
      meta: {
        platform: 'reddit',
        processingTime: 0,
      },
    };
  }

  /**
   * Step 2: Process all Reddit posts at once and prepare final response
   */
  const processingStartTime = performance.now();

  const finalResponse = await context.run(
    'Enrich Reddit posts and prepare response',
    async (): Promise<EnrichmentWorkflowResponse<RedditMention>> => {
      const mentions = await retrievePotentialLargeDataResponse(
        validatedPayload.mentions,
        'Validated mentions'
      );

      if (mentions.length === 0) {
        logger.info('No mentions to enrich');

        const emptyResults: RedditEnrichmentResult[] = [];

        return {
          success: true,
          results: {
            type: 'data',
            data: emptyResults,
          },
          stats: {
            total: 0,
            failed: 0,
            successful: 0,
            successRate: '0.0%',
          },
          meta: {
            platform: 'reddit',
            processingTime: Date.now(),
          },
        };
      }

      logger.info('Processing Reddit posts', {
        totalMentions: mentions.length,
      });

      try {
        const urls = mentions
          .map((mention: MentionWithRelevance) => mention.url)
          .slice(0, MAX_URLS_PER_REQUEST);

        if (urls.length < mentions.length) {
          logger.warn('URL count limited to 100, filtered out mentions', {
            totalMentions: mentions.length,
            processedMentions: urls.length,
          });
        }

        const redditPosts = await redditService.getPosts(urls);

        // Map Reddit posts back to enriched mentions
        const results: RedditEnrichmentResult[] = mentions.map((mention) => {
          const redditPost = redditPosts.find(
            (post) => normaliseUniqueURL(post.url) === normaliseUniqueURL(mention.url)
          );

          logger.debug('Enriched Reddit post found for mention', {
            mentionUrl: mention.url,
            redditPostUrl: redditPost?.url,
          });

          if (!redditPost) {
            return {
              success: false,
              originalMention: mention,
              error: 'Reddit post not found',
            };
          }

          const enrichedMention = mapRedditPostToMentionDetails(mention, redditPost);

          return {
            success: true,
            enrichedMention,
            originalMention: mention,
          };
        });

        const successCount = results.filter((r) => r.success).length;

        logger.info('Completed Reddit posts enrichment', {
          totalMentions: mentions.length,
          successfulEnrichments: successCount,
          failedEnrichments: mentions.length - successCount,
          successRate: `${((successCount / mentions.length) * 100).toFixed(1)}%`,
        });

        const stats = calculateEnrichmentStats(results);

        const resultsResponse = await handlePotentialLargeDataResponse(
          results,
          'Final Reddit enrichment results'
        );

        return {
          stats,
          success: true,
          results: resultsResponse,
          meta: {
            platform: 'reddit',
            processingTime: Math.round(performance.now() - processingStartTime),
          },
        };
      } catch (error) {
        console.log(error);
        console.error('Error enriching Reddit posts');

        // Add failed results for all mentions
        const failedResults = createEnrichmentErrorResults<RedditMention>(
          mentions,
          error instanceof Error ? error.message : 'Unknown processing error'
        );

        const stats = calculateEnrichmentStats(failedResults);

        const resultsResponse = await handlePotentialLargeDataResponse(
          failedResults,
          'Final Reddit enrichment results'
        );

        return {
          stats,
          success: true,
          results: resultsResponse,
          meta: {
            platform: 'reddit',
            processingTime: Math.round(performance.now() - processingStartTime),
          },
        };
      }
    }
  );

  return finalResponse;
};

export const enrichRedditPostsWorkflow = createWorkflow(enrichRedditPostsWorkflowHandler);
