import { Logger } from 'tslog';
import * as yup from 'yup';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { UserId } from '@app/domains/User/User.types/UserId';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { EmailPreferencesService } from '@app/domains/Email/Email.service/EmailPreferencesService';
import { UserEmailPreferences } from '@app/domains/Email/Email.types/EmailPreferences';

const log = new Logger({ name: 'email-preferences-api' });

/**
 * GET /api/user/email-preferences
 * Get user's email preferences
 */
const get = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const result = await EmailPreferencesService.getPreferences(userId);

    if (result.type === 'error') {
      throw new Error('Failed to get email preferences');
    }

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: result.data,
    });
  } catch (error) {
    log.error('Failed to get email preferences:', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: "Failed to get user's email preferences",
    });
  }
};

/**
 * PUT /api/user/email-preferences
 * Update user's email preferences
 */

const updateEmailPreferencesSchema = yup.object({
  frequency: yup
    .string()
    .oneOf(['daily', 'weekly', 'never'], 'Invalid frequency value')
    .required('Frequency is required'),
});

const put = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { frequency } = await updateEmailPreferencesSchema.validate(req.body);

    if (frequency === 'never') {
      await EmailPreferencesService.unsubscribe(userId);

      return res.status(200).json({
        type: responseTypes.SUCCESS,
        message: 'Successfully unsubscribed from all emails',
      });
    }

    const preferences: Partial<UserEmailPreferences> = {
      frequency,
    };

    await EmailPreferencesService.upsertPreferences(userId, preferences);

    log.info('Email preferences updated', {
      userId,
      frequency,
    });

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Email preferences updated successfully',
    });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.message,
      });
    }

    log.error('Failed to update email preferences:', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to update email preferences',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request`, {
    url: req.url,
    body: typeof req.body === 'object' ? Object.keys(req.body) : req.body,
  });

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  const uid = user.id as UserId;

  switch (req.method) {
    case 'GET':
      return get(req, res, uid);

    case 'PUT':
      return put(req, res, uid);

    default:
      log.warn('Method not allowed', { method: req.method });

      res.setHeader('Allow', ['GET', 'PUT']);
      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
}
