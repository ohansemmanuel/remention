import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { checkResourceAccess } from '@app/utils/checkResourceAccess';
import { HumaniserService } from '@app/domains/Humaniser/Humaniser.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { HumaniserId } from '@app/domains/Humaniser/Humaniser.types/HumaniserId';

const log = new Logger({ name: 'humanizer' });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        msg: 'Unauthorized',
        type: responseTypes.UNAUTHORIZED,
      });
    }

    log.debug('Validating humanizer request', { query: req.query });

    const { id } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        msg: 'Invalid humaniser ID',
        type: responseTypes.BAD_REQUEST,
      });
    }

    if (req.method === 'GET') {
      const result = await HumaniserService.getHumanisedContentById(id as HumaniserId);

      switch (result.type) {
        case 'success': {
          const access = await checkResourceAccess({
            resource: result.data,
            userId: user.id as UserId,
          });

          if (access.type !== 'success') {
            return sendAccessError(res, access);
          }

          return res.status(200).json({
            msg: 'Humanised content retrieved successfully',
            type: responseTypes.SUCCESS,
            data: result.data,
          });
        }

        case 'not_found':
          return res.status(404).json({
            msg: 'Humanised content not found',
            type: responseTypes.NOT_FOUND,
          });

        default:
          return assertNever(result);
      }
    }

    return res
      .status(405)
      .json({ msg: 'Method not allowed', type: responseTypes.UNSUPPORTED_METHOD });
  } catch (error) {
    log.error('Error processing humanizer request', {
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    return res.status(500).json({
      msg: 'Internal server error',
      type: responseTypes.INTERNAL_ERROR,
    });
  }
}
