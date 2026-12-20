/**
 * Internal error class used within Firestore transactions to signal insufficient credits
 * This is caught and converted to InsufficientCreditsError outside the transaction
 */
export class InsufficientCreditsTransactionError extends Error {
  constructor(public availableCredits: number, public requiredCredits: number) {
    super('Insufficient credits for operation');
    this.name = 'InsufficientCreditsTransactionError';
  }
}
