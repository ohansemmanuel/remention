import React from 'react';
import { IconActivityHeartbeat } from '@tabler/icons-react';
import { Text, Stack, Title, Center, Group, Loader, useMantineTheme } from '@mantine/core';

import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { TextButton } from '@app/ui-lib/components/TextButton';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';
import { MentionItem } from '@app/domains/Mention/Mention.components/MentionItem';
import { Mention, EnrichedMention } from '@app/domains/Mention/Mention.types/Mention';

type Platform = (typeof platforms)[number];

type Props = {
  platform: Platform;
  workspace: Workspace;
  mentions: EnrichedMention[];
  handleMentionClick: (payload: { mention: Mention }) => void;
  onLearnMoreClick: () => void;
  /**
   * Omitted when the instance has no support channel (Crisp or support email)
   */
  onContactUsClick?: () => void;
  onMarkAsRead?: (mention: Mention) => void;
  isMarkingAsRead?: boolean;
};

const BackgroundProcessingEmptyState = ({
  onLearnMoreClick,
  onContactUsClick,
}: {
  onLearnMoreClick: () => void;
  onContactUsClick?: () => void;
}) => {
  const theme = useMantineTheme();

  return (
    <Center>
      <Stack align="center" my="xl" spacing="xs">
        <IconActivityHeartbeat size={50} color={theme.colors.pink[2]} opacity={0.5} />
        <Title order={6}>Fetching mentions for your keywords</Title>
        <Group>
          <Text color="dimmed" size="sm">
            Keep calm, our AI agents are scanning for relevant mentions
          </Text>
          <Loader size="xs" color="pink" />
        </Group>
        <Group spacing={2}>
          <TextButton size="xs" onClick={onLearnMoreClick}>
            Learn more
          </TextButton>

          {onContactUsClick && (
            <>
              <Text size="xs" color="dimmed">
                or
              </Text>

              <TextButton size="xs" onClick={onContactUsClick}>
                Contact us
              </TextButton>

              <Text size="xs" color="dimmed">
                If you suspect there&apos;s a problem
              </Text>
            </>
          )}
        </Group>
      </Stack>
    </Center>
  );
};

export const MentionGroup = ({
  handleMentionClick,
  mentions,
  platform,
  onLearnMoreClick,
  onContactUsClick,
  onMarkAsRead,
  isMarkingAsRead,
}: Props) => {
  return (
    <Stack spacing="xs">
      {mentions.length > 0 ? (
        <MentionItem
          mentions={mentions}
          platform={platform}
          handleMentionClick={handleMentionClick}
          onMarkAsRead={onMarkAsRead}
          isMarkingAsRead={isMarkingAsRead}
        />
      ) : (
        <FadeIn key="background-processing-empty-state">
          <BackgroundProcessingEmptyState
            onLearnMoreClick={onLearnMoreClick}
            onContactUsClick={onContactUsClick}
          />
        </FadeIn>
      )}
    </Stack>
  );
};
