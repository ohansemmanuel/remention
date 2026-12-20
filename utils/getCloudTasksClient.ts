import { CloudTasksClient, protos } from '@google-cloud/tasks';

import { getGCPConfig } from '@app/constants/gcp';

import { getGCPAuthClient } from './getGCPAuthClient';
import { QStashTasksClient } from './QStashTasksClient';
import { CloudTasksLocalClient } from './CloudTasksLocalClient';

type TasksClient = {
  queuePath: (project: string, location: string, queue: string) => string;
  createTask: (request: protos.google.cloud.tasks.v2.ICreateTaskRequest) => Promise<unknown>;
};

/**
 * Picks where login tracking tasks go (every other background job is an Upstash
 * Workflow job, see `utils/enqueueJob.ts`):
 * - Google Cloud Tasks, on Vercel with the optional `cloudTasks` feature configured
 * - Direct HTTP calls in local development. Cloud Tasks is not supported by the
 *   Firebase Emulator Suite (https://github.com/firebase/firebase-tools/issues/4884)
 * - QStash (a core service) everywhere else, e.g. self-hosted production
 */
export const createTasksClient = (): TasksClient => {
  const emulatorMode = !!process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const gcpConfig = getGCPConfig();

  if (process.env.VERCEL && gcpConfig) {
    return new CloudTasksClient({
      projectId: gcpConfig.projectId,
      authClient: emulatorMode ? undefined : getGCPAuthClient(gcpConfig),
    });
  }

  if (emulatorMode || process.env.NODE_ENV !== 'production') {
    return new CloudTasksLocalClient();
  }

  return new QStashTasksClient();
};
