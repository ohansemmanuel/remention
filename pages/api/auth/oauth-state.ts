import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { setBrowserNonceCookie } from '@app/domains/Social/Social.utils/oauthBrowserBinding';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';
import {
  OAuthStateService,
  OAUTH_STATE_PLATFORMS,
} from '@app/domains/Social/Social.service/OAuthStateService';

const log = new Logger({ name: 'oauth-state' });

const createOAuthStateSchema = yup.object({
  platform: yup
    .string()
    .oneOf(OAUTH_STATE_PLATFORMS, 'Unsupported platform')
    .required('Platform is required'),
  projectId: yup.string().required('Project ID is required'),
  workspaceId: yup.string().required('Workspace ID is required'),
});

/**
 * POST /api/auth/oauth-state
 * Issues the single-use OAuth `state` the client sends to X, Reddit, Slack or
 * Discord. The provider callback (`/api/auth/<platform>`) consumes it.
 * For X it also returns the S256 PKCE `codeChallenge`; the verifier stays server-side.
 * Also sets an HttpOnly cookie that binds the state to this browser.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  const user = await runMiddleware<User>(req, res, validateSecretRequest);

  if (!user?.id) {
    return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
  }

  try {
    const { platform, projectId, workspaceId } = await createOAuthStateSchema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    const userId = user.id as UserId;
    const access = await WorkspaceAccessService.checkProjectAccess({
      userId,
      projectId: projectId as ProjectId,
      workspaceId: workspaceId as WorkspaceId,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    const { state, codeChallenge, browserNonce } = await OAuthStateService.createState({
      userId,
      platform,
      projectId: access.project.id,
      workspaceId: access.project.workspaceId,
    });

    // Bind the state to this browser; the callback requires the same cookie
    setBrowserNonceCookie(req, res, platform, browserNonce);

    return res.status(200).json({ type: responseTypes.SUCCESS, data: { state, codeChallenge } });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.errors.join(', '),
      });
    }

    log.error('Failed to create OAuth state', error);

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
