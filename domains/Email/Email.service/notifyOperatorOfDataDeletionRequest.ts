import { Logger } from 'tslog';

import { escapeHtml } from '@app/utils/escapeHtml';
import { isFeatureEnabled } from '@app/utils/features';
import { getEmailFromAddress } from '@app/constants/app';

import { PostmarkEmailService } from './PostmarkEmailService';

const log = new Logger({ name: 'data-deletion-notification' });

/**
 * Tells the instance operator about a new data deletion request. Always logs;
 * also emails `OPERATOR_EMAIL` when it is set and email (Postmark) is
 * configured. Never throws: the request is already stored.
 */
export const notifyOperatorOfDataDeletionRequest = async ({
  email,
  requestId,
}: {
  email: string;
  requestId: string;
}) => {
  log.warn(
    'New data deletion request: process it in Firestore (collection data_deletion_requests)',
    { requestId }
  );

  const operatorEmail = process.env.OPERATOR_EMAIL?.trim();

  if (!operatorEmail || !isFeatureEnabled('email')) {
    return;
  }

  try {
    const result = await PostmarkEmailService.send({
      to: operatorEmail,
      from: getEmailFromAddress(),
      type: 'operator_notification',
      subject: 'New data deletion request',
      htmlBody: [
        '<p>Someone asked for their data to be deleted.</p>',
        `<p>Email: ${escapeHtml(email)}<br/>Request ID: ${escapeHtml(requestId)}</p>`,
        '<p>The request is stored in Firestore, in the <code>data_deletion_requests</code> collection, with status "pending". Delete the account and its data, then mark the request as completed.</p>',
      ].join(''),
    });

    if (!result.success) {
      log.error('Could not email the operator about a data deletion request', { requestId });
    }
  } catch (error) {
    log.error('Could not email the operator about a data deletion request', { requestId, error });
  }
};
