import { AtpAgent } from '@atproto/api';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import {
  withCreditCheck,
  InsufficientCreditsError,
} from '@app/domains/Credits/Credits.utils/withCreditCheck';
import { CreditService } from '@app/domains/Credits/Credits.service/CreditService';
import { CREDIT_OPERATION_TYPES } from '@app/domains/Credits/Credits.types/CreditTypes';
import { CREDITS_PER_MENTION_FETCH } from '@app/constants/credits';
import { Logger } from 'tslog';
import { Mention, MentionPlatform } from '../Mention.types/Mention';
import { MentionFetcher } from './MentionFetcher';
import { getMentionFetchLimit } from '../Mention.utils/mentionFetchSettings';

const log = new Logger({ name: 'fetchMentionsWithCredits' });

type FetchParams = {
  keyword: Keyword;
  platform: MentionPlatform;
  isInitialRun: boolean;
  workspaceId: WorkspaceId;
  projectId: string;
  bskyAgent?: AtpAgent | null;
};

type FetchResult = {
  mentions: Mention[];
  creditsUsed: number;
  limitedByCredits: boolean;
};

/**
 * Fetch mentions with automatic credit tracking
 *
 * This wrapper uses a "charge after fetch" pattern because the number of
 * mentions returned is unknown ahead of time (could be 0 to N).
 *
 * Flow:
 * 1. Pre-flight check: Ensure user has credits for at least 1 mention
 * 2. Calculate max affordable mentions and limit the fetch accordingly
 * 3. Fetch mentions using MentionFetcher (bounded by affordable limit)
 * 4. Reserve and confirm credits for actual mentions fetched
 *
 * Note: There's a small race condition window between balance check and
 * reservation, but exposure is bounded by effectiveFetchLimit and the
 * reservation will fail gracefully if credits were consumed elsewhere.
 *
 * Throws InsufficientCreditsError if workspace doesn't have enough credits
 * for at least one mention.
 */
export async function fetchMentionsWithCredits(params: FetchParams): Promise<FetchResult> {
  const { keyword, platform, isInitialRun, workspaceId, projectId, bskyAgent } = params;

  // Get current credit balance
  const balance = await CreditService.getWorkspaceCreditBalance(workspaceId);

  log.info('Starting mention fetch with credit check', {
    workspaceId,
    platform,
    keywordId: keyword.id,
    creditsAvailable: balance.total,
  });

  // Calculate max mentions we can afford
  const maxAffordableMentions = Math.floor(balance.total / CREDITS_PER_MENTION_FETCH);

  if (maxAffordableMentions === 0) {
    throw new InsufficientCreditsError(workspaceId, CREDITS_PER_MENTION_FETCH, balance.total);
  }

  // Determine fetch limit (min of: default limit or affordable)
  const defaultLimit = getMentionFetchLimit(); // MAX_MENTIONS_FETCH_LIMIT, default 100
  const effectiveFetchLimit = Math.min(defaultLimit, maxAffordableMentions);
  const limitedByCredits = maxAffordableMentions < defaultLimit;

  log.info('Calculated fetch limit', {
    workspaceId,
    defaultLimit,
    maxAffordableMentions,
    effectiveFetchLimit,
    limitedByCredits,
  });

  // Estimate credits needed (we'll adjust after fetching actual count)
  const estimatedCredits = effectiveFetchLimit * CREDITS_PER_MENTION_FETCH;

  // Fetch mentions (this will internally respect limits)
  const mentions = await MentionFetcher.fetch({
    keyword,
    platform,
    isInitialRun,
    bskyAgent,
    fetchLimit: effectiveFetchLimit,
  });

  // Calculate actual credits needed based on mentions fetched
  const actualCreditsNeeded = mentions.length * CREDITS_PER_MENTION_FETCH;

  log.info('Mentions fetched, reserving credits', {
    workspaceId,
    mentionsFetched: mentions.length,
    creditsNeeded: actualCreditsNeeded,
    estimatedCredits,
  });

  // Reserve and confirm credits for actual mentions fetched
  // withCreditCheck already logs errors and handles InsufficientCreditsError properly
  if (actualCreditsNeeded > 0) {
    await withCreditCheck({
      workspaceId,
      creditsNeeded: actualCreditsNeeded,
      operationType: CREDIT_OPERATION_TYPES.MENTION_FETCH,
      context: {
        projectId,
      },
      operation: async () => mentions,
    });

    log.info('Mention fetch completed successfully', {
      workspaceId,
      mentionsFetched: mentions.length,
      creditsUsed: actualCreditsNeeded,
      limitedByCredits,
    });
  }

  return {
    mentions,
    creditsUsed: actualCreditsNeeded,
    limitedByCredits,
  };
}

/**
 * Check how many mentions can be fetched with available credits
 * Useful for pre-flight checks and UI display
 */
export async function calculateAffordableMentions(params: { workspaceId: WorkspaceId }): Promise<{
  maxAffordableMentions: number;
  creditsAvailable: number;
  creditsPerMention: number;
}> {
  const { workspaceId } = params;

  const balance = await CreditService.getWorkspaceCreditBalance(workspaceId);

  return {
    maxAffordableMentions: Math.floor(balance.total / CREDITS_PER_MENTION_FETCH),
    creditsAvailable: balance.total,
    creditsPerMention: CREDITS_PER_MENTION_FETCH,
  };
}

/**
 * Check if workspace has enough credits to fetch at least one mention
 */
export async function canFetchMentions(params: {
  workspaceId: WorkspaceId;
  mentionCount?: number;
}): Promise<{ canFetch: boolean; creditsNeeded: number; creditsAvailable: number }> {
  const { workspaceId, mentionCount = 1 } = params;
  const creditsNeeded = mentionCount * CREDITS_PER_MENTION_FETCH;

  const result = await CreditService.checkWorkspaceHasSufficientCredits(workspaceId, creditsNeeded);

  return {
    canFetch: result.available,
    creditsNeeded,
    creditsAvailable: result.balance?.total || 0,
  };
}
