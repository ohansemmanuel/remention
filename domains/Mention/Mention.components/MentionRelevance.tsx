import { useState } from 'react';
import { IconChevronDown } from '@tabler/icons-react';
import { Badge, Collapse, Flex, Image, Stack, Text, Tooltip } from '@mantine/core';
import { MentionBadgeRating } from './MentionBadgeRating';
import { EnrichedMention } from '../Mention.types/Mention';

const RELEVANCE_COLORS = {
  high: 'teal',
  medium: 'yellow',
  low: 'red',
} as const;

export const MentionRelevanceBadge = ({
  rating,
  label,
}: {
  rating: 'high' | 'medium' | 'low';
  label?: string;
}) => (
  <Badge
    color={RELEVANCE_COLORS[rating]}
    sx={{
      alignSelf: 'start',
    }}
    rightSection={<MentionBadgeRating rating={rating} />}
  >
    {label || `Rated ${rating}`}
  </Badge>
);

type RelevanceViewState = { kind: 'collapsed' } | { kind: 'expanded' };

export const MentionRelevance = ({ mention }: { mention: EnrichedMention }) => {
  const [viewState, setViewState] = useState<RelevanceViewState>({ kind: 'collapsed' });

  const isExpanded = viewState.kind === 'expanded';
  const toggle = () =>
    setViewState((current) =>
      current.kind === 'collapsed' ? { kind: 'expanded' } : { kind: 'collapsed' }
    );

  return (
    <Stack
      px="lg"
      py="xs"
      mx="auto"
      spacing={1}
      role="button"
      onClick={toggle}
      aria-expanded={isExpanded}
      sx={(t) => ({
        maxWidth: '90%',
        color: 'white',
        borderTopLeftRadius: 0,
        alignItems: 'flex-start',
        borderTopRightRadius: 0,
        opacity: mention.isRead ? 0.5 : 1,
        borderBottomLeftRadius: t.radius.xl,
        borderBottomRightRadius: t.radius.xl,
        background: `linear-gradient(to bottom, ${t.colors.dark[7]} 0%, ${t.colors.dark[9]} 100%)`,
        cursor: 'pointer',

        ':hover': {
          opacity: 1,
          background: `linear-gradient(to bottom, ${t.colors.dark[6]} 0%, ${t.colors.dark[8]} 100%)`,
        },
      })}
    >
      {/* Header: badge (left) + chevron (right) */}
      <Flex align="center" justify="space-between" w="100%">
        <MentionBadgeRating rating={mention.relevance.rating} active={isExpanded} />

        <IconChevronDown
          size={18}
          opacity={0.5}
          style={{
            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 200ms ease',
          }}
        />
      </Flex>

      {/* Body: reason inside collapse */}
      <Collapse in={isExpanded}>
        <Flex mt="xs" align="flex-start">
          <Tooltip color="dark" position="bottom" label="Remention AI">
            <Image
              mr="xs"
              mt="xs"
              width={25}
              height={25}
              radius="50%"
              src="/images/brand/icon.png"
            />
          </Tooltip>

          <Stack pt="xs" spacing={4}>
            <Text size="sm" color="gray.5">
              {mention.relevance.reason}
            </Text>
          </Stack>
        </Flex>
      </Collapse>
    </Stack>
  );
};
