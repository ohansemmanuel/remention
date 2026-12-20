import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import {
  ProjectAccessResult,
  WorkspaceAccessService,
} from '@app/domains/Workspace/Workspace.service/WorkspaceAccessService';

type CheckResourceAccessParams = {
  userId: UserId;
  /**
   * The stored resource (automation, source, tone, ...): its project and workspace
   * come from the database, never from the request
   */
  resource: { projectId: ProjectId; workspaceId: WorkspaceId };
  /**
   * IDs the request names alongside the resource ID. Access is denied when they
   * don't match the resource, so they can't point a write at another project.
   */
  projectId?: string;
  workspaceId?: string;
};

/**
 * Can the signed-in user act on a project-scoped resource?
 */
export const checkResourceAccess = async ({
  userId,
  resource,
  projectId,
  workspaceId,
}: CheckResourceAccessParams): Promise<ProjectAccessResult> => {
  const isProjectMismatch = projectId !== undefined && projectId !== resource.projectId;
  const isWorkspaceMismatch = workspaceId !== undefined && workspaceId !== resource.workspaceId;

  if (isProjectMismatch || isWorkspaceMismatch) {
    return { type: 'forbidden' };
  }

  return WorkspaceAccessService.checkProjectAccess({
    userId,
    projectId: resource.projectId,
    workspaceId: resource.workspaceId,
  });
};
