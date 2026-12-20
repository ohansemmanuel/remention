import {
  Mention,
  MentionWithRelevance,
  MentionWithDataEnrichment,
} from '@app/domains/Mention/Mention.types/Mention';
import { EnrichmentResult } from '../types/workflow.types';

/**
 * Helper to create enrichment error results
 */
export const createEnrichmentErrorResults = <
  T extends MentionWithDataEnrichment = MentionWithDataEnrichment
>(
  mentions: MentionWithRelevance[],
  error: string
): EnrichmentResult<T>[] => {
  return mentions.map((mention) => ({
    success: false,
    error,
    originalMention: mention,
  }));
};
