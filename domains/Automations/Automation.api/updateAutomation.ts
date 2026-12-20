import { getAuth } from 'firebase/auth';
import axios, { AxiosError } from 'axios';

import { responseTypes } from '@app/constants/server';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { AutomationFlow } from '@app/domains/Automations/Automation.types/AutomationFlow';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { AutomationStatus } from '@app/domains/Automations/Automation.types/AutomationDTO';

import { Automation } from '../Automation.types/Automation';

type UpdateAutomationParams = {
  automationId: AutomationId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;

  name?: string;
  flow?: AutomationFlow;
  status?: AutomationStatus;
  description?: string | null;
  metadata?: {
    previewImages?: {
      '1200x630': {
        id: string;
        url: string;
      };
    };
  };
};

type UpdateAutomationResponse = {
  data: Automation;
  message: string;
  type: typeof responseTypes.SUCCESS;
};

type UpdateAutomationError = {
  message: string;
  type: typeof responseTypes.NOT_FOUND | typeof responseTypes.BAD_REQUEST;
};

type UpdateAutomationResult =
  | { type: 'success'; data: Automation }
  | { type: 'validation_error'; message: string }
  | { type: 'automation_not_found'; message: string }
  | { type: 'unknown_error'; message: string };

export const updateAutomation = async (
  params: UpdateAutomationParams
): Promise<UpdateAutomationResult> => {
  try {
    const { automationId, ...updateData } = params;

    const auth = getAuth();
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

    const response = await axios.patch<UpdateAutomationResponse>(
      `/api/automations/${automationId}`,
      updateData,
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      }
    );

    return {
      type: 'success',
      data: response.data.data,
    } as const;
  } catch (error) {
    if (error instanceof AxiosError) {
      const data = error.response?.data as UpdateAutomationError;

      switch (data.type) {
        case responseTypes.BAD_REQUEST:
          return {
            type: 'validation_error',
            message: data.message,
          } as const;

        case responseTypes.NOT_FOUND:
          return {
            type: 'automation_not_found',
            message: data.message || 'Automation not found',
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
