import { nanoid } from 'nanoid';
import { addDays } from 'date-fns';
import { firestore } from 'firebase-admin';

import { chunk } from '@app/utils/chunk';
import { redis } from '@app/utils/redis';
import { wrapRedis } from '@app/utils/wrapRedis';
import { assertNever } from '@app/utils/assertNever';
import { redisKeys } from '@app/constants/redisKeys';
import { UserId } from '@app/domains/User/User.types/UserId';
import { getCustomNanoId } from '@app/utils/getCustomNanoId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { UserUsageService } from '@app/domains/User/User.service/UserUsageService';

import { WorkspaceId } from '../Workspace.types/WorkspaceId';
import { WorkspaceDTO } from '../Workspace.types/WorkspaceDTO';
import { createWorkspaceId } from '../Workspace.utils/createWorkspaceId';
import { mapWorkspaceDTOToWorkspace } from '../Workspace.utils/mapWorkspaceDTOToWorkspace';

import { WorkspaceUsageService } from './WorkspaceUsageService';
import { WorkspaceMemberService } from './WorkspaceMemberService';
import { WorkspaceSharedService } from './WorkspaceSharedService';
import { MentionPlatform } from '../../Mention/Mention.types/Mention';
import { platforms } from '../../Mention/Mention.constants/platforms';
import { WorkspaceSubscription } from '../Workspace.types/WorkspaceSubscription';
import { isSubscriptionExpired } from '../Workspace.utils/isSubscriptionExpired';
import { withResolvedSubscription } from '../Workspace.utils/resolveWorkspaceSubscription';

const ALL_MENTION_PLATFORMS = platforms
  .map((p) => p.type)
  .filter((p) => p !== 'tiktok' && p !== 'instagram');

initializeFirebaseAdmin();

type CreateNewWorkspaceParams = {
  name: string;
  slug: string;
  logo: string | null;
  creatingUser: {
    id: UserId;
    email: string;
    name: string;
  };
  subscription?: WorkspaceSubscription;
};

export class WorkspaceService {
  private static db = firestore();

  private static collection = this.db.collection('workspaces');

  private static async clearWorkspaceProjectsCache(workspaceId: WorkspaceId) {
    await redis.del(redisKeys.workspace.allProjects(workspaceId));
  }

  private static async clearUserWorkspacesCache(userId: UserId) {
    await redis.del(redisKeys.user.workspaces(userId));
  }

  private static async clearWorkspaceByIdCache(workspaceId: WorkspaceId) {
    await redis.del(redisKeys.workspace.byId(workspaceId));
  }

  public static async getWorkspaceByInviteCode(inviteCode: string) {
    const workspace = await this.collection.where('inviteCode', '==', inviteCode).get();

    if (workspace.empty) {
      return { type: 'not_found' } as const;
    }

    return { type: 'success', workspace: workspace.docs[0].data() as WorkspaceDTO } as const;
  }

  public static async getWorkspaceById(workspaceId: WorkspaceId) {
    return WorkspaceSharedService.getWorkspaceById(workspaceId);
  }

  public static async validateWorkspaceSlug(slug: string) {
    const snapshot = await this.collection.where('slug', '==', slug).get();

    if (!snapshot.empty) {
      return { type: 'slug_already_exists' } as const;
    }

    return { type: 'slug_available' } as const;
  }

  public static async createNewWorkspace({
    name,
    slug,
    logo,
    creatingUser,
    subscription,
  }: CreateNewWorkspaceParams) {
    // First check if the user can create a new workspace
    const canCreateWorkspace = await UserUsageService.incrementWorkspaces(creatingUser.id);

    if (!canCreateWorkspace) {
      return { type: 'user_workspace_limit_reached' } as const;
    }

    const slugValidationResult = await this.validateWorkspaceSlug(slug);

    const localSubscription: Extract<WorkspaceSubscription, { type: 'PAID_TIER' }> = {
      itemId: 1,
      tier: 'max',
      customerId: 1,
      endsAt: null,
      itemQuantity: 1,
      status: 'active',
      type: 'PAID_TIER',
      cardBrand: 'visa',
      cardLastFour: '5566',
      renewsAt: addDays(new Date(), 30).toISOString(),
    };

    const defaultDisabledPlatforms: MentionPlatform[] = ['youtube'];

    const dto: WorkspaceDTO = {
      name,
      logo,
      id: createWorkspaceId(),
      inviteCode: nanoid(25),
      createdBy: creatingUser.id,
      createdAt: firestore.Timestamp.now(),
      updatedAt: firestore.Timestamp.now(),
      disabledPlatforms: defaultDisabledPlatforms,
      subscription:
        subscription ||
        (process.env.FIRESTORE_EMULATOR_HOST
          ? localSubscription
          : {
              type: 'NO_CC_TRIAL',
              trialEndsAt: addDays(new Date(), 3).toISOString(),
            }),
      /**
       * Compute slug regardless with a sensible default.
       * It has to remain globally unique
       */
      slug:
        slugValidationResult.type === 'slug_already_exists'
          ? `${slug}-${getCustomNanoId(10)}`
          : slug,
    };

    try {
      await this.collection.doc(dto.id).set(dto);

      // Initialize workspace usage tracking
      await WorkspaceUsageService.initializeUsage(dto);

      // Add the creating user as an admin member
      const memberResult = await WorkspaceMemberService.addMember({
        avatar: null,
        role: 'admin',
        workspaceId: dto.id,
        userId: creatingUser.id,
        email: creatingUser.email,
        name: creatingUser.name,
      });

      switch (memberResult.type) {
        case 'success': {
          await this.clearUserWorkspacesCache(creatingUser.id);
          return { type: 'success' } as const;
        }

        case 'workspace_user_limit_reached': {
          // If member creation fails, clean up the workspace and rollback user workspace count
          await this.collection.doc(dto.id).delete();
          await UserUsageService.decrementWorkspaces(creatingUser.id);
          return {
            type: 'error',
            message: 'Failed to create workspace member - user limit reached',
          } as const;
        }

        default:
          return assertNever(memberResult);
      }
    } catch (error) {
      // If workspace creation fails, rollback the workspace increment
      await UserUsageService.decrementWorkspaces(creatingUser.id);
      throw error;
    }
  }

  public static async deleteWorkspace(workspaceId: WorkspaceId) {
    const workspace = await this.collection.doc(workspaceId).get();
    if (!workspace.exists) {
      return { type: 'not_found' } as const;
    }

    const workspaceData = workspace.data() as WorkspaceDTO;

    await this.collection.doc(workspaceId).delete();
    await WorkspaceUsageService.deleteUsage(workspaceId);
    // TODO: delete other workspace related data e.g., keywords, projects and members
    await UserUsageService.decrementWorkspaces(workspaceData.createdBy);

    await this.clearUserWorkspacesCache(workspaceData.createdBy);

    return { type: 'success' } as const;
  }

  public static async getUserWorkspaces(userId: UserId) {
    const dataFn = async () => {
      // Get all workspace memberships for the user
      const memberships = await WorkspaceMemberService.getWorkspaceMemberships(userId);

      if (memberships.length === 0) {
        return [];
      }

      /**
       * Chunk workspaceIds into groups of 30 (the max number of ids that can be passed to the in operator)
       */
      const chunks = chunk(
        memberships.map((m) => m.workspaceId),
        30
      );

      /**
       * Fetch workspaces in parallel chunks
       * ATM should not really exceed 30 workspaces
       */
      const workspaceChunks = await Promise.all(
        chunks.map((workspaceIdChunk) =>
          this.collection.where(firestore.FieldPath.documentId(), 'in', workspaceIdChunk).get()
        )
      );

      // Combine all workspace docs
      const workspaceDocs = workspaceChunks.flatMap((querySnapshot) => querySnapshot.docs);
      const workspaces = workspaceDocs.map((doc) =>
        mapWorkspaceDTOToWorkspace(doc.data() as WorkspaceDTO)
      );

      const result = workspaces.sort((a, b) => b.createdAt - a.createdAt);

      // Sort by createdAt desc to maintain consistent ordering
      return result;
    };

    const workspaces = await wrapRedis(redisKeys.user.workspaces(userId), dataFn, {
      expireIn: 60 * 60 * 24, // 24 hours
    });

    // Resolve after the cache so a BILLING_ENABLED change applies immediately
    return workspaces.map(withResolvedSubscription);
  }

  public static async updateWorkspaceSubscription({
    userId,
    workspaceId,
    subscription,
  }: {
    userId: UserId;
    workspaceId: WorkspaceId;
    subscription: WorkspaceSubscription;
  }) {
    await Promise.all([
      WorkspaceUsageService.updateLimits({ workspaceId, subscription }),
      this.collection.doc(workspaceId).update({
        subscription,
      }),
    ]);

    await this.clearUserWorkspacesCache(userId);
    await this.clearWorkspaceByIdCache(workspaceId);
    await this.clearWorkspaceProjectsCache(workspaceId);
  }

  public static async updateWorkspaceName({
    workspaceId,
    name,
    userId,
  }: {
    workspaceId: WorkspaceId;
    name: string;
    userId: UserId;
  }) {
    await this.collection.doc(workspaceId).update({
      name,
      updatedAt: firestore.Timestamp.now(),
    });

    await this.clearUserWorkspacesCache(userId);
    await this.clearWorkspaceByIdCache(workspaceId);

    return { type: 'success' } as const;
  }

  /**
   * Replaces the workspace invite code, so previously shared invite links stop working
   */
  public static async regenerateInviteCode(workspaceId: WorkspaceId) {
    const inviteCode = nanoid(25);

    await this.collection.doc(workspaceId).update({
      inviteCode,
      updatedAt: firestore.Timestamp.now(),
    });

    const members = await WorkspaceMemberService.getWorkspaceMembers(workspaceId);

    await Promise.all([
      this.clearWorkspaceByIdCache(workspaceId),
      ...members.map((member) => this.clearUserWorkspacesCache(member.userId)),
    ]);

    return { type: 'success', inviteCode } as const;
  }

  public static async updateWorkspaceSettings({
    userId,
    workspaceId,
    disabledPlatforms,
  }: {
    userId: UserId;
    workspaceId: WorkspaceId;
    disabledPlatforms: MentionPlatform[];
  }) {
    await this.collection.doc(workspaceId).update({
      disabledPlatforms,
      knownPlatforms: ALL_MENTION_PLATFORMS,
      updatedAt: firestore.Timestamp.now(),
    });

    await this.clearUserWorkspacesCache(userId);
    await this.clearWorkspaceByIdCache(workspaceId);
    await this.clearWorkspaceProjectsCache(workspaceId);

    return { type: 'success' } as const;
  }

  /**
   * Get a batch of workspaces with active subscriptions using cursor-based pagination
   * Used for batch operations like email digests
   *
   * @param cursor - The last workspace ID from previous batch (null for first batch)
   * @param batchSize - Number of workspaces to fetch per batch (default 100)
   * @returns Object containing active workspaces and cursor for next batch
   */
  public static async getActiveWorkspacesBatch(
    cursor: WorkspaceId | null = null,
    batchSize = 100
  ): Promise<{
    workspaces: Array<{ id: WorkspaceId; name: string }>;
    nextCursor: WorkspaceId | null;
    hasMore: boolean;
  }> {
    // Build query with cursor-based pagination
    // We fetch more than batchSize because we filter in memory
    const fetchSize = batchSize * 2; // Fetch extra to account for filtered out workspaces

    let query = this.collection.orderBy(firestore.FieldPath.documentId()).limit(fetchSize);

    if (cursor) {
      query = query.startAfter(cursor);
    }

    const snapshot = await query.get();

    if (snapshot.empty) {
      return {
        workspaces: [],
        nextCursor: null,
        hasMore: false,
      };
    }

    // Filter to active subscriptions only
    // Map all docs first, then filter
    const allWorkspaces = snapshot.docs.map((doc) =>
      mapWorkspaceDTOToWorkspace(doc.data() as WorkspaceDTO)
    );

    // Filter active workspaces (keep full list for hasMore check)
    const allActiveWorkspaces = allWorkspaces.filter((workspace) => {
      const subscriptionStatus = isSubscriptionExpired(workspace.subscription, 'strict');
      return !subscriptionStatus.result;
    });

    // Take only batchSize for this batch
    const activeWorkspacesBatch = allActiveWorkspaces.slice(0, batchSize);

    // Map to minimal data
    const activeWorkspaces = activeWorkspacesBatch.map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
    }));

    // Determine if we sliced off any active workspaces
    const slicedOffActiveWorkspaces = allActiveWorkspaces.length > batchSize;

    // CURSOR LOGIC:
    // - If we SLICED OFF active workspaces: cursor = last RETURNED workspace ID
    //   (so next batch picks up the ones we cut off)
    // - If we DIDN'T slice (returned all we found): cursor = last FETCHED workspace ID
    //   (so next batch continues forward through the data)
    //
    // This prevents infinite loops when a batch has zero active workspaces,
    // and ensures we don't skip active ones that were cut off.
    let lastDocId: WorkspaceId | null;

    if (slicedOffActiveWorkspaces) {
      // We cut off some active workspaces - cursor points to last returned
      // so we pick them up in the next batch
      const lastReturnedWorkspace = activeWorkspacesBatch[activeWorkspacesBatch.length - 1];
      lastDocId = lastReturnedWorkspace?.id ?? null;
    } else {
      // We returned all active workspaces we found (or none)
      // Cursor points to last fetched doc so we move forward
      const lastFetchedWorkspace = allWorkspaces[allWorkspaces.length - 1];
      lastDocId = lastFetchedWorkspace?.id ?? null;
    }

    // There are more results if:
    // 1. We sliced off active workspaces (need to come back for them)
    // 2. OR we fetched a full batch (there might be more docs in DB)
    const hasMore = slicedOffActiveWorkspaces || snapshot.docs.length === fetchSize;

    return {
      workspaces: activeWorkspaces,
      nextCursor: lastDocId,
      hasMore,
    };
  }
}
