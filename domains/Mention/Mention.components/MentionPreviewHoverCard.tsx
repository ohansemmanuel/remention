import { IconEyeglass2 } from '@tabler/icons-react';
import { ActionIcon, HoverCard, useMantineTheme } from '@mantine/core';

import { Mention, MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';

import { MentionPreview } from './MentionPreview';

type Props = {
  mention: Mention;
  platform: MentionPlatform;
};

export const MentionPreviewHoverCard = ({ platform, mention }: Props) => {
  const theme = useMantineTheme();

  return (
    <HoverCard width={520} position="bottom" shadow="md" withArrow>
      <HoverCard.Target>
        <ActionIcon
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
          }}
          variant="subtle"
        >
          <IconEyeglass2 size={14} color={theme.colors.gray[6]} />
        </ActionIcon>
      </HoverCard.Target>
      <HoverCard.Dropdown
        sx={() => ({
          border: 0,
          backgroundColor: 'transparent',
        })}
      >
        <MentionPreview platform={platform} mention={mention} />
      </HoverCard.Dropdown>
    </HoverCard>
  );
};
