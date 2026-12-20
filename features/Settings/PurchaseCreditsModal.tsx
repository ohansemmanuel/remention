import {
  Text,
  Stack,
  Group,
  Card,
  Badge,
  Space,
  Button,
  Tooltip,
  ActionIcon,
  ScrollArea,
} from '@mantine/core';
import { Logger } from 'tslog';
import { useState } from 'react';
import { getAuth } from 'firebase/auth';
import { useQueryClient } from 'react-query';
import { showNotification } from '@mantine/notifications';
import { IconChecks, IconInfoCircle } from '@tabler/icons-react';

import { CREDIT_BUNDLES } from '@app/constants/credits';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { Popup } from '@app/ui-lib/components/Popup';
import { getCreditBalanceQueryKey } from '@app/domains/Credits/Credits.api/getCreditBalance';

const log = new Logger({ name: 'PurchaseCreditsModal' });

type Props = {
  opened: boolean;
  onClose: () => void;
};

function BundleFeature({ label, tooltip }: { label: string; tooltip?: string }) {
  return (
    <Group spacing={2}>
      <ActionIcon size="xs" aria-label={`Feature check for ${label}`}>
        <IconChecks size="1.125rem" color="pink" />
      </ActionIcon>
      <Text size="sm">{label}</Text>
      {tooltip && (
        <Tooltip label={tooltip} withinPortal multiline maw={300} color="dark.4">
          <ActionIcon size="xs" aria-label={`More information about ${label}`}>
            <IconInfoCircle size="1.125rem" color="gray" />
          </ActionIcon>
        </Tooltip>
      )}
    </Group>
  );
}

/**
 * Modal for purchasing credit bundles
 * Matches the design pattern of SubscriptionPlans
 */
export const PurchaseCreditsModal = ({ opened, onClose }: Props) => {
  const auth = getAuth();
  const { workspace } = useApp();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [selectedBundle, setSelectedBundle] = useState<string | null>(null);

  const handlePurchase = async (bundleId: string) => {
    if (!workspace?.id || !auth.currentUser) {
      log.warn('Purchase attempted without workspace or auth', {
        hasWorkspace: !!workspace?.id,
        hasAuth: !!auth.currentUser,
      });
      return;
    }

    setLoading(true);
    setSelectedBundle(bundleId);

    try {
      const token = await auth.currentUser.getIdToken();
      const response = await fetch('/api/credits/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          workspaceId: workspace.id,
          bundleId,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Failed to initiate purchase');
      }

      // Open LemonSqueezy checkout in new tab
      if (data.checkoutUrl) {
        // Note: window.open can return null in some browsers even when the popup opens successfully
        // (especially with noopener). We proceed regardless since the URL is valid.
        window.open(data.checkoutUrl, '_blank', 'noopener,noreferrer');

        // Invalidate credit balance query so it refetches when user returns
        queryClient.invalidateQueries(getCreditBalanceQueryKey([workspace.id]));

        // Show success message
        showNotification({
          title: 'Checkout Opened',
          message: 'Complete your purchase in the new tab. Credits will be added automatically.',
          color: 'blue',
        });

        // Close modal and reset state
        onClose();
        setLoading(false);
        setSelectedBundle(null);
      } else {
        throw new Error('No checkout URL returned');
      }
    } catch (error) {
      log.error('Purchase error:', error);
      showNotification({
        title: 'Purchase Failed',
        message: error instanceof Error ? error.message : 'Failed to initiate purchase',
        color: 'red',
      });
      setLoading(false);
      setSelectedBundle(null);
    }
  };

  return (
    <Popup isOpen={opened} onClose={onClose} closeOnEscape size="xl">
      <Popup.Header>Purchase AI Credits</Popup.Header>
      <Popup.Description>
        Choose a credit bundle to continue using AI features. Purchased credits never expire and
        roll over every month.
      </Popup.Description>
      <Popup.Body>
        <Space h="xl" />
        <Space h="xl" />

        <ScrollArea h={600}>
          <Group
            position="center"
            spacing="xl"
            sx={{
              alignItems: 'stretch',
              maxWidth: '80vw',
            }}
          >
            {CREDIT_BUNDLES.map((bundle) => (
              <Card
                key={bundle.id}
                shadow="sm"
                p="xl"
                sx={(theme) => ({
                  width: 300,
                  shadow: theme.shadows.xl,
                  backgroundColor: theme.colors.dark[9],
                  border: `1px solid ${
                    selectedBundle === bundle.id && loading
                      ? theme.colors.pink[6]
                      : theme.colors.dark[7]
                  }`,
                  borderWidth: selectedBundle === bundle.id && loading ? 2 : 1,
                })}
              >
                <Stack spacing="xs">
                  <Group position="apart">
                    <Text
                      weight={700}
                      sx={{
                        fontSize: '1.5rem',
                      }}
                    >
                      {bundle.name}
                    </Text>
                    {'popular' in bundle && bundle.popular && (
                      <Badge variant="filled" color="pink">
                        Most Popular
                      </Badge>
                    )}
                  </Group>

                  <Text color="dimmed" size="sm">
                    {bundle.credits.toLocaleString()} AI credits
                  </Text>

                  <Stack spacing={1}>
                    <Group spacing={4}>
                      <Text size="xl" weight={700}>
                        ${bundle.priceUsd}
                      </Text>
                    </Group>

                    <Text size="xs" color="dimmed">
                      ${bundle.pricePerCredit.toFixed(4)} per credit
                      {bundle.savings > 0 && ` • Save $${bundle.savings}`}
                    </Text>
                  </Stack>

                  <Button
                    fullWidth
                    mt="md"
                    variant="outline"
                    loading={loading && selectedBundle === bundle.id}
                    disabled={loading && selectedBundle !== bundle.id}
                    onClick={() => handlePurchase(bundle.id)}
                    aria-label={`Purchase ${
                      bundle.name
                    } - ${bundle.credits.toLocaleString()} credits`}
                  >
                    {loading && selectedBundle === bundle.id ? 'Processing...' : 'Purchase'}
                  </Button>

                  {/* Features section */}
                  <Stack spacing={8} mt="md">
                    <BundleFeature
                      label="Never expires"
                      tooltip="Purchased credits never expire and can be used anytime"
                    />
                    <BundleFeature
                      label="Works across all projects"
                      tooltip="Use credits across all projects in your workspace"
                    />
                    <BundleFeature
                      label="Roll over monthly"
                      tooltip="Unused credits roll over to the next month"
                    />
                    {bundle.savings > 0 && (
                      <BundleFeature
                        label={`Save $${bundle.savings}`}
                        tooltip={`You save $${bundle.savings} compared to buying smaller bundles`}
                      />
                    )}
                  </Stack>
                </Stack>
              </Card>
            ))}
          </Group>
        </ScrollArea>
      </Popup.Body>
    </Popup>
  );
};
