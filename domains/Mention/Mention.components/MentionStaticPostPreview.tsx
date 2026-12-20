import {
  rem,
  Box,
  Badge,
  Group,
  Text,
  Menu,
  Stack,
  Image,
  Button,
  Avatar,
  Anchor,
  useMantineTheme,
  TypographyStylesProvider,
} from '@mantine/core';
import { forwardRef, useMemo } from 'react';
import tinycolor from 'tinycolor2';
import { Carousel } from '@mantine/carousel';
import { createAvatar } from '@dicebear/core';
import { lorelei } from '@dicebear/collection';
import { DotsVertical } from 'tabler-icons-react';

import { IconExternalLink, IconPlayerPlayFilled, IconTag } from '@tabler/icons-react';
import { sanitizePostHtml } from '@app/utils/sanitizePostHtml';
import { parseEmojiShortcodes } from '@app/utils/parseEmojiShortcodes';

import { EnrichedMention, Mention } from '../Mention.types/Mention';
import { getMentionContent } from '../Mention.utils/getMentionContent';
import { getMentionAuthorDetails } from '../Mention.utils/getMentionAuthorDetails';

const formatVideoLength = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;

  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  return `${m}:${String(s).padStart(2, '0')}`;
};

const YoutubeVideoPreview = ({
  url,
  thumbnail,
  title,
  videoLength,
}: {
  url: string;
  thumbnail: string;
  title?: string;
  videoLength?: number | null;
}) => (
  <Anchor href={url} target="_blank" sx={{ textDecoration: 'none', display: 'block' }}>
    <Box
      sx={(t) => ({
        height: 220,
        overflow: 'hidden',
        position: 'relative',
        borderRadius: t.radius.md,
        cursor: 'pointer',
        '&:hover .yt-play-btn': {
          transform: 'translate(-50%, -50%) scale(1.1)',
        },
      })}
    >
      <Image
        src={thumbnail}
        fit="cover"
        height={220}
        alt={title || 'Video thumbnail'}
        sx={{ position: 'relative' }}
      />
      <Box
        className="yt-play-btn"
        sx={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 56,
          height: 56,
          borderRadius: '50%',
          backgroundColor: 'rgba(0, 0, 0, 0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 2,
          transition: 'transform 150ms ease',
          backdropFilter: 'blur(4px)',
        }}
      >
        <IconPlayerPlayFilled size={28} color="white" />
      </Box>
      {videoLength != null && (
        <Badge
          size="sm"
          radius="sm"
          variant="filled"
          sx={{
            position: 'absolute',
            bottom: 8,
            right: 8,
            zIndex: 2,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            color: 'white',
            fontWeight: 500,
            fontSize: 12,
            letterSpacing: 0.3,
          }}
        >
          {formatVideoLength(videoLength)}
        </Badge>
      )}
    </Box>
  </Anchor>
);

type Props = {
  mention: Mention | EnrichedMention;
  onLabelMentionClick: () => void;
};

export const MentionStaticPostContent = ({
  content,
  postUrl,
  contentHtml,
}: {
  content?: string;
  postUrl?: string;
  contentHtml?: string | null;
}) => {
  // Third-party HTML: sanitise before rendering (null during SSR, so plain text is used)
  const safeContentHtml = useMemo(
    () => (contentHtml ? sanitizePostHtml(contentHtml, { postUrl }) : null),
    [contentHtml, postUrl]
  );

  if (safeContentHtml) {
    return (
      <TypographyStylesProvider
        sx={{
          hyphens: 'auto',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          wordBreak: 'break-word',
          minWidth: 0,
          '& *': {
            minWidth: 0,
            hyphens: 'auto',
            wordBreak: 'break-word',
            overflowWrap: 'anywhere',
          },
          '& a': {
            minWidth: 0,
            hyphens: 'auto',
            overflowWrap: 'anywhere',
            wordBreak: 'break-word',
          },
        }}
      >
        <div dangerouslySetInnerHTML={{ __html: safeContentHtml }} />
      </TypographyStylesProvider>
    );
  }

  return (
    <Text
      sx={{
        minWidth: 0,
        hyphens: 'auto',
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        overflowWrap: 'anywhere',
      }}
    >
      {content}
    </Text>
  );
};

export const MentionStaticPostPreview = forwardRef<HTMLDivElement, Props>(
  ({ mention, onLabelMentionClick }, ref) => {
    const theme = useMantineTheme();

    const { content, contentHtml, title, tag, media, subreddit } = getMentionContent(mention);

    const { username, profileImageUrl, profileUrl, handle, displayName, userTitle } =
      getMentionAuthorDetails(mention);

    const defaultAvatar = useMemo(
      () =>
        createAvatar(lorelei, {
          size: 128,
          seed: (username || handle || profileUrl) ?? 'default',
        }).toDataUri(),
      []
    );

    const resolvedDisplayName = displayName || username || handle || userTitle;

    const shouldShowPlatformTitle =
      mention.platform === 'reddit' ||
      mention.platform === 'facebook' ||
      mention.platform === 'youtube';

    return (
      <Stack spacing="xs" ref={ref}>
        <Group position="apart" noWrap>
          <Group spacing={5}>
            <Avatar src={profileImageUrl ?? defaultAvatar} radius="50%" size="md" />
            <Stack spacing={1}>
              {subreddit && (
                <Anchor
                  size="xs"
                  fw={600}
                  color="gray.4"
                  target="_blank"
                  href={`https://www.reddit.com/r/${subreddit}`}
                  sx={(t) => ({
                    '&:hover': {
                      color: t.colors.pink[5],
                    },
                  })}
                >
                  {`r/${subreddit}`}
                </Anchor>
              )}

              {profileUrl && (
                <Anchor
                  size="xs"
                  fw={600}
                  color="gray.6"
                  href={profileUrl}
                  target="_blank"
                  sx={(t) => ({
                    '&:hover': {
                      color: t.colors.pink[5],
                    },
                  })}
                >
                  {resolvedDisplayName}
                </Anchor>
              )}
            </Stack>
          </Group>

          <Menu
            shadow="md"
            width={200}
            withinPortal
            position="bottom-end"
            transitionProps={{ transition: 'pop' }}
          >
            <Menu.Target>
              <Button compact size="xs" color="dark" variant="light">
                <DotsVertical size={20} color={theme.colors.pink[4]} />
              </Button>
            </Menu.Target>

            <Menu.Dropdown
              sx={(t) => ({
                border: 0,
                minWidth: rem(150),
                background: t.colors.dark[7],
              })}
            >
              <Menu.Label>Action</Menu.Label>

              <Menu.Item
                component="a"
                target="_blank"
                href={mention.url}
                icon={<IconExternalLink size={14} />}
                sx={() => ({
                  '&:hover': {
                    textDecoration: 'none',
                  },
                })}
              >
                View Post
              </Menu.Item>

              <Menu.Item icon={<IconTag size={14} />} onClick={onLabelMentionClick}>
                Label Mention
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>

        {/* Title */}
        {shouldShowPlatformTitle && (
          <Anchor
            fw={500}
            size="lg"
            color="gray.2"
            href={mention.url}
            target="_blank"
            sx={(t) => ({
              minWidth: 0,
              hyphens: 'auto',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
              '&:hover': {
                color: t.colors.pink[5],
              },
            })}
          >
            {title}
          </Anchor>
        )}

        {/* Tag and Labels */}
        <Group spacing="md">
          {tag && (
            <Group>
              <Badge color="yellow" size="xs">
                {parseEmojiShortcodes(tag)}
              </Badge>
            </Group>
          )}

          {/* Labels */}
          <Group onClick={onLabelMentionClick} spacing={3} sx={{ cursor: 'pointer' }}>
            {mention.labels?.slice(0, 1).map((l) => {
              const bgColor = l.color ?? 'pink';
              const readableColor = tinycolor
                .mostReadable(bgColor, [bgColor], {
                  includeFallbackColors: true,
                  level: 'AAA',
                  size: 'small',
                })
                .toHexString();

              return (
                <>
                  <Badge
                    size="xs"
                    onClick={onLabelMentionClick}
                    leftSection={
                      <IconTag
                        size={13}
                        stroke={2}
                        color={readableColor}
                        style={{
                          paddingTop: 2,
                        }}
                      />
                    }
                    sx={{
                      color: readableColor,
                      backgroundColor: bgColor,
                    }}
                  >
                    {l.value.slice(0, 20) + (l.value.length > 20 ? '...' : '')}
                  </Badge>

                  {mention.labels?.length && mention.labels.length > 1 && (
                    <Text fw={600} size="xs" opacity={0.7}>
                      +{mention.labels.length - 1}
                    </Text>
                  )}
                </>
              );
            })}
          </Group>
        </Group>

        {(() => {
          switch (mention.platform) {
            case 'youtube':
              return media?.images && media.images[0] ? (
                <YoutubeVideoPreview
                  url={mention.url}
                  thumbnail={media.images[0]}
                  title={title}
                  videoLength={
                    'metadata' in mention && mention.metadata && 'videoLength' in mention.metadata
                      ? mention.metadata.videoLength
                      : undefined
                  }
                />
              ) : null;

            default:
              return (
                <>
                  <MentionStaticPostContent
                    content={content}
                    postUrl={mention.url}
                    contentHtml={contentHtml}
                  />

                  {media?.images && media.images.length > 0 && (
                    <Carousel
                      mx="auto"
                      w="100%"
                      maw="100%"
                      height={300}
                      align="start"
                      slideGap="md"
                      slideSize="100%"
                      bg="transparent"
                      withIndicators={media.images.length > 1}
                      withControls={media.images.length > 1}
                    >
                      {media.images.map((image, index) => (
                        <Carousel.Slide key={index}>
                          <Box
                            sx={(t) => ({
                              height: 300,
                              overflow: 'hidden',
                              position: 'relative',
                              width: '100% !important',
                              borderRadius: t.radius.md,
                            })}
                          >
                            <Box
                              sx={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                filter: 'blur(20px)',
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                                backgroundImage: `url(${image})`,
                                transform: 'scale(1.1)',
                              }}
                            />
                            <Image
                              src={image}
                              fit="contain"
                              height={300}
                              alt={`Post image ${index + 1}`}
                              sx={{
                                zIndex: 1,
                                position: 'relative',
                              }}
                            />
                          </Box>
                        </Carousel.Slide>
                      ))}
                    </Carousel>
                  )}
                </>
              );
          }
        })()}
      </Stack>
    );
  }
);
