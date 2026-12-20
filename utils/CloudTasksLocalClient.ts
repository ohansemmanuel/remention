import axios, { AxiosError } from 'axios';
import { protos } from '@google-cloud/tasks';

const log = (message: string, data?: unknown) => {
  if (data) {
    // eslint-disable-next-line no-console
    console.log(`====== [CloudTasksLocalClient] ====== ${message}`, data);
  } else {
    // eslint-disable-next-line no-console
    console.log(`====== [CloudTasksLocalClient] ====== ${message}`);
  }
};

/**
 * Local development stand-in for Cloud Tasks: sends the task's HTTP request straight
 * to its handler, without a queue.
 */
export class CloudTasksLocalClient {
  queuePath(project: string, location: string, queue: string) {
    return `projects/${project}/locations/${location}/queues/${queue}`;
  }

  async createTask(request?: protos.google.cloud.tasks.v2.ICreateTaskRequest) {
    log('Invoked');

    if (!request) {
      log('Error: createTask invoked without request');

      return Promise.resolve();
    }

    const httpRequest = request.task?.httpRequest;

    if (!httpRequest) {
      log('Error - createTask invoked without httpRequest');

      return Promise.resolve();
    }

    const { url, httpMethod, body, headers } = httpRequest;

    if (httpMethod === 'HTTP_METHOD_UNSPECIFIED' || !httpMethod) {
      log('Error: createTask invoked without httpMethod');

      return Promise.resolve();
    }

    if (!url) {
      log('Error: createTask invoked without url');

      return Promise.resolve();
    }

    if (!body || typeof body !== 'string') {
      log('Error: createTask invoked without body');

      return Promise.resolve();
    }

    if (!headers) {
      log('Error: createTask invoked without headers');

      return Promise.resolve();
    }

    try {
      const response = await axios({
        method: httpMethod.toString().toLowerCase(),
        url,
        data: Buffer.from(body, 'base64').toString('ascii'),
        headers,
      });

      log('Response summary', {
        data: response.data,
        status: response.status,
        statusText: response.statusText,
      });

      return response;
    } catch (error) {
      if (error instanceof AxiosError) {
        if (error.response) {
          // The request was made and the server responded with a status code
          // that falls out of the range of 2xx
          log('Error data:', error.response.data);
          log('Error status:', error.response.status);
        } else if (error.request) {
          // The request was made but no response was received
          // `error.request` is an instance of XMLHttpRequest in the browser and an instance of
          // http.ClientRequest in node.js
          log('Error request:', error.request);
        } else {
          // Something happened in setting up the request that triggered an Error
          log('Error message:', error.message);
        }
        log('Error config:', error.config);
      }
      return null;
    }
  }
}
