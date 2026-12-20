import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { checkKeywordAccess } from '@app/domains/Keyword/Keyword.utils/checkKeywordAccess';

const log = new Logger({ name: 'keyword-update-api' });

const updateKeywordSchema = yup.object({
  query: yup.string().trim().nullable(),
  ratingFocus: yup.string().trim().nullable(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') {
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

    const keywordId = req.query.id as KeywordId;
    if (!keywordId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Keyword ID is required',
      });
    }

    const keywordAccess = await checkKeywordAccess({
      userId: user.id as UserId,
      keywordId,
    });

    if (keywordAccess.type !== 'success') {
      return sendAccessError(res, keywordAccess);
    }

    const validatedData = await updateKeywordSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    const result = await KeywordService.updateKeyword({
      id: keywordId,
      query: validatedData.query ?? null,
      ratingFocus: validatedData.ratingFocus ?? null,
    });

    switch (result.type) {
      case 'not_found':
        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Keyword not found',
        });

      case 'success':
        return res.status(200).json({
          type: responseTypes.SUCCESS,
          message: 'Keyword updated successfully',
        });

      default:
        return assertNever(result);
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        details: error.errors,
      });
    }

    log.error('Error updating keyword:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
