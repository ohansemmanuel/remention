import axios from 'axios';
import { getAuth } from 'firebase/auth';

import { responseTypes } from '@app/constants/server';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';

type DeleteAutomationResponse = {
  type: typeof responseTypes.SUCCESS;
  message: string;
};

type DeleteAutomationResult =
  | { type: 'success' }
  | { type: 'automation_not_found'; message: string }
  | { type: 'unknown_error'; message: string };

export const deleteAutomation = async (
  automationId: AutomationId
): Promise<DeleteAutomationResult> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  await axios.delete<DeleteAutomationResponse>(`/api/automations/${automationId}`, {
    headers: {
      Authorization: token ? `Bearer ${token}` : '',
    },
  });

  return { type: 'success' } as const;
};
