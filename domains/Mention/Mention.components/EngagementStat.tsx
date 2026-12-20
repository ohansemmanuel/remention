import React from 'react';
import { useHover } from '@mantine/hooks';
import { ArrowUp, Eye, Heart, MessageCircle2, Repeat, Star } from 'tabler-icons-react';
import { rem, Group, Text, Tooltip, ActionIcon, useMantineTheme } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';
import { getReadableNumeralCount } from '@app/ui-lib/utils/getReadableNumeralCount';

import { NormalizedEngagement } from '../Mention.utils/getMentionEngagement';

type Props = {
  count: number;
  hoverColor?: string;
  label: keyof NormalizedEngagement;
};

const getLabel = (label: keyof NormalizedEngagement) => {
  switch (label) {
    case 'likes':
      return 'like';

    case 'comments':
      return 'comment';

    case 'shares':
      return 'share';

    case 'views':
      return 'view';

    case 'upvotes':
      return 'upvote';

    case 'postKarma':
      return 'post karma';

    default:
      return assertNever(label);
  }
};

const getPluralLabel = (label: keyof NormalizedEngagement) => {
  switch (label) {
    case 'likes':
      return 'likes';

    case 'comments':
      return 'comments';

    case 'shares':
      return 'shares';

    case 'views':
      return 'views';

    case 'upvotes':
      return 'upvotes';

    case 'postKarma':
      return 'post karma';

    default:
      return assertNever(label);
  }
};

type EngagementIconProps = {
  label: keyof NormalizedEngagement;
  fill?: string;
};

const EngagementIcon = ({ label, fill }: EngagementIconProps) => {
  const theme = useMantineTheme();

  const defaultColor = fill || theme.colors.gray[6];
  const resolvedFill = fill || 'none';

  switch (label) {
    case 'likes':
      return <Heart size={14} color={defaultColor} fill={resolvedFill} />;

    case 'comments':
      return <MessageCircle2 size={14} color={defaultColor} fill={resolvedFill} />;

    case 'shares':
      return <Repeat size={14} color={defaultColor} fill={resolvedFill} />;

    case 'views':
      return <Eye size={14} color={defaultColor} fill={resolvedFill} />;

    case 'upvotes':
      return <ArrowUp size={14} color={defaultColor} fill={resolvedFill} />;

    case 'postKarma':
      return <Star size={14} color={defaultColor} fill={resolvedFill} />;

    default:
      return assertNever(label);
  }
};

export const EngagementStat = ({ count, label, hoverColor }: Props) => {
  const theme = useMantineTheme();
  const { hovered, ref } = useHover();

  const readableCount = getReadableNumeralCount(count);
  const finalHoverColor = hoverColor || theme.colors.pink[6];

  return (
    <Tooltip
      withArrow
      color="dark.7"
      label={`${readableCount} ${count === 1 ? getLabel(label) : getPluralLabel(label)}`}
    >
      <Group spacing={rem(1)} align="center" ref={ref} noWrap>
        <ActionIcon size="sm" bg="transparent" p={0} m={0}>
          <EngagementIcon label={label} fill={hovered ? finalHoverColor : undefined} />
        </ActionIcon>

        <Text size="xs" color={hovered ? finalHoverColor : 'gray.6'} p={0} m={0} pt={1}>
          {readableCount}
        </Text>
      </Group>
    </Tooltip>
  );
};
