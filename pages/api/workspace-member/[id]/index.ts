import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { assertNever } from '@app/utils/assertNever';
import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { sendAccessError } from '@app/utils/sendAccessError';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

const log = new Logger({ name: 'workspace-member-api' });

const updateMemberSchema = yup.object({
  name: yup.string().required('Member name is required').min(1, 'Member name cannot be empty'),
  workspaceId: yup.string().required('Workspace ID is required'),
});

const removeMemberSchema = yup.object({
  id: yup.string().required('User ID is required'),
  workspaceId: yup.string().required('Workspace ID is required'),
});

/**
 * DELETE /api/workspace-member/[userId]?workspaceId=...
 * Admin only: removes the member from the workspace and revokes their project access.
 * The last admin can't be removed.
 */
const handleRemoveMember = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const user = await runMiddleware<User>(req, res, validateSecretRequest);

    if (!user?.id) {
      return res.status(401).json({ type: responseTypes.UNAUTHORIZED, message: 'Unauthorized' });
    }

    const { id: memberUserId, workspaceId } = await removeMemberSchema.validate(req.query, {
      abortEarly: true,
      stripUnknown: true,
    });

    const access = await WorkspaceAccessService.checkWorkspaceAccess({
      userId: user.id as UserId,
      workspaceId: workspaceId as WorkspaceId,
      requireAdmin: true,
    });

    if (access.type !== 'success') {
      return sendAccessError(res, access);
    }

    const result = await WorkspaceMemberService.removeMember({
      userId: memberUserId as UserId,
      workspaceId: workspaceId as WorkspaceId,
    });

    switch (result.type) {
      case 'success':
        log.info('Workspace member removed', {
          workspaceId,
          removedUserId: memberUserId,
          requesterId: user.id,
        });

        return res.status(200).json({ type: responseTypes.SUCCESS, message: 'Member removed' });

      case 'not_found':
        return res.status(404).json({ type: responseTypes.NOT_FOUND, message: 'Member not found' });

      case 'last_admin':
        return res.status(400).json({
          type: responseTypes.BAD_REQUEST,
          message: 'A workspace needs at least one admin. You cannot remove the last admin.',
        });

      default:
        return assertNever(result);
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({ type: responseTypes.BAD_REQUEST, message: error.message });
    }

    log.error('Error removing workspace member:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'DELETE') {
    return handleRemoveMember(req, res);
  }

  if (req.method !== 'PATCH') {
    res.setHeader('Allow', ['PATCH', 'DELETE']);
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

    const userId = req.query.id as string;
    if (!userId) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'User ID is required',
      });
    }

    const validatedData = await updateMemberSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    // Check if workspace exists and user is an admin
    const workspaceMembers = await WorkspaceMemberService.getWorkspaceMembers(
      validatedData.workspaceId as WorkspaceId
    );
    const currentUserMember = workspaceMembers.find((member) => member.userId === user.id);

    if (!currentUserMember) {
      log.warn('User attempted to update member name but is not a workspace member', {
        workspaceId: validatedData.workspaceId,
        requesterId: user.id,
      });

      return res.status(404).json({
        type: responseTypes.NOT_FOUND,
        message: 'Workspace not found or you do not have access to it',
      });
    }

    if (currentUserMember.role !== 'admin') {
      log.warn('Non-admin user attempted to update member name', {
        workspaceId: validatedData.workspaceId,
        requesterId: user.id,
        userRole: currentUserMember.role,
      });

      return res.status(403).json({
        type: responseTypes.FORBIDDEN,
        message: 'Only workspace administrators can update member names',
      });
    }

    log.info('Updating workspace member name', {
      userId,
      newName: validatedData.name,
      workspaceId: validatedData.workspaceId,
      requesterId: user.id,
    });

    const result = await WorkspaceMemberService.updateMemberName({
      userId: userId as UserId,
      name: validatedData.name,
      workspaceId: validatedData.workspaceId as WorkspaceId,
    });

    switch (result.type) {
      case 'success':
        log.info('Workspace member name updated successfully', {
          userId,
          newName: validatedData.name,
        });

        return res.status(200).json({
          type: responseTypes.SUCCESS,
          message: 'Member name updated successfully',
        });

      case 'not_found':
        return res.status(404).json({
          type: responseTypes.NOT_FOUND,
          message: 'Member not found',
        });

      default:
        return assertNever(result);
    }
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: error.message,
      });
    }

    log.error('Error updating workspace member name:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Internal server error',
    });
  }
}
