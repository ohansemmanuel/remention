import * as yup from 'yup';
import { Logger } from 'tslog';
import { Client } from '@upstash/workflow';
import { NextApiRequest, NextApiResponse } from 'next';

import { getAppUrl } from '@app/constants/app';
import { responseTypes } from '@app/constants/server';
import { checkBasicAuth } from '@app/utils/checkBasicAuth';

const log = new Logger({ name: 'manage-x-post-workflow' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const BASE_API_ENDPOINT = getAppUrl();
const X_REPLY_EXECUTION_WORKFLOW_URL = `${BASE_API_ENDPOINT}/api/app-workflows/x-reply-execution`;

type XWorkflowAdminAction = 'cancel' | 'retrigger' | 'cancel_and_retrigger';

type XWorkflowTriggerPayload = {
  content: string;
  projectId: string;
  workspaceId: string;
  replyToTweetId: string;
  platformUserId: string;
};

const xWorkflowAdminActions: XWorkflowAdminAction[] = [
  'cancel',
  'retrigger',
  'cancel_and_retrigger',
];

const actionLookupSchema = yup.object({
  action: yup
    .mixed<XWorkflowAdminAction>()
    .oneOf(xWorkflowAdminActions, 'action must be one of: cancel, retrigger, cancel_and_retrigger')
    .required('action is required'),
});

const xWorkflowTriggerPayloadFields = {
  content: yup.string().required('content is required'),
  projectId: yup.string().required('projectId is required'),
  workspaceId: yup.string().required('workspaceId is required'),
  replyToTweetId: yup.string().required('replyToTweetId is required'),
  platformUserId: yup.string().required('platformUserId is required'),
};

const cancelRequestSchema = yup.object({
  action: yup
    .mixed<'cancel'>()
    .oneOf(['cancel'], 'action must be cancel')
    .required('action is required'),
  workflowRunId: yup.string().required('workflowRunId is required'),
});

const retriggerRequestSchema = yup.object({
  action: yup
    .mixed<'retrigger'>()
    .oneOf(['retrigger'], 'action must be retrigger')
    .required('action is required'),
  ...xWorkflowTriggerPayloadFields,
});

const cancelAndRetriggerRequestSchema = yup.object({
  action: yup
    .mixed<'cancel_and_retrigger'>()
    .oneOf(['cancel_and_retrigger'], 'action must be cancel_and_retrigger')
    .required('action is required'),
  workflowRunId: yup.string().required('workflowRunId is required'),
  ...xWorkflowTriggerPayloadFields,
});

type CancelRequestBody = yup.InferType<typeof cancelRequestSchema>;
type RetriggerRequestBody = yup.InferType<typeof retriggerRequestSchema>;
type CancelAndRetriggerRequestBody = yup.InferType<typeof cancelAndRetriggerRequestSchema>;
type XWorkflowAdminRequestBody =
  | CancelRequestBody
  | RetriggerRequestBody
  | CancelAndRetriggerRequestBody;

type TriggerResult = {
  workflowRunId: string;
  workflowUrl: string;
  warnings: string[];
};

type CancelResult = {
  cancelledWorkflowRunId: string;
};

function getTriggerPayload(
  body: RetriggerRequestBody | CancelAndRetriggerRequestBody
): XWorkflowTriggerPayload {
  return {
    content: body.content,
    projectId: body.projectId,
    workspaceId: body.workspaceId,
    replyToTweetId: body.replyToTweetId,
    platformUserId: body.platformUserId,
  };
}

async function validateBody(body: unknown): Promise<XWorkflowAdminRequestBody> {
  const { action } = await actionLookupSchema.validate(body, {
    abortEarly: false,
  });

  switch (action) {
    case 'cancel':
      return cancelRequestSchema.validate(body, {
        abortEarly: false,
      });

    case 'retrigger':
      return retriggerRequestSchema.validate(body, {
        abortEarly: false,
      });

    case 'cancel_and_retrigger':
      return cancelAndRetriggerRequestSchema.validate(body, {
        abortEarly: false,
      });
  }

  throw new Error('Unsupported action');
}

async function cancelWorkflow(workflowRunId: string): Promise<CancelResult> {
  log.info('Cancelling X workflow run', { workflowRunId });

  await upstashWorkflowClient.cancel({
    ids: [workflowRunId],
  });

  return {
    cancelledWorkflowRunId: workflowRunId,
  };
}

async function triggerWorkflow(
  body: RetriggerRequestBody | CancelAndRetriggerRequestBody
): Promise<TriggerResult> {
  const workflowUrl = X_REPLY_EXECUTION_WORKFLOW_URL;
  const payload = getTriggerPayload(body);

  log.info('Triggering X workflow via admin script', {
    triggerTarget: 'execution',
    workflowUrl,
    payload: {
      ...payload,
      contentLength: payload.content.length,
      content: undefined,
    },
  });

  const result = await upstashWorkflowClient.trigger({
    url: workflowUrl,
    body: payload,
    retries: 3,
  });

  return {
    workflowRunId: result.workflowRunId,
    workflowUrl,
    warnings: [],
  };
}

async function post(req: NextApiRequest, res: NextApiResponse) {
  if (!checkBasicAuth(req)) {
    log.warn('Unauthorized manage-x-post-workflow request');
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  if (!process.env.QSTASH_TOKEN) {
    log.error('QSTASH_TOKEN is not configured');
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'QSTASH_TOKEN is not configured',
    });
  }

  try {
    const validatedBody = await validateBody(req.body);

    if (validatedBody.action === 'cancel') {
      const cancelResult = await cancelWorkflow(validatedBody.workflowRunId);

      return res.status(200).json({
        type: responseTypes.SUCCESS,
        message: 'Workflow cancelled successfully',
        data: cancelResult,
      });
    }

    if (validatedBody.action === 'retrigger') {
      const triggerResult = await triggerWorkflow(validatedBody);

      return res.status(200).json({
        type: responseTypes.SUCCESS,
        message: 'Workflow retriggered successfully',
        data: triggerResult,
      });
    }

    const cancelResult = await cancelWorkflow(validatedBody.workflowRunId);
    const triggerResult = await triggerWorkflow(validatedBody);

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Workflow cancelled and retriggered successfully',
      data: {
        cancel: cancelResult,
        retrigger: triggerResult,
      },
    });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      log.warn('Invalid manage-x-post-workflow request body', {
        errors: error.errors,
      });

      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.errors.join(', '),
      });
    }

    log.error('Failed to manage X post workflow', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to manage X post workflow',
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
