import { Project } from '@app/domains/Project/Project.types/Project';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceMember } from '@app/domains/Workspace/Workspace.types/WorkspaceMember';
import { WorkspaceMemberProjectAccessService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberProjectAccessService';

type FilterProjectsByUserAccessParams = {
  userId: UserId;
  projects: Project[];
  workspaceId: WorkspaceId;
  workspaceMembers: WorkspaceMember[];
};

/**
 * Filters projects based on user access permissions
 * Admins see all projects, regular members see only projects they have access to
 */
export async function filterProjectsByUserAccess({
  userId,
  projects,
  workspaceId,
  workspaceMembers,
}: FilterProjectsByUserAccessParams): Promise<Project[]> {
  // Find the user's membership in this workspace
  const userMember = workspaceMembers.find((m) => m.userId === userId);

  if (!userMember) {
    // User is not a member of this workspace
    return [];
  }

  // Admins have access to all projects
  if (userMember.role === 'admin') {
    return projects;
  }

  // For regular members, filter based on access permissions
  const accessibleProjectIds = await WorkspaceMemberProjectAccessService.getUserAccessibleProjects(
    userId,
    workspaceId
  );

  return projects.filter((project) => accessibleProjectIds.includes(project.id));
}
