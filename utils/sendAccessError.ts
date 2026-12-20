import { NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';

type AccessError = { type: 'not_found' } | { type: 'forbidden' };

/**
 * Responds to a failed `WorkspaceAccessService` check: 404 when the resource
 * doesn't exist, 403 when the user can't access it.
 */
export const sendAccessError = (res: NextApiResponse, error: AccessError) => {
  if (error.type === 'not_found') {
    return res.status(404).json({ type: responseTypes.NOT_FOUND, message: 'Not found' });
  }

  return res.status(403).json({
    type: responseTypes.FORBIDDEN,
    message: 'You do not have access to this resource',
  });
};
