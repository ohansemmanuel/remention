import {
  Mention,
  MentionWithRelevance,
  MentionWithDataEnrichment,
} from '@app/domains/Mention/Mention.types/Mention';

/**
 * Standard workflow call response from Upstash
 */
export type WorkflowCallResponse<T = unknown> = {
  status: number;
  body: T;
};

/**
 * Individual enrichment result for a single mention
 */
export type EnrichmentResult<T extends MentionWithDataEnrichment = MentionWithDataEnrichment> = {
  success: boolean;
  enrichedMention?: T;
  error?: string;
  originalMention: Mention | MentionWithRelevance;
};

/**
 * Statistics for enrichment process
 */
export type EnrichmentStats = {
  total: number;
  successful: number;
  failed: number;
  successRate?: string;
};

/**
 * Enrichment workflow response
 */
export type EnrichmentWorkflowResponse<
  T extends MentionWithDataEnrichment = MentionWithDataEnrichment
> = {
  success: boolean;
  results:
    | EnrichmentResult<T>[]
    | { type: 'data'; data: EnrichmentResult<T>[] }
    | { type: 'url'; url: string };
  stats: EnrichmentStats;
  meta: {
    platform: string;
    keywordId?: string;
    processingTime: number;
  };
};

/**
 * Platform enrichment preparation response
 */
export type PlatformEnrichmentPreparation =
  | {
      type: 'enrich';
      /**
       * All processed mentions
       */
      allMentions: MentionWithRelevance[];
      /**
       * These are the mentions that we will enrich
       */
      mentionsToEnrich: MentionWithRelevance[];
      meta: {
        totalMentionsToEnrich: number;
        totalMentionsSkipped: number;
      };
    }
  | {
      type: 'skip_enrichment';
      /**
       * This could be low relevance mentions - we don't want to enrich them
       * but we must save them to the database still
       */
      allMentions: MentionWithRelevance[];
      mentionsToEnrich: null;
      meta: {
        totalMentionsToEnrich: number;
        totalMentionsSkipped: number;
      };
    };

/**
 * Workflow step response wrapper
 */
export type WorkflowStepResponse<T> = {
  type: 'data' | 'url';
  data?: T;
  url?: string;
  meta?: Record<string, unknown>;
};

/**
 * Supported platforms for enrichment
 */
export type SupportedEnrichmentPlatform =
  | 'x'
  | 'bsky'
  | 'tiktok'
  | 'reddit'
  | 'linkedin'
  | 'facebook'
  | 'instagram'
  | 'threads'
  | 'youtube';

/**
 * Platform enrichment request payload
 */
export type PlatformEnrichmentRequest = {
  platform: SupportedEnrichmentPlatform;
  mentions: { type: 'data'; data: MentionWithRelevance[] } | { type: 'url'; url: string };
  keywordId: string;
  projectId: string;
  workspaceId: string;
};

/**
 * Main workflow payload validation
 */
export type ProcessMentionsWorkflowPayload = {
  type: 'fetch_and_process_keyword_mentions' | 'subsequent_keyword_task';
  keywordId: string;
  projectId: string;
  workspaceId: string;
  platform: SupportedEnrichmentPlatform;
};

/**
 * Reddit-specific enrichment response
 */
export type RedditEnrichmentResponse = EnrichmentWorkflowResponse<MentionWithDataEnrichment>;

/**
 * BrightData-specific enrichment response
 */
export type BrightDataEnrichmentResponse = EnrichmentWorkflowResponse<MentionWithDataEnrichment>;
