import { Logger } from 'tslog';
import { getAuth } from 'firebase-admin/auth';
import { NextApiRequest, NextApiResponse } from 'next';
import { object, string, ValidationError } from 'yup';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { UserService } from '@app/domains/User/User.service';
import { UserId } from '@app/domains/User/User.types/UserId';
import { getUrlFriendlyString } from '@app/utils/getUrlFriendlyString';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { LTDRedemptionService } from '@app/domains/Workspace/Workspace.service/LTDRedemptionService';
import { getDefaultWorkspaceName } from '@app/domains/Workspace/Workspace.utils/getDefaultWorkspaceName';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { createLTDSubscriptionFromRedemptionCode } from '@app/domains/Workspace/Workspace.utils/LTDSubscriptionUtils';

import { resolveSignupAccess } from '@app/utils/signupGate';
import { claimFirstAccount, releaseFirstAccountClaim } from '@app/utils/firstAccountClaim';

initializeFirebaseAdmin();

const log = new Logger({ name: 'google-auth-complete' });
const allowedMethods = ['POST'];

/**
 * Google popup sign-in creates the Firebase Auth account in the browser before
 * this route runs. When the email isn't allowed to sign up (see
 * `utils/signupGate.ts`), the account is deleted again (if it was created just
 * now) so it can't be used, and the client signs out. Allowlisted sign-up also
 * requires a verified email so an unverified account can't claim an
 * allowlisted address.
 */
const NEW_ACCOUNT_MAX_AGE_MS = 10 * 60 * 1000;

type GetGoogleSignupDecisionParams = {
  email: string;
  userId: UserId;
  creationTime: string;
  isEmailVerified: boolean;
};

const getGoogleSignupDecision = async ({
  email,
  userId,
  creationTime,
  isEmailVerified,
}: GetGoogleSignupDecisionParams) => {
  const signupAccess = await resolveSignupAccess({ email, isEmailVerified, claimFirstAccount });

  if (signupAccess.type === 'allowed') {
    return { type: 'allowed' as const, isFirstAccount: signupAccess.isFirstAccount };
  }

  log.warn('Google sign-up blocked', { userId });

  const accountAgeMs = Date.now() - new Date(creationTime).getTime();

  if (accountAgeMs < NEW_ACCOUNT_MAX_AGE_MS) {
    try {
      await getAuth().deleteUser(userId);
    } catch (error) {
      log.error('Failed to delete blocked Google account', { userId, error });
    }
  }

  return {
    type: 'blocked' as const,
    body: {
      type: responseTypes.SIGNUP_NOT_ALLOWED,
      message: signupAccess.message,
    },
  };
};

const completeSchema = object({
  inviteCode: string().optional(),
  redemptionCode: string().optional(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowedMethods.includes(req.method || '')) {
    return res
      .status(405)
      .json({ type: responseTypes.UNSUPPORTED_METHOD, message: 'Method not allowed' });
  }

  const authHeader = req.headers.authorization;

  // Set when this request claimed the instance's first (owner) account, to undo on failure
  let claimedFirstAccountEmail: string | null = null;

  const releaseClaimOnFailure = async () => {
    if (claimedFirstAccountEmail) {
      await releaseFirstAccountClaim(claimedFirstAccountEmail);
    }
  };

  if (!authHeader) {
    return res
      .status(401)
      .json({ type: responseTypes.NO_AUTH, message: 'Missing Authorization header' });
  }

  try {
    const token = authHeader.replace(/^Bearer /, '');
    const decodedToken = await getAuth().verifyIdToken(token);

    if (!decodedToken.uid) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized user',
      });
    }

    const validatedBody = await completeSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    const userId = decodedToken.uid as UserId;
    const userRecord = await UserService.getUserByUid(userId);

    if (!userRecord || !userRecord.email) {
      return res.status(404).json({
        type: responseTypes.NOT_FOUND,
        message: 'User not found',
      });
    }

    const { email } = userRecord;
    const tokenName = (decodedToken as { name?: string }).name;
    const fullName = userRecord.displayName || tokenName || email.split('@')[0];
    const avatar = userRecord.photoURL || null;

    const inviteCode = validatedBody.inviteCode?.trim();

    if (inviteCode) {
      const workspaceResult = await WorkspaceService.getWorkspaceByInviteCode(inviteCode);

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

          await UserService.initializeUser(userId);

          const workspaceMemberResult = await WorkspaceMemberService.addMember({
            email,
            userId,
            avatar,
            role: 'member',
            name: fullName,
            workspaceId: workspaceResult.workspace.id,
          });

          switch (workspaceMemberResult.type) {
            case 'success':
              return res.status(200).json({
                type: responseTypes.SUCCESS,
                message: 'Account created successfully',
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
    }

    const existingWorkspaces = await WorkspaceService.getUserWorkspaces(userId);

    if (existingWorkspaces.length > 0) {
      return res.status(200).json({
        type: responseTypes.SUCCESS,
        message: 'User already onboarded. Sign in instead',
      });
    }

    const signupDecision = await getGoogleSignupDecision({
      email,
      userId,
      isEmailVerified: userRecord.emailVerified,
      creationTime: userRecord.metadata.creationTime,
    });

    if (signupDecision.type === 'blocked') {
      return res.status(403).json(signupDecision.body);
    }

    if (signupDecision.isFirstAccount) {
      claimedFirstAccountEmail = email;
    }

    let ltdSubscription = null;

    if (validatedBody.redemptionCode) {
      const redemptionResult = await LTDRedemptionService.useRedemptionCode(
        validatedBody.redemptionCode,
        email
      );

      switch (redemptionResult.type) {
        case 'error':
          await releaseClaimOnFailure();
          return res.status(400).json({
            type: responseTypes.BAD_REQUEST,
            message: redemptionResult.message,
          });

        case 'success': {
          ltdSubscription = createLTDSubscriptionFromRedemptionCode(
            redemptionResult.redemptionCode
          );

          break;
        }

        default:
          return assertNever(redemptionResult);
      }
    }

    const workspaceName = getDefaultWorkspaceName(fullName);

    await UserService.initializeUser(userId);

    const workspaceResult = await WorkspaceService.createNewWorkspace({
      name: workspaceName,
      slug: getUrlFriendlyString(fullName),
      logo: null,
      creatingUser: {
        id: userId,
        email,
        name: fullName,
      },
      subscription: ltdSubscription || undefined,
    });

    log.info('workspaceResult', workspaceResult);

    switch (workspaceResult.type) {
      case 'success':
        return res.status(200).json({
          type: responseTypes.SUCCESS,
          message: 'Account created successfully',
        });

      case 'user_workspace_limit_reached':
        await releaseClaimOnFailure();
        return res.status(400).json({
          type: responseTypes.USER_WORKSPACE_LIMIT_REACHED,
          message: 'You have reached the maximum number of workspaces allowed',
        });

      case 'error':
        await releaseClaimOnFailure();
        return res.status(500).json({
          type: responseTypes.INTERNAL_ERROR,
          message: workspaceResult.message,
        });

      default:
        return assertNever(workspaceResult);
    }
  } catch (error) {
    log.error(error);
    await releaseClaimOnFailure();

    if (error instanceof ValidationError) {
      return res.status(400).json({ type: responseTypes.BAD_REQUEST, message: error.message });
    }

    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Something went wrong completing your sign in',
    });
  }
}
