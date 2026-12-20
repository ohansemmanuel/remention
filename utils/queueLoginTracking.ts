import { google } from '@google-cloud/tasks/build/protos/protos';

import { getAppUrl } from '@app/constants/app';
import { validateEnv } from '@app/utils/validateEnv';
import { UserId } from '@app/domains/User/User.types/UserId';
import { createTasksClient } from '@app/utils/getCloudTasksClient';

const QUEUE_NAME = 'login-tracking';

const tasksClient = createTasksClient();

type QueueLoginTrackingParams = {
  userId: UserId;
  userEmail?: string;
  userDisplayName?: string;
  userAgent?: string;
  authToken: string; // Firebase auth token for the internal API call
};

export const queueLoginTracking = async (params: QueueLoginTrackingParams) => {
  try {
    const queuePath: string = tasksClient.queuePath(
      validateEnv('NEXT_PUBLIC_FIREBASE_PROJECT_ID'),
      'us-central1',
      QUEUE_NAME
    );

    const payload = {
      userId: params.userId,
      userAgent: params.userAgent,
      userEmail: params.userEmail,
      userDisplayName: params.userDisplayName,
    };

    const handlerUrl = `${getAppUrl()}/api/__tracking__/login`;

    const task: google.cloud.tasks.v2.ITask = {
      httpRequest: {
        url: handlerUrl,
        httpMethod: 'POST',
        body: Buffer.from(JSON.stringify(payload)).toString('base64'),
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.authToken}`,
        },
      },
    };

    await tasksClient.createTask({ parent: queuePath, task });

    console.log(`Queued login tracking task for user: ${params.userId}`);

    return { type: 'success' } as const;
  } catch (error) {
    console.error('CRITICAL ERROR: could not queue login tracking');
    console.error(error);

    return {
      type: 'error',
      error: error instanceof Error ? error.message : 'Unknown error',
    } as const;
  }
};
