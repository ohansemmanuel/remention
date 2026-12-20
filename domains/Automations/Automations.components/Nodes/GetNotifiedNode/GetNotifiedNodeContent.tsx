import React from 'react';
import { Text, Group, Stack, Skeleton } from '@mantine/core';

import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { IntegrationAvatar } from '@app/domains/Integration/Integration.components/IntegrationAvatar';

import { GetNotifiedData } from './types';

type Props = {
  data: GetNotifiedData;
  selectedChannelName?: string;
};

export const GetNotifiedNodeContent = ({ data, selectedChannelName }: Props) => {
  const { platform, connectedAccountId } = data;

  return (
    <Stack spacing="md">
      <Group>
        <Text mr="auto" color="dimmed" size="sm">
          Channel
        </Text>

        {connectedAccountId && platform ? (
          <Group spacing="xs">
            <IntegrationAvatar integration={platform} size="xs" />
            <FadeIn key={connectedAccountId}>
              <Text size="sm">{selectedChannelName || 'Selected Channel'}</Text>
            </FadeIn>
          </Group>
        ) : (
          <Text color="red.5" italic size="sm">
            Select a channel
          </Text>
        )}
      </Group>
    </Stack>
  );
};

const Loading = () => (
  <Stack spacing="md">
    <Group>
      <Text mr="auto" color="dimmed">
        Channel
      </Text>

      <Skeleton height={15} width={150} />
    </Group>
  </Stack>
);

GetNotifiedNodeContent.Loading = Loading;
