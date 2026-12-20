import React from 'react';
import { Button, Center, Stack, Text } from '@mantine/core';
import { IconAlertTriangleFilled } from '@tabler/icons-react';

import { Popup } from '@app/ui-lib/components/Popup';
import { assertNever } from '@app/utils/assertNever';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { SubscriptionPlansPopup } from '@app/domains/Workspace/Workspace.components/SubscriptionPlansPopup';

import { Automation } from '../Automation.types/Automation';
import { usePublishAutomation } from '../Automation.hooks/usePublishAutomation';

type PublishAutomationPopupsProps = ReturnType<typeof usePublishAutomation> & {
  automation: Automation | null;
};

export const PublishAutomationPopups = ({
  mutation,
  automation,
  publishState,
  setPublishState,
}: PublishAutomationPopupsProps) => {
  const { workspace } = useApp();

  switch (publishState.type) {
    case 'idle':
      return (
        <Popup isOpen={false} onClose={() => setPublishState({ type: 'idle' })}>
          <Popup.Header> </Popup.Header>
          <Popup.Body>
            <Text></Text>
          </Popup.Body>
        </Popup>
      );

    case 'confirm_publish':
      return (
        <Popup isOpen onClose={() => setPublishState({ type: 'idle' })}>
          <Popup.Header>Publish Automation</Popup.Header>
          <Popup.Body>
            <Stack spacing="md">
              <Popup.Description>
                Are you sure you want to publish "{automation?.name}"? This will automatically start
                running the workflow in the background
              </Popup.Description>
              <Stack mt="xl">
                <Button
                  onClick={() => {
                    if (automation) {
                      mutation.mutate(automation.id);
                    } else {
                      throw new Error('Automation is not defined');
                    }
                  }}
                  loading={mutation.isLoading}
                >
                  Confirm publish
                </Button>
              </Stack>
            </Stack>
          </Popup.Body>
        </Popup>
      );

    case 'needs_business_plan_upgrade':
      return (
        <Popup isOpen onClose={() => setPublishState({ type: 'idle' })}>
          <Popup.Header>Plan Upgrade Required</Popup.Header>
          <Center>
            <IconAlertTriangleFilled size={100} color="yellow" strokeWidth={2} />
          </Center>
          <Popup.Body>
            <Stack>
              <Text size="sm" color="dimmed" mt="xl" mb="sm">
                This automation contains nodes that require a higher subscription tier. Please
                consider upgrading your plan to publish "{automation?.name}"
              </Text>
              <Button onClick={() => setPublishState({ type: 'show_upgrade_plan' })} fullWidth>
                Upgrade Plan
              </Button>
            </Stack>
          </Popup.Body>
        </Popup>
      );

    case 'needs_automation_limit_upgrade':
      return (
        <Popup isOpen onClose={() => setPublishState({ type: 'idle' })}>
          <Popup.Header>Automation Limit Reached</Popup.Header>
          <Center>
            <IconAlertTriangleFilled size={100} color="yellow" strokeWidth={2} />
          </Center>
          <Popup.Body>
            <Stack>
              {isBillingEnabled() ? (
                <>
                  <Text size="sm" color="dimmed" mt="xl" mb="sm">
                    Your workspace has reached the maximum number of published automations for this
                    project. Please consider upgrading your plan to publish "{automation?.name}"
                  </Text>
                  <Button onClick={() => setPublishState({ type: 'show_upgrade_plan' })} fullWidth>
                    Upgrade Plan
                  </Button>
                </>
              ) : (
                <Text size="sm" color="dimmed" mt="xl" mb="sm">
                  This project has reached the maximum number of published automations allowed on
                  this instance. Unpublish another automation, or ask the administrator to raise
                  SELF_HOSTED_MAX_AUTOMATIONS, to publish &quot;{automation?.name}&quot;
                </Text>
              )}
            </Stack>
          </Popup.Body>
        </Popup>
      );

    case 'show_upgrade_plan':
      return (
        <SubscriptionPlansPopup
          isOpen
          onClose={() => setPublishState({ type: 'idle' })}
          activePlan={
            workspace.subscription.type === 'PAID_TIER' ? workspace.subscription.tier : undefined
          }
        />
      );

    default:
      return assertNever(publishState);
  }
};
