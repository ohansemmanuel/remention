import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';

// Slack will send an HTTP POST request with information to this URL when users interact with a shortcut or interactive component. This URL must use the "https" protocol.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }
  return res.status(200).json({
    message: 'Workflow triggered',
  });
}
