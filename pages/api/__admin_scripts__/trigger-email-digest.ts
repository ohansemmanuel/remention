import { Logger } from 'tslog';
import { Client } from '@upstash/workflow';
import { NextApiRequest, NextApiResponse } from 'next';

import { getAppUrl } from '@app/constants/app';
import { responseTypes } from '@app/constants/server';
import { checkBasicAuth } from '@app/utils/checkBasicAuth';
import { EmailDigestPayload } from '@app/workflows/emailDigestWorkflow/types';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

const log = new Logger({ name: 'email-digest-trigger' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const BASE_API_ENDPOINT = getAppUrl();

/**
 * Trigger the email digest workflow
 * This endpoint is used to manually trigger the email digest workflow.
 * It should be called by:
 * 1. A cron job (Vercel Cron, GitHub Actions, etc.) for production
 * 2. Manually for testing
 *
 * Security: Protected by secret token
 */
async function post(req: NextApiRequest, res: NextApiResponse) {
  try {
    // Check basic auth for admin access
    if (!checkBasicAuth(req)) {
      log.warn('Unauthorized email digest trigger request');
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const {
      workspaceId,
      isTestRun = false,
      batchSize = 50,
      frequency = 'weekly',
    } = req.body as {
      workspaceId?: WorkspaceId;
      isTestRun?: boolean;
      batchSize?: number;
      frequency?: 'daily' | 'weekly';
    };

    log.info('Triggering email digest workflow', {
      workspaceId,
      isTestRun,
      batchSize,
      frequency,
    });

    const workflowUrl = `${BASE_API_ENDPOINT}/api/app-workflows/email-digest`;

    const payload: EmailDigestPayload = {
      type: 'manual_trigger',
      workspaceId,
      isTestRun,
      batchSize,
      frequency,
    };

    const response = await upstashWorkflowClient.trigger({
      url: workflowUrl,
      body: payload,
      retries: 3,
    });

    log.info('Email digest workflow triggered successfully', {
      workflowRunId: response.workflowRunId,
    });

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Email digest workflow triggered successfully',
      data: {
        workflowRunId: response.workflowRunId,
      },
    });
  } catch (error) {
    log.error('Failed to trigger email digest workflow', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to trigger email digest workflow',
    });
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  switch (req.method) {
    case 'POST':
      return post(req, res);

    default:
      log.warn('Method not allowed', { method: req.method });

      res.setHeader('Allow', ['POST']);
      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
}
