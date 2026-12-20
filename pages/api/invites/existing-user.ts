import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { object, string, ValidationError } from 'yup';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { UserService } from '@app/domains/User/User.service';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import {
  getBearerTokenUser,
  validateSecretRequestWithoutWorkspace,
} from '@app/middleware/validateSecretRequest';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';

const log = new Logger({ name: 'existing-user-invite' });

const schema = object({
  inviteCode: string().trim().required('Invite code is required'),
});

/**
 * Adds the signed-in user to the workspace behind an invite code.
 * The invite code admits the user even when sign-up is restricted (ALLOWED_SIGNUP_EMAILS),
 * so this route doesn't require an existing workspace membership.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // A Bearer token (the account the client just signed in to) wins over the session
  // cookie, which may still name another account. An invalid token is not retried as
  // the cookie user.
  const authUser = req.headers.authorization
    ? await getBearerTokenUser(req)
    : await runMiddleware<User>(req, res, validateSecretRequestWithoutWorkspace);

  if (!authUser?.id) {
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Sign in to accept this invite',
    });
  }

  try {
    const validatedBody = await schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    const userId = authUser.id as UserId;
    const user = await UserService.getUserByUid(userId);

    if (!user) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'No account found',
      });
    }

    const workspaceResult = await WorkspaceService.getWorkspaceByInviteCode(
      validatedBody.inviteCode
    );

    switch (workspaceResult.type) {
      case 'success': {
        const memberships = await WorkspaceMemberService.getWorkspaceMemberships(userId);
        const isAlreadyMember = memberships.some(
          (membership) => membership.workspaceId === workspaceResult.workspace.id
        );

        if (isAlreadyMember) {
          return res.status(200).json({
            type: responseTypes.SUCCESS,
            message: 'Already a workspace member',
          });
        }

        // A Google account may have been created just now to accept the invite. Only
        // fills in what's missing: an existing account's usage and activation are kept.
        await UserService.initializeUser(userId);

        const workspaceMemberResult = await WorkspaceMemberService.addMember({
          name: user.displayName || '',
          email: user.email || '',
          userId,
          avatar: user.photoURL || null,
          workspaceId: workspaceResult.workspace.id,
          role: 'member',
        });

        switch (workspaceMemberResult.type) {
          case 'success':
            return res.status(200).json({
              type: responseTypes.SUCCESS,
              message: 'Added to workspace successfully',
            });

          case 'workspace_user_limit_reached':
            return res.status(400).json({
              type: responseTypes.USER_WORKSPACE_LIMIT_REACHED,
              message: 'Workspace team limit reached. Contact workspace owner',
            });

          default:
            return assertNever(workspaceMemberResult);
        }
      }

      case 'not_found':
        return res.status(400).json({
          type: responseTypes.BAD_REQUEST,
          message: 'Invalid invite code',
        });

      default:
        return assertNever(workspaceResult);
    }
  } catch (error) {
    if (error instanceof ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.errors.join(', '),
      });
    }

    log.error(error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Something went wrong processing your request',
    });
  }
}
