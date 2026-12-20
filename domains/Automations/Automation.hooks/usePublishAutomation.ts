import { useState } from 'react';
import { AxiosError } from 'axios';
import { showNotification } from '@mantine/notifications';
import { useMutation, useQueryClient } from 'react-query';

import { assertNever } from '@app/utils/assertNever';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { showConfettiFireworks } from '@app/ui-lib/utils/showConfettiFireworks';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { publishAutomation } from '@app/domains/Automations/Automation.api/publishAutomation';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';
import { getProjectAutomationsQueryKey } from '@app/domains/Automations/Automation.api/getProjectAutomations';

export type PublishAutomationState =
  | { type: 'idle' }
  | { type: 'confirm_publish' }
  | { type: 'needs_business_plan_upgrade' }
  | { type: 'needs_automation_limit_upgrade' }
  | { type: 'show_upgrade_plan'; activePlan?: WorkspaceSubscriptionTier };

type UsePublishAutomationProps = {
  projectId: ProjectId;
  automation: Automation | null;
  onSuccess?: () => void;
};

export const usePublishAutomation = ({
  projectId,
  automation,
  onSuccess,
}: UsePublishAutomationProps) => {
  const queryClient = useQueryClient();
  const [currentState, setCurrentState] = useState<PublishAutomationState>({ type: 'idle' });

  const mutation = useMutation((id: AutomationId) => publishAutomation(id), {
    onSuccess: (response) => {
      switch (response.type) {
        case 'success':
          queryClient.invalidateQueries(getProjectAutomationsQueryKey([{ projectId }]));

          showNotification({
            color: 'green',
            title: 'Published',
            message: automation ? `${automation.name} is now live` : 'Your automation is now live',
          });

          showConfettiFireworks(0.5);
          setCurrentState({ type: 'idle' });
          onSuccess?.();
          break;

        case 'plan_unauthorized':
          setCurrentState({
            type: 'needs_business_plan_upgrade',
          });
          break;

        case 'workspace_automation_limit_reached':
          setCurrentState({
            type: 'needs_automation_limit_upgrade',
          });
          break;

        default:
          return assertNever(response);
      }
    },
    onError: (error) => {
      let errorMsg = error instanceof Error ? error.message : 'An unknown error occurred';

      if (error instanceof AxiosError) {
        const data = error.response?.data as { message: string };
        errorMsg = data.message;
      }

      showNotification({
        title: 'Something went wrong',
        message: errorMsg,
        color: 'red',
      });

      setCurrentState({ type: 'idle' });
    },
  });

  return { mutation, publishState: currentState, setPublishState: setCurrentState };
};
