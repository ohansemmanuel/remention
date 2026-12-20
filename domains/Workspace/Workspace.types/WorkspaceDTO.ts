import { Timestamp } from 'firebase-admin/firestore';
import { UserId } from '@app/domains/User/User.types/UserId';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

import { WorkspaceId } from './WorkspaceId';
import { WorkspaceSubscription } from './WorkspaceSubscription';

export type WorkspaceDTO = {
  id: WorkspaceId;
  name: string;
  slug: string; // unique slug for the workspace (unique per user)
  inviteCode: string;
  logo: string | null;

  createdAt: Timestamp;
  updatedAt: Timestamp;

  createdBy: UserId;

  subscription: WorkspaceSubscription;
  /**
   * User-configured list of platforms to disable for mentions.
   * undefined = legacy user who never chose — resolved via LEGACY_DEFAULT_ENABLED_PLATFORMS
   * in mapWorkspaceDTOToWorkspace. Explicit array = user made a choice.
   */
  disabledPlatforms?: MentionPlatform[];

  /**
   * Snapshot of all available mention platforms at the time the user last
   * saved their platform preferences. Platforms not in this list are "new"
   * and default to disabled until the user explicitly enables them.
   * undefined = saved before this field existed (fall back to hardcoded snapshot).
   */
  knownPlatforms?: string[];
};
