import { useState } from 'react';
import { LockOpen } from 'tabler-icons-react';
import { IconInfoCircle } from '@tabler/icons-react';
import { Box, Button, Center, Space, Text, Tooltip, ActionIcon, ScrollArea } from '@mantine/core';

import { Popup } from '@app/ui-lib/components/Popup';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { SubscriptionPlansPopup } from '@app/domains/Workspace/Workspace.components/SubscriptionPlansPopup';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';

type Props = {
  title?: string;
  isOpen: boolean;
  maxProjects: number;
  onClose: () => void;
  subscriptionTier?: WorkspaceSubscriptionTier;
};

export const ProjectLimitsReachedPopup = ({
  isOpen,
  onClose,
  maxProjects,
  subscriptionTier,
  title = isBillingEnabled() ? 'Restricted by your subscription' : 'Project limit reached',
}: Props) => {
  const [isSubscriptionPlansPopupOpen, setIsSubscriptionPlansPopupOpen] = useState(false);

  return (
    <>
      <Popup isOpen={isOpen} onClose={onClose} size="sm">
        <Popup.Header withoutFormatting>{title}</Popup.Header>
        <Popup.Description>
          {isBillingEnabled() ? (
            <Text>
              You are on the{' '}
              <Text component="span" weight={700} color="pink.5">
                {subscriptionTier ?? 'free trial'}
              </Text>
              <Tooltip
                withinPortal
                color="dark.4"
                label={`Allows you to have up to ${maxProjects} project${
                  maxProjects === 1 ? '' : 's'
                }`}
              >
                <ActionIcon
                  size="xs"
                  sx={{
                    top: 3,
                    position: 'relative',
                    display: 'inline-block',
                  }}
                >
                  <IconInfoCircle size={16} color="gray" />
                </ActionIcon>
              </Tooltip>{' '}
              plan.
              <Text component="span" ml={4}>
                Please consider upgrading your subscription to add more projects
              </Text>
            </Text>
          ) : (
            <Text>
              This instance allows up to {maxProjects} project{maxProjects === 1 ? '' : 's'} per
              workspace. Ask the administrator to raise SELF_HOSTED_MAX_PROJECTS to add more.
            </Text>
          )}
        </Popup.Description>

        <Popup.Body>
          <ScrollArea h={250} type="auto">
            <Space h="xl" />

            <Center h="100%">
              <Box h={150} w={250}>
                <RiveEmptyState animation="plug" />
              </Box>
            </Center>
          </ScrollArea>

          {isBillingEnabled() && (
            <TranslucentButton
              fullWidth
              color="pink"
              onClick={() => {
                onClose();
                setIsSubscriptionPlansPopupOpen(true);
              }}
              leftIcon={<LockOpen size={18} />}
            >
              Remove restriction
            </TranslucentButton>
          )}
        </Popup.Body>
      </Popup>

      <SubscriptionPlansPopup
        isOpen={isSubscriptionPlansPopupOpen}
        onClose={() => setIsSubscriptionPlansPopupOpen(false)}
        activePlan={subscriptionTier}
      />
    </>
  );
};
