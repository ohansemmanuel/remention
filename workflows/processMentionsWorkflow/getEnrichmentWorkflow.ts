import { assertNever } from '@app/utils/assertNever';
import { OptionalFeature } from '@app/constants/features';

import { enrichRedditPostsWorkflow } from '../enrichRedditPostsWorkflow';
import { SupportedEnrichmentPlatform } from '../types/workflow.types';
import { enrichMentionsBrightDataWorkflow } from '../enrichMentionsBrightDataWorkflow';

export const getEnrichmentWorkflow = (platform: SupportedEnrichmentPlatform) => {
  switch (platform) {
    case 'reddit':
      return enrichRedditPostsWorkflow;

    case 'x':
    case 'bsky':
    case 'linkedin':
    case 'facebook':
    case 'instagram':
    case 'tiktok':
    case 'threads':
    case 'youtube':
      return enrichMentionsBrightDataWorkflow;

    default:
      return assertNever(platform);
  }
};

/**
 * The optional feature that powers a platform's enrichment workflow.
 * When it is not configured, mentions are stored without platform enrichment.
 */
export const getEnrichmentFeature = (
  platform: SupportedEnrichmentPlatform
): Extract<OptionalFeature, 'redditApi' | 'mentionEnrichment'> =>
  platform === 'reddit' ? 'redditApi' : 'mentionEnrichment';
