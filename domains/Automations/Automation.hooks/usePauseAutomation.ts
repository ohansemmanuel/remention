import { useState } from 'react';
import { AxiosError } from 'axios';
import { useMutation, useQueryClient } from 'react-query';
import { showNotification } from '@mantine/notifications';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { getProjectAutomationsQueryKey } from '@app/domains/Automations/Automation.api/getProjectAutomations';

import { pauseAutomation } from '../Automation.api/pauseAutomation';

export type PauseAutomationState = { type: 'idle' } | { type: 'confirm_pause' };

type UsePauseAutomationProps = {
  projectId: ProjectId;
  automation: Automation | null;
  onSuccess?: () => void;
};

export const usePauseAutomation = ({
  projectId,
  automation,
  onSuccess,
}: UsePauseAutomationProps) => {
  const queryClient = useQueryClient();
  const [currentState, setCurrentState] = useState<PauseAutomationState>({ type: 'idle' });

  const mutation = useMutation((id: AutomationId) => pauseAutomation(id), {
    onSuccess: () => {
      queryClient.invalidateQueries(getProjectAutomationsQueryKey([{ projectId }]));

      showNotification({
        color: 'green',
        title: 'Paused',
        message: automation ? `${automation.name} is now paused` : 'Your automation is now paused',
      });

      setCurrentState({ type: 'idle' });
      onSuccess?.();
    },
    onError: (error) => {
      let errorMsg = error instanceof Error ? error.message : 'An unknown error occurred';

      if (error instanceof AxiosError) {
        const data = error.response?.data as { message: string };
        errorMsg = data?.message || 'An unknown error occurred';
      }

      showNotification({
        title: 'Something went wrong',
        message: errorMsg,
        color: 'red',
      });
    },
  });

  return { mutation, pauseState: currentState, setPauseState: setCurrentState };
};
