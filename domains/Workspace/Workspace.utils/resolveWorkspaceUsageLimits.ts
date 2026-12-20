import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { getSelfHostedWorkspaceLimits } from '@app/utils/selfHostedLimits';

import { WorkspaceUsage } from '../Workspace.types/WorkspaceUsage';

/**
 * Returns the usage with the limits the app should enforce. Limits are stored
 * per workspace in Firestore (from the plan at the time), so self-hosted mode
 * overrides them on read; the stored values are left untouched.
 */
export const resolveWorkspaceUsageLimits = (usage: WorkspaceUsage): WorkspaceUsage => {
  if (isBillingEnabled()) {
    return usage;
  }

  const limits = getSelfHostedWorkspaceLimits();

  return {
    ...usage,
    maxProjects: limits.maxProjects,
    maxKeywords: limits.maxKeywords,
    unavailablePlatforms: [...limits.unavailablePlatforms],
    maxAutomationsPerProject: limits.maxAutomationsPerProject,
    maxDefaultWorkspaceUsers: limits.maxDefaultWorkspaceUsers,
  };
};
