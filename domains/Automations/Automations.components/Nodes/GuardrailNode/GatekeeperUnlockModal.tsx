import React from 'react';
import { Button, Stack, Center } from '@mantine/core';
import { IconAlertTriangleFilled, IconLockOpen } from '@tabler/icons-react';

import { Popup } from '@app/ui-lib/components/Popup';

type Props = {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export const GatekeeperUnlockModal = ({ opened, onClose, onConfirm }: Props) => {
  return (
    <Popup size="md" isOpen={opened} onClose={onClose}>
      <Popup.Header>Unlock System Prompt</Popup.Header>

      <Center>
        <IconAlertTriangleFilled size={100} color="yellow" strokeWidth={2} />
      </Center>

      <Popup.Description mt="sm">
        Only modify the system prompt if you have specific requirements that aren't met by our
        optimized version, and ensure you thoroughly test your changes.
      </Popup.Description>

      <Popup.Body mt="xl">
        <Stack pt="xl">
          <Button
            leftIcon={<IconLockOpen size={16} />}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            I understand and accept the risks
          </Button>
        </Stack>
      </Popup.Body>
    </Popup>
  );
};
