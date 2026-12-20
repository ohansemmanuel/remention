import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';

export const pauseAutomation = async (automationId: AutomationId) => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.post<{
    type: 'success';
    message: string;
    data: Automation;
  }>(
    `/api/automations/${automationId}/pause`,
    {},
    {
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
      },
    }
  );

  return response.data.data;
};
