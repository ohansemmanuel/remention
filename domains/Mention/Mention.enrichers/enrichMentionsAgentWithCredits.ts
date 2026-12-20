import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { Project } from '@app/domains/Project/Project.types/Project';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import { withCreditCheck } from '@app/domains/Credits/Credits.utils/withCreditCheck';
import { CREDIT_OPERATION_TYPES } from '@app/domains/Credits/Credits.types/CreditTypes';
import { CREDITS_PER_MENTION_ENRICHMENT } from '@app/constants/credits';
import { Logger } from 'tslog';
import { CreditService } from '@app/domains/Credits/Credits.service/CreditService';
import { enrichMentionsAgent } from './enrichMentionsAgent';
import { Mention, MentionWithRelevance } from '../Mention.types/Mention';

const log = new Logger({ name: 'enrichMentionsAgentWithCredits' });

type Params = {
  mentions: Mention[];
  keyword: Keyword;
  project: Project;
  workspaceId: WorkspaceId;
};

type Result = MentionWithRelevance[];

/**
 * Enrich mentions with AI, with automatic credit tracking
 *
 * This wrapper:
 * 1. Calculates total credits needed (mentions.length * CREDITS_PER_MENTION_ENRICHMENT)
 * 2. Reserves credits before enrichment
 * 3. Enriches mentions using the standard enrichMentionsAgent
 * 4. Confirms credits on success, refunds on failure
 *
 * Throws InsufficientCreditsError if workspace doesn't have enough credits
 */
export async function enrichMentionsAgentWithCredits(params: Params): Promise<Result> {
  const { mentions, keyword, project, workspaceId } = params;

  // Calculate credits needed
  const creditsNeeded = mentions.length * CREDITS_PER_MENTION_ENRICHMENT;

  log.info('Starting mention enrichment with credit check', {
    workspaceId,
    mentionCount: mentions.length,
    creditsNeeded,
  });

  // Wrap enrichment with credit check
  // withCreditCheck already logs errors and handles InsufficientCreditsError properly
  const enrichedMentions = await withCreditCheck({
    workspaceId,
    creditsNeeded,
    operationType: CREDIT_OPERATION_TYPES.MENTION_ENRICHMENT,
    context: {
      projectId: project.id,
    },
    operation: async () =>
      enrichMentionsAgent({
        mentions,
        keyword,
        project,
      }),
  });

  log.info('Mention enrichment completed successfully', {
    workspaceId,
    enrichedCount: enrichedMentions.length,
    creditsUsed: creditsNeeded,
  });

  return enrichedMentions;
}

/**
 * Check if workspace has enough credits to enrich given number of mentions
 * Useful for pre-flight checks before fetching mentions
 */
export async function canEnrichMentions(params: {
  workspaceId: WorkspaceId;
  mentionCount: number;
}): Promise<{ canEnrich: boolean; creditsNeeded: number; creditsAvailable: number }> {
  const { workspaceId, mentionCount } = params;
  const creditsNeeded = mentionCount * CREDITS_PER_MENTION_ENRICHMENT;

  const result = await CreditService.checkWorkspaceHasSufficientCredits(workspaceId, creditsNeeded);

  return {
    canEnrich: result.available,
    creditsNeeded,
    creditsAvailable: result.balance?.total || 0,
  };
}
