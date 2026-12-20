import axios from 'axios';
import { protos } from '@google-cloud/tasks';

import { validateEnv } from './validateEnv';

type CreateTaskRequest = protos.google.cloud.tasks.v2.ICreateTaskRequest;

const QSTASH_API_URL = process.env.QSTASH_URL || 'https://qstash.upstash.io';

const decodeBody = (body: string | Uint8Array | null | undefined) => {
  if (!body) {
    return undefined;
  }

  return typeof body === 'string'
    ? Buffer.from(body, 'base64').toString('utf8')
    : Buffer.from(body).toString('utf8');
};

/**
 * Stands in for Google Cloud Tasks (login tracking) when it is not configured (the optional
 * `cloudTasks` feature). Publishes the task's HTTP request through QStash,
 * a core service, so retries and `scheduleTime` keep working.
 * Same interface as the parts of `CloudTasksClient` the app uses.
 */
export class QStashTasksClient {
  queuePath(project: string, location: string, queue: string) {
    return `projects/${project}/locations/${location}/queues/${queue}`;
  }

  async createTask(request: CreateTaskRequest) {
    const httpRequest = request.task?.httpRequest;

    if (!httpRequest?.url) {
      throw new Error('QStashTasksClient: task has no httpRequest url');
    }

    const scheduleSeconds = request.task?.scheduleTime?.seconds;
    const method = typeof httpRequest.httpMethod === 'string' ? httpRequest.httpMethod : 'POST';

    const forwardedHeaders = Object.fromEntries(
      Object.entries(httpRequest.headers ?? {}).map(([name, value]) => [
        `Upstash-Forward-${name}`,
        value,
      ])
    );

    const response = await axios.post(
      `${QSTASH_API_URL}/v2/publish/${httpRequest.url}`,
      decodeBody(httpRequest.body),
      {
        headers: {
          ...forwardedHeaders,
          'Upstash-Method': method,
          'Content-Type': httpRequest.headers?.['Content-Type'] ?? 'application/json',
          Authorization: `Bearer ${validateEnv('QSTASH_TOKEN')}`,
          ...(scheduleSeconds ? { 'Upstash-Not-Before': String(scheduleSeconds) } : {}),
        },
      }
    );

    return response.data;
  }
}
