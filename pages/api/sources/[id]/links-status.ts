import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { checkSourceAccess } from '@app/domains/Sources/Sources.utils/checkSourceAccess';

const log = new Logger({ name: 'source-links-status-api' });

const get = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { id } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Source ID is required',
      });
    }

    const access = await checkSourceAccess({ userId, sourceId: id });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    if (access.source.type !== 'website') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Requested source is not a website source',
      });
    }

    const linksStatus = await SourcesService.getWebSourceLinksStatus(access.source.id);

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: linksStatus,
    });
  } catch (error) {
    log.error(error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to fetch source links status',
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
