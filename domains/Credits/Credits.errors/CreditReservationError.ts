import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

/**
 * Error thrown when credit reservation fails
 */
export class CreditReservationError extends Error {
  constructor(public workspaceId: WorkspaceId, public reason: string) {
    super(`Failed to reserve credits for workspace ${workspaceId}: ${reason}`);
    this.name = 'CreditReservationError';
  }
}
