import axios, { AxiosError } from 'axios';
import { getAuth } from 'firebase/auth';

import { responseTypes } from '@app/constants/server';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';

type Success = {
  type: typeof responseTypes.SUCCESS;
  message: string;
  data: Automation;
};

type Unauthorized = {
  message: string;
  currentPlan: WorkspaceSubscriptionTier;
  requiredPlan: WorkspaceSubscriptionTier;
  type: typeof responseTypes.PLAN_UNAUTHORIZED;
};

type LimitReached = {
  message: string;
  type: typeof responseTypes.WORKSPACE_AUTOMATION_LIMIT_REACHED;
};

export const publishAutomation = async (
  automationId: AutomationId
): Promise<Success | Unauthorized | LimitReached> => {
  try {
    const auth = getAuth();
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

    const response = await axios.post<Success>(
      `/api/automations/${automationId}/publish`,
      {},
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      }
    );

    return response.data;
  } catch (error) {
    if (error instanceof AxiosError) {
      if (error.response?.data?.type === responseTypes.PLAN_UNAUTHORIZED) {
        const planError = error.response.data as Unauthorized;
        return planError;
      }

      if (error.response?.data?.type === responseTypes.WORKSPACE_AUTOMATION_LIMIT_REACHED) {
        const limitError = error.response.data as LimitReached;

        return limitError;
      }
    }

    throw error;
  }
};
