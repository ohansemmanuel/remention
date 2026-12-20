import { Logger } from 'tslog';
import { Client } from '@upstash/workflow';

import { getAppUrl } from '@app/constants/app';
import { getDelaySeconds } from '@app/utils/getDelaySeconds';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

const log = new Logger({ name: 'XService' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const API_ENDPOINT = getAppUrl();

export class XService {
  /**
   * Queues a reply to be posted to X via QStash with rate limiting
   */
  async queueReply(params: {
    replyToTweetId: string;
    content: string;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
    platformUserId: string;
    scheduleTime?: number; // unix timestamp in seconds
  }) {
    log.info('Triggering X workflow', {
      platformUserId: params.platformUserId,
      replyToTweetId: params.replyToTweetId,
      contentLength: params.content.length,
    });

    try {
      await upstashWorkflowClient.trigger({
        url: `${API_ENDPOINT}/api/app-workflows/x-reply-execution`,
        body: {
          content: params.content,
          projectId: params.projectId,
          workspaceId: params.workspaceId,
          replyToTweetId: params.replyToTweetId,
          platformUserId: params.platformUserId,
          testRun: false, // Always false since test runs are handled at API level
        },
        retries: 3,
        delay: getDelaySeconds(params.scheduleTime),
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
