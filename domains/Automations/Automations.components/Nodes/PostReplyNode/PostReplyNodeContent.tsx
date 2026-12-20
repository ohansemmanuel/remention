import React from 'react';
import { Text, Group, Stack, Skeleton } from '@mantine/core';

import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';

import { PostReplyData } from './types';

type Props = {
  data: PostReplyData;
  selectedAccountName?: string;
};

export const PostReplyNodeContent = ({ data, selectedAccountName }: Props) => {
  return (
    <Stack spacing="md">
      <Group>
        <Text mr="auto" color="dimmed" size="sm">
          Account
        </Text>

        {data.connectedAccountId && data.platform ? (
          <Group spacing={4}>
            <PlatformAvatar platform={data.platform as MentionPlatform} size="xs" />
            <FadeIn key={data.connectedAccountId}>
              <Text size="sm">{selectedAccountName || 'Selected Account'}</Text>
            </FadeIn>
          </Group>
        ) : (
          <Text color="red.5" italic size="sm">
            Select an account
          </Text>
        )}
      </Group>
    </Stack>
  );
};

const Loading = () => {
  return (
    <Stack spacing="md">
      <Group mt="md">
        <Text mr="auto" color="dimmed">
          Account
        </Text>

        <Skeleton height={24} width={150} />
      </Group>
    </Stack>
  );
};

PostReplyNodeContent.Loading = Loading;
