import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { object, string, ValidationError } from 'yup';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { checkSourceAccess } from '@app/domains/Sources/Sources.utils/checkSourceAccess';

const log = new Logger({ name: 'source-blocks-status-api' });

const blocksStatusQuerySchema = object({
  id: string().required('Source ID is required'),
});

const get = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const validatedQuery = await blocksStatusQuerySchema.validate(req.query, {
      abortEarly: true,
      stripUnknown: true,
    });

    const access = await checkSourceAccess({ userId, sourceId: validatedQuery.id });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    if (access.source.type !== 'text') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Requested source is not a text source',
      });
    }

    const blocksStatus = await SourcesService.getTextSourceBlocksStatus(access.source.id);

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: blocksStatus,
    });
  } catch (error) {
    log.error(error);

    if (error instanceof ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.message,
      });
    }

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to fetch source blocks status',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request`, {
    url: req.url,
    query: req.query,
  });

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  switch (req.method) {
    case 'GET':
      return get(req, res, user.id as UserId);

    default:
      log.warn('Method not allowed', { method: req.method });

      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
}
