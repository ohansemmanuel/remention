import {
  rem,
  Box,
  em,
  Text,
  Group,
  Image,
  Badge,
  Anchor,
  MediaQuery,
  useMantineTheme,
  getBreakpointValue,
} from '@mantine/core';
import React from 'react';
import { capitalize } from 'radash';
import { useHover } from '@mantine/hooks';
import { Clock } from 'tabler-icons-react';
import { formatDistanceToNow } from 'date-fns';
import Highlighter from 'react-highlight-words';
import { parseEmojiShortcodes } from '@app/utils/parseEmojiShortcodes';

import {
  Mention,
  EnrichedMention,
  MentionPlatform,
} from '@app/domains/Mention/Mention.types/Mention';
import { Item } from '@app/ui-lib/components/Item';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';

import { MentionEngagement } from './MentionEngagement';
import { MentionPreviewHoverCard } from './MentionPreviewHoverCard';

import { getMentionContent } from '../Mention.utils/getMentionContent';
import { getMentionAuthorDetails } from '../Mention.utils/getMentionAuthorDetails';
import { MentionImages } from './MentionImages';

type Props = {
  actionLabel?: string;
  onClick: () => void;
  platform: MentionPlatform;
  mention: Mention | EnrichedMention;

  showPreview?: boolean;
  isMarkingAsRead?: boolean;
  onMarkAsRead?: (mention: Mention) => void;
};

export const BaseMentionItem = ({
  mention,
  platform,
  onClick,
  showPreview = false,
  actionLabel = 'Reply',
  isMarkingAsRead = false,
  onMarkAsRead = () => {},
}: Props) => {
  const theme = useMantineTheme();
  const { hovered, ref: contentContainerRef } = useHover();
  const mobileBreakpoint = getBreakpointValue(theme.breakpoints.md);

  const { content, media, tag } = getMentionContent(mention);
  const { profileImageUrl } = getMentionAuthorDetails(mention);

  const titleHighlightStyles = {
    color: theme.colors.pink[1],
    padding: 0,
    borderRadius: '10px',
    backgroundColor: 'transparent',
  };

  const bodyHighlightStyles = {
    color: 'white',
    padding: '2px 8px',
    borderRadius: '10px',
    backgroundColor: theme.colors.gray[9],
  };

  const getContentContainerOpacity = () => {
    if (hovered) {
      return 1;
    }

    if (mention.isRead) {
      return 0.6;
    }

    return 1;
  };

  return (
    <Item
      key={mention.id}
      onClick={onClick}
      actionLabel={actionLabel}
      {...(mention.isRead ? { actionLabelColor: 'gray', actionLabelColorUnit: 7 } : {})}
    >
      <Item.Avatar size="lg" opacity={mention.isRead ? 0.4 : 1}>
        {profileImageUrl ? (
          <Image src={profileImageUrl} alt="Profile" radius="50%" />
        ) : (
          <PlatformAvatar platform={mention.platform} size="sm" />
        )}
      </Item.Avatar>

      <Item.Content>
        <Box opacity={getContentContainerOpacity()} ref={contentContainerRef}>
          <Anchor
            target="_blank"
            href={mention.url}
            sx={{
              color: 'unset',
              ':hover': { textDecoration: 'underline' },
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <Item.Title>
              <Highlighter
                searchWords={[mention.keyword]}
                textToHighlight={mention.title}
                highlightStyle={titleHighlightStyles}
              />
            </Item.Title>
          </Anchor>

          {/* Right now, tag only exists primarily for Reddit */}
          {tag && (
            <Badge color="yellow" size="xs">
              {parseEmojiShortcodes(tag)}
            </Badge>
          )}

          <Item.Description truncate sx={{ wordBreak: 'break-word' }} color="gray.6">
            <Highlighter
              textToHighlight={content}
              searchWords={[mention.keyword]}
              highlightStyle={bodyHighlightStyles}
            />
          </Item.Description>

          <MentionImages images={media?.images} />

          {/* NB: minHeight prevents layout shift for platforms where no bottom actions are rendered */}
          <Group
            mt="xl"
            mih={30}
            w="100%"
            h="100%"
            align="center"
            position="apart"
            sx={{
              position: 'relative',
            }}
          >
            {mention.timestamp && (
              <Group spacing={rem(4)} align="center" noWrap>
                <Clock size={14} color={theme.colors.gray[6]} />
                <Text size="xs" color="gray.6">
                  {capitalize(`${formatDistanceToNow(mention.timestamp)} ago`)}
                </Text>
              </Group>
            )}

            <MentionEngagement mention={mention} />

            {showPreview && (
              <MediaQuery smallerThan="md" styles={{ display: 'none' }}>
                {/* Extra BOX needed for MediaQuery to work properly */}
                <Box>
                  <MentionPreviewHoverCard platform={platform} mention={mention} />
                </Box>
              </MediaQuery>
            )}

            <Box ml="auto" />

            <Box
              sx={{
                [`@media (min-width: ${em(mobileBreakpoint - 1)})`]: {
                  position: 'absolute',
                  right: -50,
                },
              }}
            >
              {!hovered && mention.keyword && (
                <Badge size="sm" color="gray" variant="light">
                  {mention.keyword}
                </Badge>
              )}

              {hovered && !mention.isRead && (
                <TranslucentButton
                  size="xs"
                  compact
                  loading={isMarkingAsRead}
                  disabled={isMarkingAsRead}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMarkAsRead(mention);
                  }}
                >
                  Mark as read
                </TranslucentButton>
              )}
            </Box>
          </Group>
        </Box>
      </Item.Content>
    </Item>
  );
};
