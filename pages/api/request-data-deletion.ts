import { Logger } from 'tslog';
import * as admin from 'firebase-admin';
import { object, string, ValidationError } from 'yup';
import { NextApiRequest, NextApiResponse } from 'next';

import { rateLimit } from '@app/utils/rateLimit';
import { getClientIp } from '@app/utils/getClientIp';
import { responseTypes } from '@app/constants/server';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { notifyOperatorOfDataDeletionRequest } from '@app/domains/Email/Email.service/notifyOperatorOfDataDeletionRequest';

const log = new Logger({ name: 'data-deletion' });

const deletionRequestSchema = object({
  email: string().email().required('Email is required'),
});

initializeFirebaseAdmin();

/**
 * Public form: limit how many requests one client can file
 */
const dataDeletionRateLimit = rateLimit(5, '1 h');

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    log.warn('Method not allowed', { method: req.method });
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  const { success: isWithinRateLimit } = await dataDeletionRateLimit.limit(
    `data-deletion-request:${getClientIp(req)}`
  );

  if (!isWithinRateLimit) {
    return res.status(429).json({
      type: responseTypes.RATE_LIMITED,
      message: 'Too many requests. Please try again later.',
    });
  }

  try {
    const validatedData = await deletionRequestSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    // Store the deletion request in Firestore
    const db = admin.firestore();

    const requestRef = await db.collection('data_deletion_requests').add({
      email: validatedData.email,
      status: 'pending',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      completedAt: null,
    });

    await notifyOperatorOfDataDeletionRequest({
      email: validatedData.email,
      requestId: requestRef.id,
    });

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Deletion request received',
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      log.warn('Validation error', {
        error: error.message,
        invalidFields: error.errors,
      });

      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.errors[0],
      });
    }

    log.error('Error processing data deletion request:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
