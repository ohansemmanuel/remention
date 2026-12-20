import { firestore } from 'firebase-admin';

import { isRecord } from './isRecord';

// gRPC status code Firestore uses when `create` finds an existing document
const ALREADY_EXISTS_CODE = 6;

const isAlreadyExistsError = (error: unknown) =>
  isRecord(error) && (error.code === ALREADY_EXISTS_CODE || error.code === 'already-exists');

/**
 * Writes the document only if it doesn't exist yet, so existing data is never
 * overwritten. Resolves with true when it was created, false when it already existed.
 */
export const createDocIfMissing = async <T extends firestore.DocumentData>(
  ref: Pick<firestore.DocumentReference, 'create'>,
  data: T
): Promise<boolean> => {
  try {
    await ref.create(data);
    return true;
  } catch (error) {
    if (isAlreadyExistsError(error)) {
      return false;
    }

    throw error;
  }
};
