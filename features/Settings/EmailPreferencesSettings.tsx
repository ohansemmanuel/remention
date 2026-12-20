import React, { useState } from 'react';
import { Box, Text, Title } from '@mantine/core';
import { showNotification } from '@mantine/notifications';
import { IconMail, IconSettings } from '@tabler/icons-react';
import { useQuery, useQueryClient } from 'react-query';

import { Item } from '@app/ui-lib/components/Item';
import { Select } from '@app/ui-lib/components/Select';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { updateEmailPreferences } from '@app/domains/Email/Email.api/updateEmailPreferences';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';
import {
  getEmailPreferences,
  getEmailPreferencesQueryKey,
} from '@app/domains/Email/Email.api/getEmailPreferences';

interface EmailPreferencesSettingsProps {
  initialPreferences?: {
    enabled: boolean;
    frequency: 'daily' | 'weekly' | 'never';
  };
}

export const EmailPreferencesSettings = ({ initialPreferences }: EmailPreferencesSettingsProps) => {
  const queryClient = useQueryClient();
  const { isEnabled } = useFeatureFlags();
  const [frequency, setFrequency] = useState<'daily' | 'weekly' | 'never'>(
    initialPreferences?.frequency ?? 'daily'
  );
  const [isUpdating, setIsUpdating] = useState(false);

  // Fetch email preferences on mount
  const { isLoading } = useQuery({
    queryKey: getEmailPreferencesQueryKey(),
    queryFn: getEmailPreferences,
    onSuccess: (data) => {
      setFrequency(data.frequency);
    },
    onError: (error) => {
      // If error, keep defaults but log it
      console.error('Failed to load email preferences:', error);
    },
  });

  const handleUpdate = async (newFrequency: 'daily' | 'weekly' | 'never') => {
    try {
      setIsUpdating(true);

      const result = await updateEmailPreferences({
        frequency: newFrequency,
      });

      if (!result.success) {
        throw new Error(result.message || 'Failed to save preferences');
      }

      // Invalidate and refetch preferences to sync UI
      await queryClient.invalidateQueries({ queryKey: getEmailPreferencesQueryKey() });

      showNotification({
        color: 'green',
        title: 'Preferences updated',
        message: 'Your email preferences have been saved',
      });
    } catch (error) {
      showNotification({
        color: 'red',
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to save preferences',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleFrequencyChange = (value: string | null) => {
    if (!isUpdating && value) {
      const newFrequency = value as 'daily' | 'weekly' | 'never';
      setFrequency(newFrequency);
      handleUpdate(newFrequency);
    }
  };

  // Show loading state while fetching preferences
  if (isLoading && !initialPreferences) {
    return (
      <>
        <Title order={3} size="h6" opacity={0.9}>
          Email Preferences
        </Title>
        <Text size="sm" color="dimmed" mt="md">
          Loading preferences...
        </Text>
      </>
    );
  }

  const enabled = frequency !== 'never';

  return (
    <>
      <Title order={3} size="h6" opacity={0.9}>
        Email Preferences
      </Title>

      {!isEnabled('email') && (
        <Box mt="md">
          {/* Preferences stay editable: they apply once email is configured */}
          <FeatureNotConfigured feature="email" />
        </Box>
      )}

      <ItemGroup>
        <Item
          variant="switch"
          checked={enabled}
          onClick={() => handleFrequencyChange(enabled ? 'never' : 'weekly')}
        >
          <Item.Avatar>
            <IconMail size={24} />
          </Item.Avatar>
          <Item.Content>
            <Item.Title>Email Digests</Item.Title>
            <Item.Description>Get summaries of your mentions and automation stats</Item.Description>
          </Item.Content>
        </Item>

        {frequency !== 'never' && (
          <Item variant="default">
            <Item.Avatar>
              <IconSettings size={24} />
            </Item.Avatar>
            <Item.Content>
              <Item.Title>Email Frequency</Item.Title>
              <Item.Description pr="xl">
                Weekly emails are sent every Monday. Daily emails are sent every morning
              </Item.Description>
            </Item.Content>

            <Item.Side>
              <Select
                value={frequency}
                disabled={isUpdating || isLoading}
                onChange={handleFrequencyChange}
                data={[
                  { value: 'daily', label: 'Daily' },
                  { value: 'weekly', label: 'Weekly (Mondays)' },
                  { value: 'never', label: 'Never' },
                ]}
                style={{ marginTop: 8, maxWidth: 250 }}
              />
            </Item.Side>
          </Item>
        )}
      </ItemGroup>

      <Text size="xs" color="dimmed" mt="lg">
        💡 Tip: Email digests provide summaries of your mentions and automation activity. Changes
        are saved automatically.
      </Text>
    </>
  );
};
