import { Stack, Text, Button, Group, Box, ThemeIcon } from '@mantine/core';
import { IconAlertTriangle, IconShoppingCart } from '@tabler/icons-react';

import { Popup } from './Popup';
import { TranslucentButton } from './TranslucentButton';

type Props = {
  opened: boolean;
  onClose: () => void;
  onPurchaseClick: () => void;
};

/**
 * Modal shown when user tries to perform an operation without sufficient credits
 */
export const InsufficientCreditsModal = ({ opened, onClose, onPurchaseClick }: Props) => (
  <Popup size="sm" isOpen={opened} onClose={onClose}>
    <Popup.Body>
      <Stack spacing="lg" align="center" py="md">
        <ThemeIcon size={60} radius="xl" color="orange" variant="light">
          <IconAlertTriangle size={32} />
        </ThemeIcon>

        <Box sx={{ textAlign: 'center' }}>
          <Text size="lg" weight={600} mb="xs">
            Insufficient Credits
          </Text>
          <Text size="sm" color="dimmed">
            You don&apos;t have enough credits to complete this operation. Purchase more credits to
            continue.
          </Text>
        </Box>

        <Group position="center" spacing="sm" mt="md">
          <TranslucentButton variant="subtle" onClick={onClose}>
            Cancel
          </TranslucentButton>
          <Button
            leftIcon={<IconShoppingCart size={16} />}
            onClick={() => {
              onPurchaseClick();
              onClose();
            }}
          >
            Purchase Credits
          </Button>
        </Group>
      </Stack>
    </Popup.Body>
  </Popup>
);
