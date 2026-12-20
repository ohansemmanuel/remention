import { Logger } from 'tslog';
import { object, string, ValidationError } from 'yup';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { UserService } from '@app/domains/User/User.service';
import { UserId } from '@app/domains/User/User.types/UserId';
import { getUrlFriendlyString } from '@app/utils/getUrlFriendlyString';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { resolveSignupAccess } from '@app/utils/signupGate';
import { LTDRedemptionService } from '@app/domains/Workspace/Workspace.service/LTDRedemptionService';
import { getDefaultWorkspaceName } from '@app/domains/Workspace/Workspace.utils/getDefaultWorkspaceName';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { createLTDSubscriptionFromRedemptionCode } from '@app/domains/Workspace/Workspace.utils/LTDSubscriptionUtils';

import { claimFirstAccount, releaseFirstAccountClaim } from '@app/utils/firstAccountClaim';

const allowedMethods = ['POST'];
const log = new Logger({ name: 'signup' });

const createUserSchema = object({
  email: string().email().required('Email is required'),
  fullName: string().required('Full name is required'),
  password: string().required('Password is required'),
  inviteCode: string().optional(),
  redemptionCode: string().optional(),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowedMethods.includes(req.method || '')) {
    log.error('Method not allowed', { method: req.method });
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (process.env.NODE_ENV === 'development' && !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return res.status(400).json({
      message: 'Please do not call the production auth service. set up your local emulator',
    });
  }

  // Set when this request claimed the instance's first (owner) account, to undo on failure
  let claimedFirstAccountEmail: string | null = null;

  const releaseClaimOnFailure = async () => {
    if (claimedFirstAccountEmail) {
      await releaseFirstAccountClaim(claimedFirstAccountEmail);
    }
  };

  try {
    const validatedBody = await createUserSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    if (validatedBody.inviteCode) {
      const workspaceResult = await WorkspaceService.getWorkspaceByInviteCode(
        validatedBody.inviteCode
      );

      switch (workspaceResult.type) {
        case 'success': {
          // TODO: Additional check to see if the user is already a member of the workspace and return 200 if so

          /**
           * Do not create a new workspace for the user
           * Rather add them to the workspace with the invite code
           */
          const user = await UserService.createNewUser(validatedBody);

          const workspaceMemberResult = await WorkspaceMemberService.addMember({
            name: validatedBody.fullName,
            email: validatedBody.email,
            userId: user.uid as UserId,
            avatar: user.photoURL || null,
            workspaceId: workspaceResult.workspace.id,
            role: 'member', // TODO: make dynamic based on invite code (fetch details of a specific invite)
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

    // Invited users (above) may sign up whatever their email; everyone else must pass the sign-up gate
    const signupAccess = await resolveSignupAccess({
      email: validatedBody.email,
      claimFirstAccount,
    });

    if (signupAccess.type === 'blocked') {
      return res.status(403).json({
        type: responseTypes.SIGNUP_NOT_ALLOWED,
        message: signupAccess.message,
      });
    }

    if (signupAccess.isFirstAccount) {
      claimedFirstAccountEmail = validatedBody.email;
    }

    // Handle redemption code if provided
    let ltdSubscription = null;

    if (validatedBody.redemptionCode) {
      const redemptionResult = await LTDRedemptionService.useRedemptionCode(
        validatedBody.redemptionCode,
        validatedBody.email
      );

      switch (redemptionResult.type) {
        case 'error':
          await releaseClaimOnFailure();
          return res.status(400).json({
            type: responseTypes.BAD_REQUEST,
            message: redemptionResult.message,
          });

        case 'success':
          ltdSubscription = createLTDSubscriptionFromRedemptionCode(
            redemptionResult.redemptionCode
          );

          break;

        default:
          return assertNever(redemptionResult);
      }
    }

    const user = await UserService.createNewUser(validatedBody);

    const workspaceName = getDefaultWorkspaceName(validatedBody.fullName);

    const workspaceResult = await WorkspaceService.createNewWorkspace({
      name: workspaceName,
      slug: getUrlFriendlyString(validatedBody.fullName),
      logo: null,
      creatingUser: {
        id: user.uid as UserId,
        email: validatedBody.email,
        name: validatedBody.fullName,
      },
      subscription: ltdSubscription || undefined,
    });

    log.info('workspaceResult', workspaceResult);

    switch (workspaceResult.type) {
      case 'success':
        if (ltdSubscription) {
          log.info('LTD subscription created for user', {
            userEmail: validatedBody.email,
            tier: ltdSubscription.type === 'PAID_TIER' ? ltdSubscription.tier : 'unknown',
          });
        }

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
      message: 'Something went wrong creating your account',
    });
  }
}
