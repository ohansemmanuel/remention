import {
  IconDots,
  IconCopy,
  IconBolt,
  IconTrash,
  IconChecks,
  IconPlayerPause,
} from '@tabler/icons-react';
import { useHover } from '@mantine/hooks';
import React, { useRef, useEffect } from 'react';
import {
  Box,
  Text,
  Menu,
  Anchor,
  Tooltip,
  Skeleton,
  ActionIcon,
  useMantineTheme,
} from '@mantine/core';

import { LIST_VARIANT } from '@app/constants/motion';
import { assertNever } from '@app/utils/assertNever';
import { OptionalFeature } from '@app/constants/features';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';

import { AutomationId } from '../Automation.types/AutomationId';
import { AutomationStatus } from '../Automation.types/AutomationDTO';
import { useAutomationBackground } from '../Automation.hooks/useAutomationBackground';

import { NotConfiguredTemplateBadge } from './NotConfiguredTemplateBadge';
import { BusinessOnlyTemplateBadge } from './BusinessOnlyTemplateBadge';

type BaseAutomationCardProps = {
  title: string;
  index: number;
  description?: string;
  backgroundColor?: string;
  imageUrl?: string;
  businessOnly?: boolean;
};

type MutationState = 'idle' | 'deleting' | 'publishing' | 'pausing' | 'duplicating';

type UserDefinedAutomationCardProps = BaseAutomationCardProps & {
  variant: 'user_defined';
  id: AutomationId;
  status: AutomationStatus;
  mutationState: MutationState;
  onDelete: (automationId: AutomationId) => void;
  onPublish: (automationId: AutomationId) => void;
  onPause: (automationId: AutomationId) => void;
  onDuplicate: (automationId: AutomationId) => void;
};

type TemplateAutomationCardProps = BaseAutomationCardProps & {
  variant: 'template';
  /**
   * Optional feature the template needs that this server has not configured
   */
  notConfiguredFeature?: OptionalFeature | null;
};

type AutomationCardProps = UserDefinedAutomationCardProps | TemplateAutomationCardProps;

const renderMenuItemsByStatus = (props: UserDefinedAutomationCardProps) => {
  const { status, id, onPublish, onPause, mutationState } = props;
  const isIdle = mutationState === 'idle';

  switch (status) {
    case 'LIVE':
      return (
        <Menu.Item
          disabled={!isIdle}
          icon={<IconPlayerPause size={20} />}
          onClick={() => onPause(id)}
        >
          Pause
        </Menu.Item>
      );

    case 'DRAFT':
    case 'PAUSED':
      return (
        <Menu.Item disabled={!isIdle} icon={<IconBolt size={20} />} onClick={() => onPublish(id)}>
          Publish
        </Menu.Item>
      );

    case 'COMPLETED':
      return null;

    default:
      return assertNever(status);
  }
};

const renderMenu = (props: AutomationCardProps) => {
  switch (props.variant) {
    case 'template':
      return null;

    case 'user_defined': {
      const isIdle = props.mutationState === 'idle';

      return (
        <Menu
          shadow="md"
          width={200}
          trigger="hover"
          closeOnItemClick={false}
          position="bottom-end"
          styles={(t) => ({
            dropdown: {
              backgroundColor: t.colors.dark[7],
            },
          })}
        >
          <Menu.Target>
            <ActionIcon
              size="md"
              radius="xl"
              color="dark.8"
              variant="filled"
              disabled={!isIdle}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <IconDots size={20} color="white" />
            </ActionIcon>
          </Menu.Target>

          <Menu.Dropdown
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            sx={(t) => ({
              border: 0,
              background: t.colors.dark[8],
            })}
          >
            {renderMenuItemsByStatus(props)}

            <Menu.Item
              disabled={!isIdle}
              icon={<IconCopy size={20} />}
              onClick={() => props.onDuplicate(props.id)}
            >
              Duplicate
            </Menu.Item>

            <Menu.Item
              color="red"
              disabled={!isIdle}
              icon={<IconTrash size={20} color="red" />}
              onClick={() => props.onDelete(props.id)}
            >
              Delete
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      );
    }

    default:
      return assertNever(props);
  }
};

export const AutomationCard = (props: AutomationCardProps) => {
  const theme = useMantineTheme();
  const { hovered, ref } = useHover();

  const automationBackground = useAutomationBackground();

  const getRandomBackgroundColor = () => {
    /**
     * Prefer vibrant colors, exclude grayscale
     */
    const preferredColorKeys = Object.keys(theme.colors).filter(
      (key) => !['dark', 'gray'].includes(key)
    );
    const randomColorKey =
      preferredColorKeys[Math.floor(Math.random() * preferredColorKeys.length)];

    const colorShades = theme.colors[randomColorKey];
    /**
     * Choose from mid-to-darker shades (indices 4-7)
     * for better gradient start in dark mode
     */
    const minShadeIndex = 4;
    const maxShadeIndex = 7;
    const randomShadeIndex =
      Math.floor(Math.random() * (maxShadeIndex - minShadeIndex + 1)) + minShadeIndex;

    return colorShades[randomShadeIndex];
  };

  const resolvedBackgroundColor = useRef(props.backgroundColor || getRandomBackgroundColor());

  useEffect(() => {
    if (automationBackground) {
      if (hovered) {
        automationBackground.setBackgroundColor(props.backgroundColor || 'transparent');
      }
    }
  }, [hovered, automationBackground]);

  return (
    <MotionBox
      p={2}
      pb={0}
      whileTap={{ scale: 0.95 }}
      variants={LIST_VARIANT.child}
      ref={ref}
      sx={(t) => ({
        position: 'relative',
        overflow: 'hidden',
        borderRadius: `${t.radius.md} ${t.radius.md} 0 0`,
        background: `linear-gradient(to bottom, ${resolvedBackgroundColor.current}, ${t.colors.dark[9]} 95%)`,
      })}
    >
      {(() => {
        switch (props.variant) {
          case 'user_defined':
            return (
              <>
                {hovered && (
                  <Box
                    sx={{
                      position: 'absolute',
                      top: 10,
                      right: 10,
                      zIndex: 10,
                    }}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                  >
                    {renderMenu(props)}
                  </Box>
                )}

                <Box
                  sx={{
                    bottom: 5,
                    right: 15,
                    zIndex: 10,
                    position: 'absolute',
                  }}
                >
                  {(() => {
                    switch (props.status) {
                      case 'LIVE':
                        return (
                          <Tooltip label="Live" color="dark.8">
                            <ActionIcon bg="gray.8" variant="filled">
                              <IconBolt size={20} color={theme.colors.gray[6]} />
                            </ActionIcon>
                          </Tooltip>
                        );

                      case 'PAUSED':
                        return (
                          <Tooltip label="Paused" color="dark.8">
                            <ActionIcon bg="gray.8" variant="filled">
                              <IconPlayerPause size={20} color={theme.colors.gray[6]} />
                            </ActionIcon>
                          </Tooltip>
                        );

                      case 'COMPLETED':
                        return (
                          <Tooltip label="Completed" color="dark.8">
                            <ActionIcon bg="gray.8" variant="filled">
                              <IconChecks size={20} color={theme.colors.gray[6]} />
                            </ActionIcon>
                          </Tooltip>
                        );

                      case 'DRAFT':
                      default:
                        return null;
                    }
                  })()}
                </Box>
              </>
            );

          case 'template':
            return (
              <>
                {props.businessOnly && (
                  <Box
                    sx={{
                      bottom: 5,
                      right: 15,
                      zIndex: 10,
                      position: 'absolute',
                    }}
                  >
                    <BusinessOnlyTemplateBadge />
                  </Box>
                )}

                {props.notConfiguredFeature && (
                  <Box
                    sx={{
                      bottom: 5,
                      right: props.businessOnly ? 45 : 15,
                      zIndex: 10,
                      position: 'absolute',
                    }}
                  >
                    <NotConfiguredTemplateBadge feature={props.notConfiguredFeature} />
                  </Box>
                )}
              </>
            );

          default:
            return assertNever(props);
        }
      })()}

      <MotionStack
        p="xs"
        pb={0}
        spacing={3}
        bg="dark.7"
        sx={(t) => ({
          borderRadius: t.radius.md,
        })}
        whileHover={{
          y: 10,
          x: 20,
          rotate: props.index % 2 === 0 ? 3 : -3,
        }}
      >
        <Text size="sm" fw={500} c="white" opacity={0.8}>
          {props.title}
        </Text>

        {props.description && (
          <Box maw={230}>
            <Text size="xs" c="dimmed" lineClamp={1}>
              {props.description}
            </Text>
          </Box>
        )}

        <Box mt="xs">
          {props.imageUrl ? (
            <Box
              h={120}
              w={230}
              component="img"
              src={props.imageUrl}
              sx={{
                objectFit: 'cover',
                borderRadius: `${theme.radius.md} ${theme.radius.md} 0 0`,
              }}
            />
          ) : (
            <Box
              h={120}
              w={230}
              sx={(t) => ({
                backgroundColor: t.colors.dark[4],
                borderRadius: `${theme.radius.md} ${theme.radius.md} 0 0`,
              })}
            />
          )}
        </Box>
      </MotionStack>
    </MotionBox>
  );
};

const Loading = () => {
  const theme = useMantineTheme();

  return (
    <Box
      p={2}
      pb={0}
      sx={(t) => ({
        overflow: 'hidden',
        borderRadius: `${t.radius.md} ${t.radius.md} 0 0`,
        backgroundColor: t.colors.dark[8], // Use a static background for skeleton
      })}
    >
      <Box
        p="xs"
        pb={0}
        sx={(t) => ({
          bg: 'dark.7',
          borderRadius: `${t.radius.md} ${t.radius.md} 0 0`,
        })}
      >
        <Skeleton height={Number(theme.fontSizes.sm) * 1.5} width="70%" mb={3} />
        <Skeleton height={Number(theme.fontSizes.xs) * 1.5} width="90%" mb="xs" />

        <Skeleton
          h={150}
          w={240}
          sx={(t) => ({
            borderRadius: `${t.radius.md} ${t.radius.md} 0 0`,
          })}
        />
      </Box>
    </Box>
  );
};

AutomationCard.Loading = Loading;
