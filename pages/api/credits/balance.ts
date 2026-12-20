import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { CreditService } from '@app/domains/Credits/Credits.service/CreditService';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'api/credits/balance' });

/**
 * Get credit balance for a workspace
 */
const get = async (req: NextApiRequest, res: NextApiResponse, userId: UserId) => {
  try {
    const { workspaceId } = req.query;

    if (!workspaceId || typeof workspaceId !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Workspace ID is required',
      });
    }

    const access = await WorkspaceAccessService.checkWorkspaceAccess({
      userId,
      workspaceId: workspaceId as WorkspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    // Get credit balance (workspace lookup and creditLimit calculated internally)
    const balance = await CreditService.getWorkspaceCreditBalance(workspaceId as WorkspaceId);

    return res.status(200).json({
      success: true,
      balance: {
        total: balance.total,
        included: {
          limit: balance.included.limit,
          used: balance.included.used,
          remaining: balance.included.remaining,
        },
        purchased: {
          balance: balance.purchased.balance,
          used: balance.purchased.used,
        },
        bonus: {
          balance: balance.bonus.balance,
          used: balance.bonus.used,
        },
        usagePercentage: balance.usagePercentage,
      },
    });
  } catch (error) {
    log.error('Error getting credit balance', { error });

    return res.status(500).json({
      success: false,
      message: error instanceof Error ? error.message : 'Failed to get credit balance',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    log.error('Unauthorized request');
    return res.status(401).json({ message: 'Unauthorized' });
  }

  return get(req, res, user.id as UserId);
}
