import { firestore } from 'firebase-admin';
import { UserId } from '@app/domains/User/User.types/UserId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { AutomationId } from './AutomationId';

import { AutomationFlow } from './AutomationFlow';
import { TEMPLATE_ALIAS } from '../Automation.constants/templateAlias';

export type AutomationTemplate = (typeof TEMPLATE_ALIAS)[keyof typeof TEMPLATE_ALIAS];

export type AutomationStatus = 'DRAFT' | 'LIVE' | 'PAUSED' | 'COMPLETED';

export type AutomationDTO = {
  name: string;
  id: AutomationId;
  createdBy: UserId;
  projectId: ProjectId;
  flow: AutomationFlow;
  workspaceId: WorkspaceId;
  status: AutomationStatus;
  description: string | null;
  createdAt: firestore.Timestamp;
  updatedAt: firestore.Timestamp;
  metadata: null | {
    previewImages?: {
      '1200x630': {
        id: string;
        url: string;
        lastUpdated?: firestore.Timestamp | null;
      };
    } | null;
    template?: AutomationTemplate | null;
  };
};
