import { useState } from 'react';
import { useMutation } from 'react-query';
import { Check, Copy } from 'tabler-icons-react';
import { showNotification } from '@mantine/notifications';
import {
  Text,
  Box,
  Stack,
  Group,
  Anchor,
  Button,
  Tooltip,
  ActionIcon,
  CopyButton,
} from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';

import { Workspace } from '../Workspace.types/Workspace';
import { regenerateInviteCode } from '../Workspace.api/regenerateInviteCode';
import { WorkspaceUsage } from '../Workspace.types/WorkspaceUsage';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  workspace: Workspace;
  workspaceUsage: WorkspaceUsage;
  /**
   * Admins can replace the invite link so previously shared links stop working
   */
  canRegenerateInviteLink?: boolean;
};

export const InviteWorkspaceMemberPopup = ({
  isOpen,
  onClose,
  workspace,
  workspaceUsage,
  canRegenerateInviteLink = false,
}: Props) => {
  const [inviteCode, setInviteCode] = useState(workspace.inviteCode);
  const [isConfirmingRegenerate, setIsConfirmingRegenerate] = useState(false);

  // Get the hostname - in browser this will be window.location.origin
  const hostname = typeof window !== 'undefined' ? window.location.origin : '';
  const inviteLink = `${hostname}/invites/${inviteCode}`;

  const regenerateMutation = useMutation({
    mutationFn: () => regenerateInviteCode(workspace.id),
    onSuccess: (newInviteCode) => {
      setInviteCode(newInviteCode);
      setIsConfirmingRegenerate(false);
      showNotification({
        color: 'green',
        title: 'Invite link regenerated',
        message: 'The previous invite link no longer works',
      });
    },
    onError: (error: Error) => {
      setIsConfirmingRegenerate(false);
      showNotification({
        color: 'red',
        message: error.message,
        title: 'Could not regenerate invite link',
      });
    },
  });

  return (
    <Popup isOpen={isOpen} onClose={onClose} size="md">
      <Popup.Header>Invite team member</Popup.Header>
      <Popup.Description>Share this invite link with your team</Popup.Description>

      <Popup.Body>
        <Stack spacing="md" mt="lg">
          <Item>
            <Item.Content>
              <Item.Title>Invite link</Item.Title>
              <Item.Description truncate>
                <Box w={250}>
                  <Text truncate="end">
                    <Anchor href={inviteLink} target="_blank">
                      {inviteLink}
                    </Anchor>
                  </Text>
                </Box>
              </Item.Description>
            </Item.Content>

            <Item.Side>
              <CopyButton value={inviteLink} timeout={2000}>
                {({ copied, copy }) => (
                  <Group align="center" spacing="xs">
                    <Tooltip
                      withArrow
                      color="black"
                      label={copied ? 'Invite link copied' : 'Copy invite link'}
                    >
                      <ActionIcon onClick={copy} variant="filled" py="md" size="xl" color="pink">
                        {copied ? <Check size="1.8rem" /> : <Copy size="1.8rem" />}
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                )}
              </CopyButton>
            </Item.Side>
          </Item>

          {canRegenerateInviteLink &&
            (isConfirmingRegenerate ? (
              <Stack spacing="xs">
                <Text size="sm" align="center">
                  Anyone with the current link will no longer be able to join. Continue?
                </Text>
                <Group spacing="xs" grow>
                  <Button
                    color="red"
                    loading={regenerateMutation.isLoading}
                    onClick={() => regenerateMutation.mutate()}
                  >
                    Regenerate
                  </Button>
                  <Button
                    variant="default"
                    disabled={regenerateMutation.isLoading}
                    onClick={() => setIsConfirmingRegenerate(false)}
                  >
                    Cancel
                  </Button>
                </Group>
              </Stack>
            ) : (
              <Button variant="subtle" color="gray" onClick={() => setIsConfirmingRegenerate(true)}>
                Regenerate invite link
              </Button>
            ))}

          {Number.isFinite(workspaceUsage.maxDefaultWorkspaceUsers) && (
            <Text size="sm" c="dimmed" opacity={0.7} align="center">
              You can invite up to {workspaceUsage.maxDefaultWorkspaceUsers} members
            </Text>
          )}
        </Stack>
      </Popup.Body>
    </Popup>
  );
};
