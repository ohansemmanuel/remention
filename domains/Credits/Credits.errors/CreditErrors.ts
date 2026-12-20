// Backward compatibility - re-export all errors
import { InsufficientCreditsError } from './InsufficientCreditsError';
import { CreditReservationError } from './CreditReservationError';
import { WorkspaceNotFoundError } from './WorkspaceNotFoundError';
import { CreditDocumentError } from './CreditDocumentError';
import { InsufficientCreditsTransactionError } from './InsufficientCreditsTransactionError';

export {
  InsufficientCreditsError,
  CreditReservationError,
  WorkspaceNotFoundError,
  CreditDocumentError,
  InsufficientCreditsTransactionError,
};
