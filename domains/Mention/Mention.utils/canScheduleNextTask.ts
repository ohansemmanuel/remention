import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { WorkspaceService } from '@app/domains/Workspace/Workspace.service';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { isSubscriptionExpired } from '@app/domains/Workspace/Workspace.utils/isSubscriptionExpired';

export const canScheduleNextTask = async (
  keywordId: KeywordId,
  platform: MentionPlatform
): Promise<boolean> => {
  try {
    // 0. Dont run in local
    if (process.env.NODE_ENV === 'development') {
      console.log('Skipping next task scheduling in local', {
        keywordId,
      });
      return false;
    }

    // 1. Check if keyword still exists
    const keywordResult = await KeywordService.getKeyword(keywordId);

    if (keywordResult.type === 'not_found') {
      console.log('Keyword no longer exists, skipping next task scheduling', {
        keywordId,
      });
      return false;
    }

    // 2. Get workspace details and check subscription
    const workspace = await WorkspaceService.getWorkspaceById(keywordResult.data.workspaceId);

    if (!workspace) {
      console.log('Workspace no longer exists, skipping next task scheduling', {
        keywordId,
        workspaceId: keywordResult.data.workspaceId,
      });
      return false;
    }

    const subscriptionStatus = isSubscriptionExpired(workspace.subscription, 'strict');

    if (subscriptionStatus.result) {
      console.log('Workspace subscription expired, skipping next task scheduling', {
        keywordId,
        workspaceId: keywordResult.data.workspaceId,
        reason: subscriptionStatus.reason,
      });
      return false;
    }

    // 3. Respect workspace disabled platforms
    const disabledPlatforms = workspace.disabledPlatforms || [];
    if (disabledPlatforms.includes(platform)) {
      console.log('Workspace has platform disabled, skipping next task scheduling', {
        keywordId,
        workspaceId: keywordResult.data.workspaceId,
        platform,
      });
      return false;
    }

    return true;
  } catch (error) {
    console.error('Error checking if next task can be scheduled', {
      keywordId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    // Log error BUT continue to schedule next task regardless
    return true;
  }
};
