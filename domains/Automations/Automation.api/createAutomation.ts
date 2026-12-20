import { getAuth } from 'firebase/auth';
import axios, { AxiosError } from 'axios';

import { responseTypes } from '@app/constants/server';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { AutomationFlow } from '@app/domains/Automations/Automation.types/AutomationFlow';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';

type CreateAutomationParams = {
  name: string;
  flow: AutomationFlow;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  description: string | null;
  metadata?: {
    template?: string | null;
  };
};

type CreateAutomationResponse = {
  type: typeof responseTypes.SUCCESS;
  message: string;
  id: AutomationId;
};

type CreateAutomationError = {
  type: typeof responseTypes.BAD_REQUEST | typeof responseTypes.WORKSPACE_AUTOMATION_LIMIT_REACHED;
  message?: string;
};

type CreateAutomationResult =
  | { type: 'success'; data: { id: AutomationId } }
  | { type: 'validation_error'; message: string }
  | { type: 'workspace_automation_limit_reached'; message: string }
  | { type: 'unknown_error'; message: string };

export const createAutomation = async (
  params: CreateAutomationParams
): Promise<CreateAutomationResult> => {
  try {
    const auth = getAuth();
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

    const response = await axios.post<CreateAutomationResponse>('/api/automations', params, {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    });

    return { type: 'success', data: { id: response.data.id } } as const;
  } catch (error) {
    if (error instanceof AxiosError) {
      const data = error.response?.data as CreateAutomationError;

      switch (data.type) {
        case responseTypes.BAD_REQUEST:
          return {
            type: 'validation_error',
            message: data.message || 'Invalid automation data',
          } as const;

        case responseTypes.WORKSPACE_AUTOMATION_LIMIT_REACHED:
          return {
            type: 'workspace_automation_limit_reached',
            message: data.message || 'Workspace automation limit reached',
          } as const;

        default:
          return {
            type: 'unknown_error',
            message: 'An unexpected error occurred',
          } as const;
      }
    }

    return {
      type: 'unknown_error',
      message: 'An unexpected error occurred',
    } as const;
  }
};
