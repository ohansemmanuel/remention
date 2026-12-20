import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

/**
 * Error thrown when credit documents are not found or invalid
 */
export class CreditDocumentError extends Error {
  constructor(
    public workspaceId: WorkspaceId,
    public documentType: 'balance' | 'usage' | 'operation',
    public billingPeriod?: string
  ) {
    super(
      `Credit ${documentType} document not found for workspace ${workspaceId}${
        billingPeriod ? ` (billing period: ${billingPeriod})` : ''
      }`
    );
    this.name = 'CreditDocumentError';
  }
}
