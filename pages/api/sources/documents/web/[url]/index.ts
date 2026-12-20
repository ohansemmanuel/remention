import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { SourcesService } from '@app/domains/Sources/Sources.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { checkSourceAccess } from '@app/domains/Sources/Sources.utils/checkSourceAccess';

const log = new Logger({ name: 'source-documents-api' });

const get = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { url, sourceId } = req.query;

    const decodedUrl = decodeURIComponent(url?.toString() ?? '');

    if (!decodedUrl) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Document ID is required',
      });
    }

    if (!sourceId || typeof sourceId !== 'string') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Source ID is required',
      });
    }

    const access = await checkSourceAccess({ userId, sourceId });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    const result = await SourcesService.getWebsiteSourceDocumentByUrl({
      sourceId: access.source.id,
      url: decodedUrl,
    });

    switch (result.type) {
      case 'not_found':
        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Source document not found',
        });

      case 'success':
        return res.status(200).json({
          type: responseTypes.SUCCESS,
          data: result.data,
        });

      default:
        return assertNever(result);
    }
  } catch (error) {
    log.error(error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to fetch source document',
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
