import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { enforceAiRateLimit } from '@app/utils/aiRequestLimits';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { KeywordMentionTriggerData } from '@app/domains/Automations/Automation.types/Workflow';
import { ProcessedNodeOutputs } from '@app/domains/Automations/Automation.types/ProcessedNodeOutputs';
import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';
import { NodeProcessorService } from '@app/domains/Automations/Automation.service/NodeProcessorService';
import { checkAutomationAccess } from '@app/domains/Automations/Automation.utils/checkAutomationAccess';
import { isRedditKarmaBuilder } from '@app/domains/Automations/Automation.utils/templates/isRedditKarmaBuilder';

const nodeProcessorService = new NodeProcessorService();
const log = new Logger({ name: 'automation-testrun' });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id: automationId } = req.query;

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user || !user.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  if (req.method !== 'POST') {
    log.warn('Method not allowed', { method: req.method });
    res.setHeader('Allow', ['POST']);

    return res
      .status(405)
      .json({ type: responseTypes.UNSUPPORTED_METHOD, message: 'Method not allowed' });
  }

  // Test runs call the node's AI model (and media analysis) directly
  if (!(await enforceAiRateLimit(res, user.id))) {
    return undefined;
  }

  if (!automationId || typeof automationId !== 'string') {
    return res.status(400).json({
      type: responseTypes.BAD_REQUEST,
      message: 'Automation ID is missing or invalid.',
    });
  }

  let parsedBody: {
    node: AutomationCanvasNode;
    inputs: ProcessedNodeOutputs[];
    triggerUrl: string | null;
    triggerData: KeywordMentionTriggerData;
  };

  log.info('Received test run request', { body: req.body });

  /**
   * Very basic validation
   */
  try {
    parsedBody = req.body as {
      node: AutomationCanvasNode;
      inputs: ProcessedNodeOutputs[];
      triggerUrl: string | null;
      triggerData: KeywordMentionTriggerData;
    };

    if (!parsedBody.node || typeof parsedBody.node !== 'object') {
      throw new Error('Invalid node data in request body');
    }

    if (!parsedBody.inputs || !Array.isArray(parsedBody.inputs)) {
      throw new Error('Invalid inputs data in request body');
    }

    if (
      parsedBody.node.type !== 'trigger' &&
      (!parsedBody.triggerData || typeof parsedBody.triggerData !== 'object')
    ) {
      throw new Error('Invalid trigger data in request body');
    }
  } catch (error) {
    return res.status(400).json({
      type: responseTypes.BAD_REQUEST,
      message: error instanceof Error ? error.message : 'Invalid request body.',
    });
  }

  const { node, inputs, triggerData } = parsedBody;

  try {
    const access = await checkAutomationAccess({ automationId, userId: user.id as UserId });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    const { automation } = access;
    const { projectId, workspaceId } = automation;

    let result: ProcessedNodeOutputs;

    switch (node.type) {
      case 'trigger':
        result = await nodeProcessorService.testRunTrigger(node, projectId);
        break;

      case 'action':
        /**
         * NB: triggerUrl should be set and sent during client node processing
         */
        result = await nodeProcessorService.processAction(node, inputs, {
          projectId,
          workspaceId,
          triggerData,
          testRun: true,
          automationId: automation.id,
          isRedditKarmaBuilderWorkflow: isRedditKarmaBuilder(automation),
        });
        break;

      default:
        return assertNever(node);
    }

    return res.status(200).json(result);
  } catch (error) {
    log.error(`Error processing node ${node.id} for test run ${automationId}:`, {
      error,
      userId: user.id,
    });
    const message =
      error instanceof Error
        ? error.message
        : 'An unexpected error occurred during node processing.';
    return res.status(500).json({ type: responseTypes.INTERNAL_ERROR, message });
  }
}
