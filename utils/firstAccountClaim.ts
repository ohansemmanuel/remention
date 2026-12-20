import { Logger } from 'tslog';
import { firestore } from 'firebase-admin';

import { initializeFirebaseAdmin } from './initializeFirebaseAdmin';

initializeFirebaseAdmin();

const log = new Logger({ name: 'first-account-claim' });

/**
 * One document marks that this instance's first account (the owner) has been
 * claimed. Firestore rules deny all client access, so only the server writes it.
 */
const CLAIM_COLLECTION = 'app_config';
const CLAIM_DOC_ID = 'first_account_claim';

const getClaimRef = () => firestore().collection(CLAIM_COLLECTION).doc(CLAIM_DOC_ID);

/**
 * Claims the owner slot for `email` when sign-up is closed and the instance is
 * brand new: no claim yet and no workspace at all.
 *
 * Runs in a Firestore transaction, so two simultaneous first sign-ups can't both
 * win, and it never succeeds again once a claim or any workspace exists. An
 * instance that already has workspaces (an upgrade from an older version) gets
 * the claim recorded so later calls take the fast path.
 */
export const claimFirstAccount = async (email: string): Promise<boolean> => {
  const db = firestore();
  const claimRef = getClaimRef();

  try {
    return await db.runTransaction(async (transaction) => {
      const claim = await transaction.get(claimRef);

      if (claim.exists) {
        return false;
      }

      const anyWorkspace = await transaction.get(db.collection('workspaces').limit(1));

      if (!anyWorkspace.empty) {
        transaction.create(claimRef, {
          reason: 'existing_workspaces',
          claimedAt: firestore.Timestamp.now(),
        });
        return false;
      }

      transaction.create(claimRef, {
        reason: 'first_account',
        email: email.trim().toLowerCase(),
        claimedAt: firestore.Timestamp.now(),
      });

      return true;
    });
  } catch (error) {
    // A concurrent sign-up created the claim first; fail closed either way
    log.warn('Could not claim the first account', error);
    return false;
  }
};

/**
 * Undoes a claim when creating the owner's account failed after claiming, so the
 * install can still be bootstrapped. Only removes a `first_account` claim for
 * the same email, and only while no workspace exists.
 */
export const releaseFirstAccountClaim = async (email: string) => {
  const db = firestore();
  const claimRef = getClaimRef();

  try {
    await db.runTransaction(async (transaction) => {
      const claim = await transaction.get(claimRef);
      const data = claim.data();

      if (!data || data.reason !== 'first_account' || data.email !== email.trim().toLowerCase()) {
        return;
      }

      const anyWorkspace = await transaction.get(db.collection('workspaces').limit(1));

      if (anyWorkspace.empty) {
        transaction.delete(claimRef);
      }
    });
  } catch (error) {
    log.error('Could not release the first-account claim', error);
  }
};
