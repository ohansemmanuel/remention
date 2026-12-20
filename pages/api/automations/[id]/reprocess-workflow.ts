import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { Client } from '@upstash/workflow';
import { NextApiRequest, NextApiResponse } from 'next';

import { getAppUrl } from '@app/constants/app';
import { responseTypes } from '@app/constants/server';
import { assertNever } from '@app/utils/assertNever';
import { enforceAiRateLimit } from '@app/utils/aiRequestLimits';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { checkAutomationAccess } from '@app/domains/Automations/Automation.utils/checkAutomationAccess';
import { WorkflowManagementService } from '@app/domains/Automations/Automation.service/WorkflowManagementService';
import {
  keywordMentionTriggerSchema,
  redditKarmaBuilderTriggerSchema,
} from '@app/domains/Automations/Automation.types/Workflow';

const log = new Logger({ name: 'automations/reprocess-workflow' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const validationOptions = { abortEarly: true, stripUnknown: true };

const querySchema = yup.object({
  id: yup.string().required('Valid automation ID is required'),
});

const workflowTypeSchema = yup.object({
  workflowType: yup
    .string()
    .oneOf(
      ['mention_trigger', 'reddit_karma_builder'] as const,
      'workflowType must be "mention_trigger" or "reddit_karma_builder"'
    )
    .required('workflowType is required'),
});

const mentionTriggerRunSchema = yup.object({
  workflowRunId: yup.string().required('workflowRunId is required for mention_trigger workflow'),
});

const reprocessMentionTrigger = async (
  req: NextApiRequest,
  res: NextApiResponse,
  automationId: AutomationId
) => {
  const { workflowRunId } = await mentionTriggerRunSchema.validate(req.body, validationOptions);

  /**
   * Only forward the fields the mention trigger workflow reads
   */
  const triggerData = await keywordMentionTriggerSchema.validate(req.body, validationOptions);

  await upstashWorkflowClient.trigger({
    workflowRunId,
    url: `${getAppUrl()}/api/automations/${automationId}/workflow`,
    body: triggerData,
    retries: 3,
  });

  log.info('Mention trigger workflow reprocessed', { automationId });

  return res.status(200).json({
    type: responseTypes.SUCCESS,
    message: 'Mention trigger workflow reprocessed successfully',
  });
};

const reprocessRedditKarmaBuilder = async (
  req: NextApiRequest,
  res: NextApiResponse,
  automationId: AutomationId
) => {
  const { subreddit } = await redditKarmaBuilderTriggerSchema.validate(req.body, validationOptions);

  // Cancel existing reddit karma builder workflow before retriggering
  const cancelResult = await WorkflowManagementService.cancelRedditMonitoringWorkflow(automationId);

  if (cancelResult.type === 'success') {
    log.info('Cancelled existing reddit karma builder workflow before reprocess', {
      automationId,
      cancelledWorkflowId: cancelResult.data.cancelledWorkflowId,
    });
  }

  await upstashWorkflowClient.trigger({
    url: `${getAppUrl()}/api/automations/${automationId}/reddit-karma-builder`,
    body: { subreddit },
    retries: 3,
  });

  log.info('Reddit karma builder workflow reprocessed', { automationId, subreddit });

  return res.status(200).json({
    type: responseTypes.SUCCESS,
    message: 'Reddit karma builder workflow reprocessed successfully',
  });
};

/**
 * Re-runs one of an automation's workflows. No UI calls it: use it to restart a
 * run that failed. Any signed-in user may call it for automations in projects
 * they can access.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    log.warn('Method not allowed', { method: req.method });

    res.setHeader('Allow', ['POST']);
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  // Each run calls the AI models of the automation's nodes
  if (!(await enforceAiRateLimit(res, user.id))) {
    return undefined;
  }

  try {
    const { id } = await querySchema.validate(req.query, validationOptions);
    const { workflowType } = await workflowTypeSchema.validate(req.body, validationOptions);

    const access = await checkAutomationAccess({ userId: user.id as UserId, automationId: id });

    if (access.type !== 'success') {
      log.warn('Automation access denied', { userId: user.id, automationId: id });

      return sendAccessError(res, access);
    }

    const automationId = access.automation.id;

    switch (workflowType) {
      case 'mention_trigger':
        return await reprocessMentionTrigger(req, res, automationId);

      case 'reddit_karma_builder':
        return await reprocessRedditKarmaBuilder(req, res, automationId);

      default:
        return assertNever(workflowType);
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      log.warn('Validation error', { error: error.message });

      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.message,
      });
    }

    log.error('Error reprocessing workflow', { error });

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to reprocess workflow',
    });
  }
}
