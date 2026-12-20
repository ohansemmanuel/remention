import { UserId } from '@app/domains/User/User.types/UserId';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ProjectService } from '@app/domains/Project/Project.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceMemberRole } from '@app/domains/Workspace/Workspace.types/WorkspaceMemberDTO';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';

export type WorkspaceAccessResult =
  | { type: 'success'; role: WorkspaceMemberRole }
  | { type: 'forbidden' };

export type ProjectAccessResult =
  | { type: 'success'; role: WorkspaceMemberRole; project: Project }
  | { type: 'not_found' }
  | { type: 'forbidden' };

type CheckWorkspaceAccessParams = {
  userId: UserId;
  workspaceId: WorkspaceId;
  requireAdmin?: boolean;
};

type CheckProjectAccessParams = {
  userId: UserId;
  projectId: ProjectId;
  /**
   * When the request also names a workspace, pass it here: access is denied
   * unless the project belongs to that workspace.
   */
  workspaceId?: WorkspaceId;
  requireAdmin?: boolean;
};

/**
 * Authorization checks for API routes: is the signed-in user allowed to act on
 * the workspace or project whose ID came from the request?
 */
export class WorkspaceAccessService {
  /**
   * The user's role in the workspace, or null when they're not a member
   */
  public static async getMemberRole(
    userId: UserId,
    workspaceId: WorkspaceId
  ): Promise<WorkspaceMemberRole | null> {
    const members = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);
    const member = members.find((m) => m.userId === userId);

    return member?.role ?? null;
  }

  /**
   * Members can access their workspace. With `requireAdmin`, only admins can.
   */
  public static async checkWorkspaceAccess({
    userId,
    workspaceId,
    requireAdmin = false,
  }: CheckWorkspaceAccessParams): Promise<WorkspaceAccessResult> {
    const role = await this.getMemberRole(userId, workspaceId);

    if (!role || (requireAdmin && role !== 'admin')) {
      return { type: 'forbidden' };
    }

    return { type: 'success', role };
  }

  /**
   * The user must be a member of the project's workspace and, unless they are an
   * admin, must not have been denied access to the project.
   * The workspace is read from the project itself, never trusted from the request.
   */
  public static async checkProjectAccess({
    userId,
    projectId,
    workspaceId,
    requireAdmin = false,
  }: CheckProjectAccessParams): Promise<ProjectAccessResult> {
    const projectResult = await ProjectService.getProjectById(projectId);

    if (projectResult.type === 'project_not_found') {
      return { type: 'not_found' };
    }

    const project = projectResult.data;

    if (workspaceId && project.workspaceId !== workspaceId) {
      return { type: 'forbidden' };
    }

    const workspaceAccess = await this.checkWorkspaceAccess({
      userId,
      requireAdmin,
      workspaceId: project.workspaceId,
    });

    if (workspaceAccess.type === 'forbidden') {
      return workspaceAccess;
    }

    if (workspaceAccess.role === 'admin') {
      return { type: 'success', role: workspaceAccess.role, project };
    }

    const hasProjectAccess = await WorkspaceMemberProjectAccessService.hasUserProjectAccess(
      userId,
      projectId,
      project.workspaceId
    );

    if (!hasProjectAccess) {
      return { type: 'forbidden' };
    }

    return { type: 'success', role: workspaceAccess.role, project };
  }
}
