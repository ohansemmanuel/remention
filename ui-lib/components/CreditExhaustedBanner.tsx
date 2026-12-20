import { Alert, Button, Group, Text } from '@mantine/core';
import { IconAlertCircle, IconShoppingCart } from '@tabler/icons-react';

type Props = {
  creditsNeeded?: number;
  onPurchaseClick: () => void;
};

/**
 * Banner shown when user has exhausted their credits
 * Should be displayed at the bottom of the page
 */
export const CreditExhaustedBanner = ({ creditsNeeded, onPurchaseClick }: Props) => (
  <Alert
    icon={<IconAlertCircle size={20} />}
    title="Credits Exhausted"
    color="red"
    radius="md"
    withCloseButton={false}
    sx={(theme) => ({
      position: 'fixed',
      bottom: theme.spacing.md,
      left: theme.spacing.md,
      right: theme.spacing.md,
      zIndex: 1000,
      boxShadow: theme.shadows.xl,
    })}
  >
    <Group position="apart">
      <Text size="sm">
        You&apos;ve used all your AI credits for this month.
        {creditsNeeded && ` You need ${creditsNeeded} more credits to continue.`}
      </Text>
      <Button color="red" leftIcon={<IconShoppingCart size={16} />} onClick={onPurchaseClick}>
        Buy More Credits
      </Button>
    </Group>
  </Alert>
);
