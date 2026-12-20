import { Logger } from 'tslog';
import { Client } from '@upstash/workflow';

import { getAppUrl } from '@app/constants/app';
import { getDelaySeconds } from '@app/utils/getDelaySeconds';
import { JobName, JobPayloads } from '@app/workflows/jobs/types';

const log = new Logger({ name: 'enqueue-job' });

const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

type EnqueueJobParams<Name extends JobName> = {
  job: Name;
  body: JobPayloads[Name];
  /**
   * Unix timestamp in seconds. The job runs right away when omitted or in the past.
   */
  scheduleTime?: number;
};

/**
 * Starts a background job (`pages/api/jobs/[...job].ts`) through Upstash Workflow.
 * QStash delivers it with retries and signs every request, which the job route verifies.
 * Never throws: failures are logged and returned.
 */
export const enqueueJob = async <Name extends JobName>({
  job,
  body,
  scheduleTime,
}: EnqueueJobParams<Name>) => {
  try {
    const { workflowRunId } = await upstashWorkflowClient.trigger({
      body,
      retries: 3,
      delay: getDelaySeconds(scheduleTime),
      url: `${getAppUrl()}/api/jobs/${job}`,
    });

    log.info('Job enqueued', { job, workflowRunId });

    return { type: 'success', workflowRunId } as const;
  } catch (error) {
    log.error('Could not enqueue job', { job, error });

    return {
      type: 'error',
      error: error instanceof Error ? error.message : 'Unknown error',
    } as const;
  }
};
