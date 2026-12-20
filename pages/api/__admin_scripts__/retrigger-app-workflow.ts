import { z } from 'zod';
import { Logger } from 'tslog';
import { Client } from '@upstash/workflow';
import { NextApiRequest, NextApiResponse } from 'next';

import { getAppUrl } from '@app/constants/app';
import { responseTypes } from '@app/constants/server';
import { checkBasicAuth } from '@app/utils/checkBasicAuth';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';

const log = new Logger({ name: 'retrigger-app-workflow' });

const fetchAndProcessMentionsPayloadSchema = z.object({
  // name refers to the workflow name in the API endpoint
  workflowName: z.literal('process-mentions'),
  // required params for the workflow
  type: z.enum(['fetch_and_process_keyword_mentions', 'subsequent_keyword_task']),
  keywordId: z.string().min(1),
  projectId: z.string().min(1),
  workspaceId: z.string().min(1),
  platform: z.enum([
    'x',
    'bsky',
    'reddit',
    'threads',
    'linkedin',
    'facebook',
    'instagram',
    'tiktok',
  ]),
  // optional parameter to skip agents at work check
  skipAgentsAtWorkCheck: z.boolean().optional(),
});

// Discriminated union for all workflow payloads
const workflowPayloadSchema = z.discriminatedUnion('workflowName', [
  fetchAndProcessMentionsPayloadSchema,
]);

// type WorkflowPayload = z.infer<typeof workflowPayloadSchema>;

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Check basic auth
  if (!checkBasicAuth(req)) {
    log.warn('Unauthorized retrigger workflow request');
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  switch (req.method) {
    case 'POST':
      try {
        // Validate payload
        const validationResult = workflowPayloadSchema.safeParse(req.body);

        if (!validationResult.success) {
          log.error('Invalid workflow payload', {
            errors: validationResult.error.issues,
          });

          return res.status(400).json({
            type: responseTypes.BAD_REQUEST,
            message: 'Invalid workflow payload',
            errors: validationResult.error.issues,
          });
        }

        const payload = validationResult.data;

        // Check if agents are already working on this keyword for process-mentions workflow
        if (payload.workflowName === 'process-mentions' && !payload.skipAgentsAtWorkCheck) {
          const keywordResult = await KeywordService.getKeyword(payload.keywordId as KeywordId);

          if (keywordResult.type === 'not_found') {
            log.warn('Keyword not found for retrigger', { keywordId: payload.keywordId });
            return res.status(404).json({
              type: responseTypes.NOT_FOUND,
              message: 'Keyword not found',
            });
          }

          if (keywordResult.data.agentsAtWork) {
            log.info('Agents already working on keyword, skipping retrigger', {
              keywordId: payload.keywordId,
              agentsAtWork: keywordResult.data.agentsAtWork,
            });

            return res.status(200).json({
              type: responseTypes.SUCCESS,
              message: 'Agents already working on this keyword, retrigger skipped',
              data: {
                keywordId: payload.keywordId,
                agentsAtWork: keywordResult.data.agentsAtWork,
                skipped: true,
              },
            });
          }
        }

        // Build workflow URL
        const API_ENDPOINT = getAppUrl();

        const workflowUrl = `${API_ENDPOINT}/api/app-workflows/${payload.workflowName}`;

        // Trigger workflow
        log.info('Triggering workflow', {
          workflowName: payload.workflowName,
          workflowUrl,
          payload,
        });

        // Extract payload without workflowName for the actual workflow
        const { workflowName, skipAgentsAtWorkCheck, ...workflowPayload } = payload;

        const result = await upstashWorkflowClient.trigger({
          url: workflowUrl,
          body: workflowPayload,
          retries: 3,
        });

        log.info('Workflow triggered successfully', {
          workflowName: payload.workflowName,
          workflowRunId: result.workflowRunId,
        });

        return res.status(200).json({
          type: responseTypes.SUCCESS,
          message: 'Workflow triggered successfully',
          data: {
            workflowName: payload.workflowName,
            workflowRunId: result.workflowRunId,
            workflowUrl,
          },
        });
      } catch (error) {
        log.error('Error triggering workflow', error);

        return res.status(500).json({
          type: responseTypes.INTERNAL_ERROR,
          message: 'Failed to trigger workflow',
        });
      }

    default:
      log.warn('Method not allowed', { method: req.method });

      res.setHeader('Allow', ['POST']);
      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
}
