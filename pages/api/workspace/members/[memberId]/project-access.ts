import * as yup from 'yup';
import { Logger } from 'tslog';
import { User } from 'next-firebase-auth';
import { NextApiRequest, NextApiResponse } from 'next';

import { responseTypes } from '@app/constants/server';
import { runMiddleware } from '@app/utils/runMiddleware';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { validateSecretRequest } from '@app/middleware/validateSecretRequest';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';

const log = new Logger({ name: 'member-project-access-api' });

const updateProjectAccessSchema = yup.object({
  workspaceId: yup.string().required('Workspace ID is required'),
  projectIds: yup
    .array()
    .of(yup.string().required('Project ID is required'))
    .required('Project IDs array is required'),
});

const getProjectAccessSchema = yup.object({
  workspaceId: yup.string().required('Workspace ID is required'),
});

async function handleGetProjectAccess(req: NextApiRequest, res: NextApiResponse, memberId: string) {
  try {
    const validatedQuery = await getProjectAccessSchema.validate(req.query, {
      abortEarly: true,
      stripUnknown: true,
    });

    const user = await runMiddleware<User>(req, res, validateSecretRequest);
    if (!user || !user.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const workspaceId = validatedQuery.workspaceId as WorkspaceId;

    // Check if the current user is an admin in this workspace
    const members = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);
    const currentUserMember = members.find((m) => m.userId === user.id);

    if (!currentUserMember || currentUserMember.role !== 'admin') {
      return res.status(403).json({
        type: responseTypes.FORBIDDEN,
        message: 'Only workspace admins can view member project access',
      });
    }

    // Get the member's accessible projects
    const accessibleProjects = await WorkspaceMemberProjectAccessService.getUserAccessibleProjects(
      memberId as UserId,
      workspaceId
    );

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      data: {
        memberId,
        workspaceId,
        accessibleProjectIds: accessibleProjects,
      },
    });
  } catch (error) {
    log.error('Error getting member project access:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to get member project access',
    });
  }
}

async function handleUpdateProjectAccess(
  req: NextApiRequest,
  res: NextApiResponse,
  memberId: string
) {
  try {
    const validatedBody = await updateProjectAccessSchema.validate(req.body, {
      abortEarly: true,
      stripUnknown: true,
    });

    const user = await runMiddleware<User>(req, res, validateSecretRequest);
    if (!user || !user.id) {
      return res.status(401).json({
        type: responseTypes.UNAUTHORIZED,
        message: 'Unauthorized',
      });
    }

    const workspaceId = validatedBody.workspaceId as WorkspaceId;
    const projectIds = validatedBody.projectIds as ProjectId[];

    // Check if the current user is an admin in this workspace
    const members = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);
    const currentUserMember = members.find((m) => m.userId === user.id);

    if (!currentUserMember || currentUserMember.role !== 'admin') {
      return res.status(403).json({
        type: responseTypes.FORBIDDEN,
        message: 'Only workspace admins can modify member project access',
      });
    }

    // Check if the target member exists in the workspace
    const targetMember = members.find((m) => m.userId === memberId);
    if (!targetMember) {
      return res.status(404).json({
        type: responseTypes.NOT_FOUND,
        message: 'Member not found in workspace',
      });
    }

    // Don't allow modifying admin access (admins always have access to all projects)
    if (targetMember.role === 'admin') {
      return res.status(400).json({
        type: responseTypes.BAD_REQUEST,
        message: 'Cannot modify project access for workspace admins',
      });
    }

    await WorkspaceMemberProjectAccessService.setMemberProjectAccess({
      userId: memberId as UserId,
      projectIds,
      workspaceId,
      modifiedBy: user.id as UserId,
    });

    log.info('Member project access updated successfully', {
      memberId,
      workspaceId,
      projectIds,
      modifiedBy: user.id,
    });

    return res.status(200).json({
      type: responseTypes.SUCCESS,
      message: 'Project access updated successfully',
      data: {
        memberId,
        workspaceId,
        accessibleProjectIds: projectIds,
      },
    });
  } catch (error) {
    log.error('Error updating member project access:', error);
    return res.status(500).json({
      type: responseTypes.INTERNAL_ERROR,
      message: 'Failed to update member project access',
    });
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  log.info('Member project access request received', {
    method: req.method,
    memberId: req.query.memberId,
  });

  const { memberId } = req.query;

  if (!memberId || typeof memberId !== 'string') {
    return res.status(400).json({
      type: responseTypes.BAD_REQUEST,
      message: 'Member ID is required',
    });
  }

  switch (req.method) {
    case 'GET':
      return handleGetProjectAccess(req, res, memberId);

    case 'PATCH':
      return handleUpdateProjectAccess(req, res, memberId);

    default:
      return res.status(405).json({
        type: responseTypes.UNSUPPORTED_METHOD,
        message: 'Method not allowed',
      });
  }
}
