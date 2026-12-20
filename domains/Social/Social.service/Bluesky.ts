import { Logger } from 'tslog';
import { Client } from '@upstash/workflow';

import { getAppUrl } from '@app/constants/app';
import { getDelaySeconds } from '@app/utils/getDelaySeconds';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

const log = new Logger({ name: 'BlueskyService' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const API_ENDPOINT = getAppUrl();

export class BlueskyService {
  /**
   * Queues a reply to be posted to Bluesky via QStash with rate limiting
   */
  async queueReply(params: {
    replyToPostUri: string;
    content: string;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    platformUserId: string;
    scheduleTime?: number; // unix timestamp in seconds
    testRun?: boolean;
  }) {
    log.info('Creating Bluesky QStash workflow', {
      platformUserId: params.platformUserId,
      replyToPostUri: params.replyToPostUri,
      contentLength: params.content.length,
    });

    try {
      await upstashWorkflowClient.trigger({
        url: `${API_ENDPOINT}/api/app-workflows/bluesky-post`,
        body: {
          content: params.content,
          projectId: params.projectId,
          workspaceId: params.workspaceId,
          replyToPostUri: params.replyToPostUri,
          platformUserId: params.platformUserId,
        },
        retries: 3,
        delay: getDelaySeconds(params.scheduleTime),
        flowControl: {
          rate: 1, // 1 post per minute per user
          period: '1m',
          parallelism: 1, // Only 1 post at a time per user
          key: `bluesky-post-${params.platformUserId}`,
        },
      });

      return {
        type: 'success',
        data: {
          content: params.content,
        },
      } as const;
    } catch (error) {
      return {
        type: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      } as const;
    }
  }
}
