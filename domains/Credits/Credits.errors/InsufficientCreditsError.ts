import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

/**
 * Error thrown when credits are insufficient
 */
export class InsufficientCreditsError extends Error {
  constructor(
    public workspaceId: WorkspaceId,
    public creditsNeeded: number,
    public creditsAvailable: number
  ) {
    super(
      `Insufficient credits for workspace ${workspaceId}. Needed: ${creditsNeeded}, Available: ${creditsAvailable}`
    );
    this.name = 'InsufficientCreditsError';
  }
}
