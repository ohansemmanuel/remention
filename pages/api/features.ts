import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { getFeatureFlags } from '@app/utils/features';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';

/**
 * Which optional features this server has env vars for.
 * Booleans only: env values never leave the server.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  switch (req.method) {
    case 'GET':
      return res.status(200).json({ type: responseTypes.SUCCESS, data: getFeatureFlags() });

    default:
      res.setHeader('Allow', ['GET']);

      return res
        .status(405)
        .json({ type: responseTypes.UNSUPPORTED_METHOD, message: 'Method not allowed' });
  }
}
