import { firestore } from 'firebase-admin';

import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { UserId } from '@app/domains/User/User.types/UserId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';

import { WorkspaceId } from '../Workspace.types/WorkspaceId';
import { WorkspaceUsageService } from './WorkspaceUsageService';
import { WorkspaceMemberProjectAccessService } from './WorkspaceMemberProjectAccessService';
import { WorkspaceMemberDTO, WorkspaceMemberRole } from '../Workspace.types/WorkspaceMemberDTO';
import { mapWorkspaceMemberDTOToMember } from '../Workspace.utils/mapWorkspaceMemberDTOToMember';

initializeFirebaseAdmin();

type CreateWorkspaceMemberParams = {
  userId: UserId;
  email: string;
  name: string;
  avatar: string | null;
  workspaceId: WorkspaceId;
  role: WorkspaceMemberRole;
};

type WorkspaceMembership = {
  workspaceId: WorkspaceId;
  role: WorkspaceMemberRole;
};

export class WorkspaceMemberService {
  private static db = firestore();

  private static collection = this.db.collection('workspace_members');

  private static async clearUserWorkspacesCache(userId: UserId) {
    await redis.del(redisKeys.user.workspaces(userId));
  }

  private static async clearUserWorkspaceMembershipsCache(userId: UserId) {
    await redis.del(redisKeys.user.workspaceMemberships(userId));
  }

  private static async clearWorkspaceMembersCache(workspaceId: WorkspaceId) {
    await redis.del(redisKeys.workspace.members(workspaceId));
  }

  public static async addMember({
    name,
    email,
    role,
    avatar,
    userId,
    workspaceId,
  }: CreateWorkspaceMemberParams) {
    // Check if we can add a new member based on workspace limits
    const canAddMember = await WorkspaceUsageService.incrementUsers(workspaceId);
    if (!canAddMember) {
      return { type: 'workspace_user_limit_reached' } as const;
    }

    try {
      const dto: WorkspaceMemberDTO = {
        userId,
        email,
        name,
        role,
        avatar,
        workspaceId,
        joinedAt: firestore.Timestamp.now(),
      };

      const docRef = await this.collection.add(dto);

      await Promise.all([
        this.clearUserWorkspacesCache(userId),
        this.clearUserWorkspaceMembershipsCache(userId),
        this.clearWorkspaceMembersCache(workspaceId),
        redis.del(redisKeys.workspace.memberAccessibleProjects(workspaceId, userId)),
      ]);

      return { type: 'success', id: docRef.id } as const;
    } catch (error) {
      // If member creation fails, rollback the user increment
      await WorkspaceUsageService.decrementUsers(workspaceId);
      throw error;
    }
  }

  /**
   * Removes a user from a workspace and revokes their project access.
   * The workspace's last admin can't be removed (not even by themselves).
   */
  public static async removeMember({
    userId,
    workspaceId,
  }: {
    userId: UserId;
    workspaceId: WorkspaceId;
  }) {
    const result = await this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(
        this.collection.where('workspaceId', '==', workspaceId)
      );

      const members = snapshot.docs.map((doc) => ({
        ref: doc.ref,
        data: doc.data() as WorkspaceMemberDTO,
      }));

      const memberDocs = members.filter((member) => member.data.userId === userId);

      if (memberDocs.length === 0) {
        return { type: 'not_found' } as const;
      }

      const adminCount = members.filter((member) => member.data.role === 'admin').length;
      const isAdmin = memberDocs.some((member) => member.data.role === 'admin');

      if (isAdmin && adminCount - memberDocs.length < 1) {
        return { type: 'last_admin' } as const;
      }

      memberDocs.forEach((member) => transaction.delete(member.ref));

      return { type: 'success' } as const;
    });

    if (result.type !== 'success') {
      return result;
    }

    await WorkspaceUsageService.decrementUsers(workspaceId);

    // Clean up project access records (and cached access checks) for this user
    await WorkspaceMemberProjectAccessService.removeMemberAccess(userId, workspaceId);

    await Promise.all([
      this.clearUserWorkspacesCache(userId),
      this.clearUserWorkspaceMembershipsCache(userId),
      this.clearWorkspaceMembersCache(workspaceId),
    ]);

    return result;
  }

  public static async getWorkspaceMembers(workspaceId: WorkspaceId) {
    const dataFn = async () => {
      const snapshot = await this.collection
        .where('workspaceId', '==', workspaceId)
        .orderBy('joinedAt', 'desc')
        .get();

      return snapshot.docs.map((doc) =>
        mapWorkspaceMemberDTOToMember(doc.data() as WorkspaceMemberDTO)
      );
    };

    return await wrapRedis(redisKeys.workspace.members(workspaceId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  public static async getWorkspaceMemberships(userId: UserId): Promise<WorkspaceMembership[]> {
    const dataFn = async () => {
      const snapshot = await this.collection
        .where('userId', '==', userId)
        .select('workspaceId', 'role')
        .get();

      return snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          workspaceId: data.workspaceId,
          role: data.role,
        };
      });
    };

    return await wrapRedis(redisKeys.user.workspaceMemberships(userId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });
  }

  public static async updateMemberName({
    userId,
    name,
    workspaceId,
  }: {
    userId: UserId;
    name: string;
    workspaceId: WorkspaceId;
  }) {
    const snapshot = await this.collection
      .where('userId', '==', userId)
      .where('workspaceId', '==', workspaceId)
      .get();

    if (snapshot.empty) {
      return { type: 'not_found' } as const;
    }

    const doc = snapshot.docs[0];
    await doc.ref.update({
      name,
    });

    await Promise.all([
      this.clearUserWorkspacesCache(userId),
      this.clearUserWorkspaceMembershipsCache(userId),
      this.clearWorkspaceMembersCache(workspaceId),
      redis.del(redisKeys.workspace.memberAccessibleProjects(workspaceId, userId)),
    ]);

    return { type: 'success' } as const;
  }
}
