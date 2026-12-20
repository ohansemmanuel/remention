import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';

type UnlinkAutomationTemplateParams = {
  automationId: AutomationId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

export const unlinkAutomationTemplate = async (params: UnlinkAutomationTemplateParams) => {
  const { automationId, projectId, workspaceId } = params;

  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  return axios.patch(
    `/api/automations/${automationId}/unlink-template`,
    { projectId, workspaceId },
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );
};
