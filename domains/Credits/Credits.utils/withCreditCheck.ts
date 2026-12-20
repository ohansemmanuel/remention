import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { Logger } from 'tslog';
import { CreditService } from '../Credits.service/CreditService';
import { CreditOperationType } from '../Credits.types/CreditTypes';
import {
  InsufficientCreditsError,
  CreditReservationError,
  WorkspaceNotFoundError,
} from '../Credits.errors';

const log = new Logger({ name: 'withCreditCheck' });

// Re-export error classes for backward compatibility
export {
  InsufficientCreditsError,
  CreditReservationError,
  WorkspaceNotFoundError,
  CreditDocumentError,
} from '../Credits.errors';

/**
 * Wraps an AI operation with automatic credit reservation, confirmation, and refund
 *
 * Usage:
 * ```
 * import { CREDIT_OPERATION_TYPES } from '@app/domains/Credits/Credits.types/CreditTypes';
 *
 * const result = await withCreditCheck({
 *   workspaceId,
 *   creditsNeeded: 15,
 *   operationType: CREDIT_OPERATION_TYPES.MENTION_ENRICHMENT,
 *   operation: async () => {
 *     // Your AI operation here
 *     return await enrichMentions(...);
 *   }
 * });
 * ```
 */
export async function withCreditCheck<T>(params: {
  workspaceId: WorkspaceId;
  creditsNeeded: number;
  operationType: CreditOperationType;
  context?: {
    mentionId?: string;
    projectId?: string;
    automationId?: string;
    workflowRunId?: string;
    nodeId?: string;
  };
  operation: () => Promise<T>;
}): Promise<T> {
  const { workspaceId, creditsNeeded, operationType, context, operation } = params;

  // Step 1: Reserve credits
  const reservationResult = await CreditService.reserveCreditsForOperation({
    workspaceId,
    creditsAmount: creditsNeeded,
    operationType,
    context,
  });

  if (!reservationResult.success) {
    log.warn('Failed to reserve credits', {
      workspaceId,
      creditsNeeded,
      operationType,
      reason: reservationResult.reason,
      availableCredits: reservationResult.balance?.total,
      context,
    });

    if (reservationResult.reason === 'insufficient_credits' && reservationResult.balance) {
      throw new InsufficientCreditsError(
        workspaceId,
        creditsNeeded,
        reservationResult.balance.total
      );
    }

    if (reservationResult.reason === 'workspace_not_found') {
      throw new WorkspaceNotFoundError(workspaceId);
    }

    throw new CreditReservationError(workspaceId, reservationResult.reason);
  }

  const { operationId } = reservationResult;

  try {
    // Step 2: Execute operation
    // TODO-NOW: What if we need to send arguments to the operation?
    const result = await operation();

    // Step 3: Confirm credits on success
    await CreditService.confirmCreditReservation(workspaceId, operationId);

    log.info('Operation completed successfully, credits confirmed', {
      workspaceId,
      operationId,
      operationType,
      creditsUsed: creditsNeeded,
    });

    return result;
  } catch (error) {
    // Step 4: Refund credits on failure
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';

    log.error('Operation failed, attempting to refund credits', {
      workspaceId,
      operationId,
      operationType,
      creditsToRefund: creditsNeeded,
      error: errorMessage,
      context,
    });

    try {
      await CreditService.refundCreditReservation(workspaceId, operationId, errorMessage);

      log.info('Credits refunded successfully', {
        workspaceId,
        operationId,
        creditsRefunded: creditsNeeded,
      });
    } catch (refundError) {
      // Log refund failure but don't throw - the original error is more important
      log.error('Failed to refund credits - manual intervention may be required', {
        workspaceId,
        operationId,
        operationType,
        creditsAmount: creditsNeeded,
        refundError: refundError instanceof Error ? refundError.message : 'Unknown error',
        originalError: errorMessage,
      });
    }

    // Always re-throw the original error
    throw error;
  }
}

/**
 * Check if workspace has sufficient credits without reserving them
 * Useful for pre-flight checks and UI display
 */
export async function checkWorkspaceCredits(
  workspaceId: WorkspaceId,
  creditsNeeded: number
): Promise<{ available: boolean; balance: any }> {
  const result = await CreditService.checkWorkspaceHasSufficientCredits(workspaceId, creditsNeeded);

  return {
    available: result.available,
    balance: result.balance,
  };
}
