import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';

import { User } from 'next-firebase-auth';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { UserId } from '@app/domains/User/User.types/UserId';
import { PaymentService } from '@app/domains/Payment/Payment.service';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';

const log = new Logger({ name: 'payment/invoices' });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info(`Handling ${req.method} request`, { url: req.url, query: req.query });

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  const uid = user.id as UserId;

  switch (req.method) {
    case 'GET':
      try {
        const limitParam = Array.isArray(req.query.limit) ? req.query.limit[0] : req.query.limit;
        const limit = limitParam ? Number(limitParam) : undefined;

        const invoices = await PaymentService.getUserSubscriptionInvoices({ uid, limit });

        return res.status(200).json({ type: responseTypes.SUCCESS, data: invoices });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Failed to fetch invoices';
        log.error(message, { error });
        return res.status(500).json({ type: responseTypes.INTERNAL_ERROR, message });
      }

    default:
      log.warn('Method not allowed', { method: req.method });

      return res
        .status(405)
        .json({ type: responseTypes.UNSUPPORTED_METHOD, message: 'Method not allowed' });
  }
}
