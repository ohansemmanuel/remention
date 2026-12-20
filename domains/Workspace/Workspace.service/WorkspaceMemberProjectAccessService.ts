import { firestore } from 'firebase-admin';

import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { assertNever } from '@app/utils/assertNever';
import { redisKeys } from '@app/constants/redisKeys';
import { UserId } from '@app/domains/User/User.types/UserId';
import { ProjectService } from '@app/domains/Project/Project.service';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { WorkspaceMemberService } from '@app/domains/Workspace/Workspace.service/WorkspaceMemberService';
import { WorkspaceMemberProjectAccessDTO } from '@app/domains/Workspace/Workspace.types/WorkspaceMemberProjectAccessDTO';

type SetMemberProjectAccessParams = {
  userId: UserId;
  projectIds: ProjectId[];
  workspaceId: WorkspaceId;
  modifiedBy: UserId;
};

initializeFirebaseAdmin();

export class WorkspaceMemberProjectAccessService {
  private static db = firestore();
  private static collection = this.db.collection('workspace_member_project_access');

  /**
   * Clear caches related to user's project access
   */
  private static async clearUserAccessCache(userId: UserId, workspaceId: WorkspaceId) {
    // Get all projects in the workspace to clear individual project access caches
    const allProjects = await ProjectService.getProjectsByWorkspaceId(workspaceId);
    const projectAccessCacheKeys = allProjects.map((project) =>
      redisKeys.workspace.memberProjectAccess(workspaceId, userId, project.id)
    );

    await Promise.all([
      redis.del(redisKeys.workspace.memberAccessibleProjects(workspaceId, userId)),
      redis.del(redisKeys.workspace.members(workspaceId)),
      ...projectAccessCacheKeys.map((key) => redis.del(key)),
    ]);
  }

  /**
   * All access records of a user in one workspace (a user can belong to several workspaces)
   */
  private static getMemberAccessRecords(userId: UserId, workspaceId: WorkspaceId) {
    return this.collection
      .where('workspaceMemberId', '==', userId)
      .where('workspaceId', '==', workspaceId)
      .get();
  }

  /**
   * Get access record for a specific user and project
   */
  private static async getAccessRecord(userId: UserId, projectId: ProjectId) {
    const snapshot = await this.collection
      .where('workspaceMemberId', '==', userId)
      .where('projectId', '==', projectId)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return { type: 'not_found' } as const;
    }

    const doc = snapshot.docs[0];
    const data = doc.data() as WorkspaceMemberProjectAccessDTO;

    return {
      type: 'success',
      data,
    } as const;
  }

  /**
   * Get all projects that are explicitly denied for a user
   */
  private static async getDeniedProjects(userId: UserId): Promise<ProjectId[]> {
    const snapshot = await this.collection
      .where('workspaceMemberId', '==', userId)
      .where('hasAccess', '==', false)
      .get();

    return snapshot.docs.map((doc) => {
      const dto = doc.data() as WorkspaceMemberProjectAccessDTO;
      return dto.projectId;
    });
  }

  /**
   * Check if a user has access to a specific project in a workspace.
   * Returns false if the project does not belong to that workspace.
   */
  public static async hasUserProjectAccess(
    userId: UserId,
    projectId: ProjectId,
    workspaceId: WorkspaceId
  ): Promise<boolean> {
    const cacheKey = redisKeys.workspace.memberProjectAccess(workspaceId, userId, projectId);

    return wrapRedis(
      cacheKey,
      async () => {
        // Never trust the caller's workspace: the project must belong to it
        const projectResult = await ProjectService.getProjectById(projectId);

        if (projectResult.type === 'project_not_found') return false;
        if (projectResult.data.workspaceId !== workspaceId) return false;

        const members = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);
        const member = members.find((m) => m.userId === userId);

        if (!member) return false; // Not a workspace member
        if (member.role === 'admin') return true; // Admins have access to all

        // Check for explicit denial record
        const accessRecord = await this.getAccessRecord(userId, projectId);

        switch (accessRecord.type) {
          case 'success':
            return accessRecord.data.hasAccess;

          case 'not_found':
            return true; // If no record is found (i.e., not explicitly set), the user has access

          default:
            return assertNever(accessRecord);
        }
      },
      { expireIn: 60 * 60 * 24, skipCacheIfEmpty: false } // 24 hours
    );
  }

  /**
   * Get all projects a user can access in a workspace
   */
  public static async getUserAccessibleProjects(
    userId: UserId,
    workspaceId: WorkspaceId
  ): Promise<ProjectId[]> {
    const cacheKey = redisKeys.workspace.memberAccessibleProjects(workspaceId, userId);

    return wrapRedis(
      cacheKey,
      async () => {
        const members = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);
        const member = members.find((m) => m.userId === userId);

        if (!member) return []; // Not a workspace member

        const allProjects = await ProjectService.getProjectsByWorkspaceId(workspaceId);
        const allProjectIds = allProjects.map((p) => p.id);

        if (member.role === 'admin') return allProjectIds; // Admins see all

        // Filter out denied projects
        const deniedProjects = await this.getDeniedProjects(userId);
        return allProjectIds.filter((id) => !deniedProjects.includes(id));
      },
      { expireIn: 60 * 24, skipCacheIfEmpty: true } // 24 minutes
    );
  }

  /**
   * Set project access for a user
   * This replaces all existing access settings for the user
   */
  public static async setMemberProjectAccess({
    userId,
    projectIds,
    workspaceId,
    modifiedBy,
  }: SetMemberProjectAccessParams) {
    // Get all projects in the workspace
    const allProjects = await ProjectService.getProjectsByWorkspaceId(workspaceId);
    const allProjectIds = allProjects.map((p) => p.id);

    // Determine which projects should be denied (not in the allowed list)
    const deniedProjectIds = allProjectIds.filter((id) => !projectIds.includes(id));

    // Get existing access records for this user in this workspace
    const existingSnapshot = await this.getMemberAccessRecords(userId, workspaceId);

    const batch = this.db.batch();

    // Delete all existing records for this user in this workspace
    existingSnapshot.docs.forEach((doc) => {
      batch.delete(doc.ref);
    });

    // Create new records only for denied projects
    deniedProjectIds.forEach((projectId) => {
      const docRef = this.collection.doc();
      const accessRecord: WorkspaceMemberProjectAccessDTO = {
        id: docRef.id,
        projectId,
        modifiedBy,
        workspaceId,
        hasAccess: false,
        workspaceMemberId: userId,
        modifiedAt: firestore.Timestamp.now(),
      };

      batch.set(docRef, accessRecord);
    });

    await batch.commit();
    await this.clearUserAccessCache(userId, workspaceId);
  }

  /**
   * Remove a user's access records in a workspace (used when removing them from it)
   */
  public static async removeMemberAccess(userId: UserId, workspaceId: WorkspaceId) {
    const snapshot = await this.getMemberAccessRecords(userId, workspaceId);

    if (!snapshot.empty) {
      const batch = this.db.batch();
      snapshot.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }

    await this.clearUserAccessCache(userId, workspaceId);
    return { type: 'success' } as const;
  }

  private static mapDTO(dto: WorkspaceMemberProjectAccessDTO) {
    return {
      ...dto,
      modifiedAt: dto.modifiedAt.toMillis(),
    } as const;
  }
}
