import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

/**
 * Error thrown when workspace is not found
 */
export class WorkspaceNotFoundError extends Error {
  constructor(public workspaceId: WorkspaceId) {
    super(`Workspace not found: ${workspaceId}`);
    this.name = 'WorkspaceNotFoundError';
  }
}
