import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { queueMentionFetchAndProcessing } from '@app/utils/queueMentionFetchAndProcessing';

const log = new Logger({ name: 'workspace-update-api' });

const updateWorkspaceSchema = yup
  .object({
    name: yup.string().optional(),
    disabledPlatforms: yup.array(yup.string().oneOf(platforms.map((p) => p.type))).optional(),
  })
  .test(
    'at-least-one-field',
    'No fields to update',
    (value) => !!(value && (value.name || value.disabledPlatforms))
  );

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'PATCH') {
    return res.status(405).json({
      type: responseTypes.UNSUPPORTED_METHOD,
      message: 'Method not allowed',
    });
  }

  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const workspaceId = req.query.id as WorkspaceId;
    if (!workspaceId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Workspace ID is required',
      });
    }

    const validatedData = await updateWorkspaceSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    // Check if workspace exists and user is an admin
    const workspaceMembers = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);
    const currentUserMember = workspaceMembers.find((member) => member.userId === user.id);

    if (!currentUserMember) {
      log.warn('User attempted to update workspace name but is not a member', {
        workspaceId,
        userId: user.id,
      });

      return res.status(404).json({
        type: responseTypes.NOT_FOUND,
        message: 'Workspace not found or you do not have access to it',
      });
    }

    if (currentUserMember.role !== 'admin') {
      log.warn('Non-admin user attempted to update workspace name', {
        workspaceId,
        userId: user.id,
        userRole: currentUserMember.role,
      });

      return res.status(403).json({
        type: responseTypes.FORBIDDEN,
        message: 'Only workspace administrators can update the workspace name',
      });
    }

    if (validatedData.name) {
      log.info('Updating workspace name', {
        workspaceId,
        newName: validatedData.name,
        userId: user.id,
      });

      await WorkspaceService.updateWorkspaceName({
        workspaceId,
        name: validatedData.name,
        userId: user.id as UserId,
      });

      log.info('Workspace name updated successfully', {
        workspaceId,
        newName: validatedData.name,
      });
    }

    if (validatedData.disabledPlatforms) {
      const currentWorkspace = await WorkspaceService.getWorkspaceById(workspaceId);
      const previouslyDisabled = (currentWorkspace?.disabledPlatforms || []) as MentionPlatform[];
      const nextDisabled = validatedData.disabledPlatforms as MentionPlatform[];

      log.info('Updating workspace disabled platforms', {
        workspaceId,
        previouslyDisabled,
        nextDisabled,
        userId: user.id,
      });

      await WorkspaceService.updateWorkspaceSettings({
        userId: user.id as UserId,
        workspaceId,
        disabledPlatforms: nextDisabled,
      });

      const newlyEnabled = previouslyDisabled.filter((p) => !nextDisabled.includes(p));

      if (newlyEnabled.length > 0) {
        log.info('Platforms re-enabled, triggering mention fetch workflows', {
          workspaceId,
          newlyEnabled,
        });

        queueMentionFetchAndProcessing({
          workspaceId,
          newlyEnabledPlatforms: newlyEnabled,
        }).catch((error) => {
          log.error('Failed to trigger workflows for newly enabled platforms', {
            workspaceId,
            newlyEnabled,
            error: error instanceof Error ? error.message : String(error),
          });
        });
      }
    }

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Workspace updated successfully',
    });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.message,
      });
    }

    log.error('Error updating workspace name:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
