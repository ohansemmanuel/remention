import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { Logger } from 'tslog';
import { object, mixed } from 'yup';
import { runMiddleware } from '@app/utils/runMiddleware';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { CreditPurchaseService } from '@app/domains/Credits/Credits.service/CreditPurchaseService';
import { CreditBundleId, CREDIT_BUNDLES } from '@app/constants/credits';
import { getLemonsqueezyAppCreditPurchaseLink } from '@app/domains/Payment/Payment.utils/getLemonsqueezyAppCreditPurchaseLink';
import { UserService } from '@app/domains/User/User.service';
import { responseTypes } from '@app/constants/server';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { sendAccessError } from '@app/utils/sendAccessError';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import { BILLING_DISABLED_MESSAGE } from '@app/domains/Payment/Payment.constants';

const log = new Logger({ name: 'api/credits/purchase' });

const purchaseBodySchema = object({
  workspaceId: mixed<WorkspaceId>().required('Workspace ID is required'),
  bundleId: mixed<CreditBundleId>()
    .oneOf(CREDIT_BUNDLES.map((b) => b.id))
    .required('Bundle ID is required'),
});

/**
 * Initiate a credit purchase
 * Creates a pending purchase record and returns checkout URL
 */
const post = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  if (!isBillingEnabled()) {
    return res.status(403).json({
      success: false,
      type: responseTypes.BILLING_DISABLED,
      message: BILLING_DISABLED_MESSAGE,
    });
  }

  try {
    const validatedBody = await purchaseBodySchema.validate(req.body);
    const { workspaceId, bundleId } = validatedBody;

    const access = await WorkspaceAccessService.checkWorkspaceAccess({ userId, workspaceId });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    // Create pending purchase
    const { purchaseId, bundle } = await CreditPurchaseService.createPendingPurchase({
      workspaceId,
      userId,
      bundleId,
    });

    log.info('Credit purchase initiated', {
      userId,
      workspaceId,
      purchaseId,
      bundleId,
      credits: bundle.credits,
      price: bundle.priceUsd,
    });

    // Get user details for checkout prefill
    const user = await UserService.getUserByUid(userId);
    const userEmail = user?.email || '';
    const userName = user?.displayName || '';

    // Generate LemonSqueezy checkout URL with custom data
    const checkoutUrl = getLemonsqueezyAppCreditPurchaseLink({
      bundleId,
      uid: userId,
      name: userName,
      email: userEmail,
      workspaceId,
      purchaseId,
    });

    log.info('Generated checkout URL', {
      purchaseId,
      workspaceId,
      bundleId,
    });

    return res.status(200).json({
      success: true,
      purchaseId,
      checkoutUrl,
      bundle: {
        id: bundle.id,
        name: bundle.name,
        credits: bundle.credits,
        price: bundle.priceUsd,
      },
    });
  } catch (error) {
    log.error('Error initiating purchase', { error });

    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to initiate purchase',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    log.error('Unauthorized request');
    return res.status(401).json({ message: 'Unauthorized' });
  }

  return post(req, res, user.id as UserId);
}
