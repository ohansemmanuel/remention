import { Timestamp } from 'firebase-admin/firestore';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

import { WorkspaceId } from './WorkspaceId';

export type WorkspaceUsageDTO = {
  workspaceId: WorkspaceId;
  workspaceSlug: string;

  // Current usage
  currentProjects: number;
  currentKeywords: number;
  currentUsers: number;
  currentAutomations: Record<ProjectId, number>;

  // Limits based on subscription tier
  maxProjects: number;
  maxKeywords: number;
  maxDefaultWorkspaceUsers: number;
  maxAutomationsPerProject: number;
  unavailablePlatforms: Array<{ label: string; id: string }>;

  // Timestamps
  lastUpdated: Timestamp;
};

export type WorkspaceUsage = Omit<WorkspaceUsageDTO, 'lastUpdated'> & {
  lastUpdated: number;
};
