import { Logger } from 'tslog';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { convertToRequest } from '@app/utils/convertToRequest';
import { isMissingRequiredQStashSigningKeys } from '@app/utils/qstashSignature';

const log = new Logger({ name: 'workflow-api-handler' });

type UpstashPostHandler = (req: Request) => Promise<Response>;

/**
 * Adapts an Upstash Workflow `serve`/`serveMany` POST handler to a Next.js API route.
 * The workflow SDK verifies the QStash signature when the signing keys are set;
 * when they're missing outside local development the request is refused instead
 * of running unverified.
 */
export const createWorkflowApiHandler =
  (upstashPostHandler: UpstashPostHandler) => async (req: NextApiRequest, res: NextApiResponse) => {
    if (req.method !== 'POST') {
      log.warn('Method not allowed', { method: req.method });

      res.setHeader('Allow', ['POST']);
      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
    }

    if (isMissingRequiredQStashSigningKeys()) {
      return res.status(500).json({
        type: responseTypes.INTERNAL_ERROR,
        message: 'Workflow signing keys are not configured.',
      });
    }

    try {
      const upstashResponse = await upstashPostHandler(convertToRequest(req));

      res.status(upstashResponse.status);

      upstashResponse.headers.forEach((value, key) => {
        if (key.toLowerCase() !== 'transfer-encoding') {
          res.setHeader(key, value);
        }
      });

      const bodyText = await upstashResponse.text();

      try {
        return res.json(JSON.parse(bodyText));
      } catch {
        return res.json({ data: bodyText });
      }
    } catch (error) {
      log.error('Error processing Upstash workflow POST request', error);

      return res.status(500).json({
        type: responseTypes.INTERNAL_ERROR,
        message: 'Failed to handle workflow request.',
      });
    }
  };
