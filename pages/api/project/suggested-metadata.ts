import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { enforceAiRateLimit } from '@app/utils/aiRequestLimits';
import { ProjectService } from '@app/domains/Project/Project.service';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';

const allowedMethods = ['GET'];
const log = new Logger({ name: 'suggested-metadata' });

initializeFirebaseAdmin();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowedMethods.includes(req.method || '')) {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  // Each call fetches the page through Exa and runs two AI calls
  if (!(await enforceAiRateLimit(res, user.id))) {
    return undefined;
  }

  const { url, name } = req.query;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({
      type: responseTypes.BAD_REQUEST,
      message: 'URL is required',
    });
  }

  if (!name || typeof name !== 'string') {
    return res.status(400).json({
      type: responseTypes.BAD_REQUEST,
      message: 'Name is required',
    });
  }

  try {
    // Decode the URL parameter since it comes encoded from the client
    const decodedUrl = decodeURIComponent(url);
    const decodedName = decodeURIComponent(name);

    const metadata = await ProjectService.getSuggestedMetadata({
      url: decodedUrl,
      name: decodedName,
    });

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: metadata,
    });
  } catch (error) {
    log.error(error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Something went wrong fetching project metadata',
    });
  }
}
