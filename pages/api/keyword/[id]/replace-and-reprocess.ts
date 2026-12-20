import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { checkKeywordAccess } from '@app/domains/Keyword/Keyword.utils/checkKeywordAccess';
import { replaceAndReprocessKeyword } from '@app/domains/Keyword/Keyword.service/replaceAndReprocessKeyword';

const log = new Logger({ name: 'keyword-replace-reprocess-api' });

const schema = yup.object({
  query: yup.string().trim().nullable(),
  ratingFocus: yup.string().trim().nullable(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const oldKeywordId = req.query.id as KeywordId;

    if (!oldKeywordId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Keyword ID is required',
      });
    }

    const keywordAccess = await checkKeywordAccess({
      userId: user.id as UserId,
      keywordId: oldKeywordId,
    });

    if (keywordAccess.type !== 'success') {
      return sendAccessError(res, keywordAccess);
    }

    const validated = await schema.validate(req.body, { abortEarly: true, stripUnknown: true });
    const replaceResult = await replaceAndReprocessKeyword({
      keywordId: oldKeywordId,
      query: validated.query,
      ratingFocus: validated.ratingFocus,
    });

    switch (replaceResult.type) {
      case 'keyword_not_found':
        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Keyword not found',
        });

      case 'workspace_keyword_limit_reached':
        log.error('Critical error: Could not create new keyword during replace and reprocess');

        return res.status(500).json({
          type: responseTypes.INTERNAL_ERROR,
          message:
            'Critical error occured while updating your keyword. Please recreate the keyword.',
        });

      case 'success':
        log.info('Replaced and reprocessed keyword', {
          oldKeywordId,
          tasksQueued: replaceResult.data.tasksQueued,
          newKeywordId: replaceResult.data.newKeywordId,
        });

        return res.status(200).json({
          type: responseTypes.SUCCESS,
          message: 'Keyword replaced and reprocessing started',
          data: {
            tasksQueued: replaceResult.data.tasksQueued,
            projectId: replaceResult.data.projectId,
            workspaceId: replaceResult.data.workspaceId,
            newKeywordId: replaceResult.data.newKeywordId,
          },
        });

      default:
        return assertNever(replaceResult);
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        details: error.errors,
      });
    }

    console.error(error);

    log.error('Error replacing and reprocessing keyword', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
