import {
  em,
  rem,
  Menu,
  Affix,
  Text,
  Badge,
  Group,
  Tooltip,
  ActionIcon,
  Transition,
  useMantineTheme,
  getBreakpointValue,
} from '@mantine/core';
import {
  IconAB2,
  IconBolt,
  IconBell,
  IconCrown,
  IconClick,
  IconShield,
  IconAntenna,
  IconWebhook,
  IconLetterT,
  IconArrowFork,
  IconBrandReddit,
  IconMessageCircle,
} from '@tabler/icons-react';
import type { Icon } from '@tabler/icons-react';
import { useDisclosure, useMediaQuery } from '@mantine/hooks';

import { useApp } from '@app/ui-lib/contexts/AppContext';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { OptionalFeature, OPTIONAL_FEATURES } from '@app/constants/features';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { isSubscriptionExpired } from '@app/domains/Workspace/Workspace.utils/isSubscriptionExpired';

import {
  SubmenuAction,
  AutomationCanvasActionMsg,
} from '../Automation.types/AutomationCanvasActionMsg';
import { AutomationType } from '../Automation.types/AutomationType';

type Props = {
  visible?: AutomationType[];
  onMsg: (msg: AutomationCanvasActionMsg) => void;
};

type SubMenuItem = {
  label: string;
  icon: Icon;
  size: number;
  action: SubmenuAction;
  description: string;
  businessOnly?: boolean;
  /**
   * Optional feature whose env vars must be set for this block to be added
   */
  requiredFeature?: OptionalFeature;
};

type CommonToolbarItem = {
  label: string;
  icon: Icon;
  size: number;
};

type ToolbarItem =
  | (CommonToolbarItem & {
      type: 'condition';
      action: { type: 'condition_clicked' };
    })
  | (CommonToolbarItem & {
      type: 'action' | 'trigger';
      submenuItems: SubMenuItem[];
    });

const variants = {
  initial: { height: 'auto' },
  hover: { height: 'auto' },
};

const labelVariants = {
  initial: { y: 0 },
  hover: { y: 0, transition: { duration: 0.2, ease: 'easeOut' } },
};

const descriptionVariants = {
  initial: { opacity: 0, height: 0, y: 0 },
  hover: {
    y: -2,
    opacity: 1,
    height: 'auto',
    transition: { duration: 0.2, ease: 'easeOut' },
  },
};

const toolbarItems: ToolbarItem[] = [
  {
    label: 'Trigger',
    icon: IconBolt,
    size: 25,
    type: 'trigger',
    submenuItems: [
      {
        size: 20,
        label: 'New Mention',
        icon: IconAntenna,
        action: { type: 'keyword_mentions_trigger_clicked' },
        description: 'When a new keyword is mentioned',
      },
      {
        size: 20,
        label: 'New Reddit Post',
        icon: IconBrandReddit,
        action: { type: 'subreddit_trigger_clicked' },
        description: 'When a new post is created in a subreddit',
        businessOnly: true,
        requiredFeature: 'redditApi',
      },
    ],
  },
  {
    label: 'Action',
    icon: IconClick,
    size: 25,
    type: 'action',
    submenuItems: [
      {
        label: 'AI Agent',
        icon: IconLetterT,
        size: 20,
        action: { type: 'prompt_clicked' },
        description: 'Prompt an AI agent',
      },
      {
        label: 'Gatekeeper',
        icon: IconShield,
        size: 20,
        action: { type: 'guardrail_clicked' },
        description: 'Set content boundaries',
      },
      {
        label: 'Humaniser',
        icon: IconAB2,
        size: 20,
        action: { type: 'humaniser_clicked' },
        description: 'Make responses human-like',
      },
      {
        label: 'Post Reply',
        icon: IconMessageCircle,
        size: 20,
        action: { type: 'post_reply_clicked' },
        description: 'Join a conversation by posting',
      },
      {
        label: 'Get Notified',
        icon: IconBell,
        size: 20,
        action: { type: 'get_notified_clicked' },
        description: 'Send yourself a notification',
      },
      {
        label: 'Webhook',
        icon: IconWebhook,
        size: 20,
        action: { type: 'webhook_clicked' },
        description: 'Send data to external service',
      },
    ],
  },
  {
    label: 'Condition',
    icon: IconArrowFork,
    size: 22,
    action: { type: 'condition_clicked' },
    type: 'condition',
  },
];

type ToolbarButtonProps = {
  item: ToolbarItem;
  visible?: Props['visible'];
  onMsg: Props['onMsg'];
};

const ToolbarButton = ({ item, visible, onMsg }: ToolbarButtonProps) => {
  const [opened, handlers] = useDisclosure(false);
  const { isEnabled } = useFeatureFlags();

  const isDisabled = visible ? !visible.includes(item.type) : false;

  if ('submenuItems' in item && !isDisabled) {
    return (
      <Menu
        offset={10}
        shadow="md"
        withinPortal
        position="top"
        opened={opened}
        closeOnClickOutside
        onChange={handlers.toggle}
        styles={(t) => ({
          item: {
            '&:hover': {
              backgroundColor: t.colors.dark[9],
            },
          },
        })}
      >
        <Menu.Target>
          <Tooltip
            color="dark"
            label={item.label}
            disabled={opened}
            transitionProps={{
              duration: 100,
              transition: 'pop-bottom-right',
            }}
          >
            <ActionIcon size="lg" variant="light" onClick={handlers.toggle}>
              <item.icon stroke={2} size={item.size} opacity={isDisabled ? 0.2 : 0.6} />
            </ActionIcon>
          </Tooltip>
        </Menu.Target>

        <Menu.Dropdown
          pb="sm"
          sx={(t) => ({
            border: 0,
            minWidth: rem(150),
            background: t.colors.dark[8],
          })}
          onMouseLeave={handlers.close}
        >
          <Menu.Label>
            {item.type === 'action' ? 'ADD ACTION BLOCK' : 'ADD TRIGGER BLOCK'}
          </Menu.Label>

          {item.submenuItems.map((subItem) => {
            const isUnconfigured = subItem.requiredFeature
              ? !isEnabled(subItem.requiredFeature)
              : false;

            return (
              <Menu.Item
                my={3}
                px="xs"
                h={50}
                key={subItem.label}
                opacity={isUnconfigured ? 0.6 : 1}
                sx={{ cursor: isUnconfigured ? 'not-allowed' : undefined }}
                onClick={() => {
                  if (isUnconfigured) return;

                  onMsg({ type: subItem.action.type });
                  handlers.close();
                }}
                icon={
                  <ActionIcon
                    size="lg"
                    variant="light"
                    radius="md"
                    sx={{
                      border: 0,
                    }}
                  >
                    <subItem.icon stroke={2} size={subItem.size} opacity={isDisabled ? 0.2 : 0.6} />
                  </ActionIcon>
                }
              >
                <MotionStack
                  h="100%"
                  spacing={1}
                  variants={variants}
                  initial="initial"
                  whileHover="hover"
                >
                  <MotionBox variants={labelVariants}>
                    <Group spacing={5}>
                      <Text size="sm" color="gray.3">
                        {subItem.label}
                      </Text>

                      {isUnconfigured && (
                        <Badge size="xs" color="gray">
                          Not configured
                        </Badge>
                      )}

                      {subItem.businessOnly && !isUnconfigured && isBillingEnabled() && (
                        <Tooltip label="Business Only Feature" position="right" color="dark.6">
                          <Badge
                            size="xs"
                            color="yellow"
                            leftSection={
                              <IconCrown
                                size={14}
                                style={{
                                  marginTop: 2,
                                }}
                              />
                            }
                          >
                            Pro
                          </Badge>
                        </Tooltip>
                      )}
                    </Group>
                  </MotionBox>

                  <MotionBox variants={descriptionVariants}>
                    <Text size="xs" color="dimmed">
                      {subItem.requiredFeature && isUnconfigured
                        ? `Add ${OPTIONAL_FEATURES[subItem.requiredFeature].envVars.join(
                            ', '
                          )} to enable`
                        : subItem.description}
                    </Text>
                  </MotionBox>
                </MotionStack>
              </Menu.Item>
            );
          })}
        </Menu.Dropdown>
      </Menu>
    );
  }

  return (
    <Tooltip
      label={item.label}
      color="dark"
      transitionProps={{
        transition: 'pop-bottom-right',
        duration: 100,
      }}
    >
      <ActionIcon
        size="lg"
        variant="light"
        onClick={() => {
          if (!isDisabled) {
            if ('action' in item) {
              onMsg(item.action);
            }
          }
        }}
      >
        <item.icon stroke={2} size={item.size} opacity={isDisabled ? 0.2 : 0.6} />
      </ActionIcon>
    </Tooltip>
  );
};

export const AutomationCanvasToolbar = ({ visible, onMsg }: Props) => {
  const { workspace } = useApp();
  const theme = useMantineTheme();
  const sm = getBreakpointValue(theme.breakpoints.sm);
  const isMobileViewport = useMediaQuery(`(max-width: ${em(sm)})`);

  const requiresBottomPadding =
    workspace.subscription.type === 'NO_CC_TRIAL' ||
    isSubscriptionExpired(workspace.subscription, 'strict').result;

  return (
    <Affix
      w={isMobileViewport ? '70%' : 'max-content'}
      position={{ bottom: requiresBottomPadding ? 100 : 15, left: '50%' }}
      sx={(theme) => ({
        transform: 'translateX(-50%)',
        [`@media (min-width: ${theme.breakpoints.lg})`]: {
          transform: 'translateX(-50%) translateX(100px)',
        },
      })}
    >
      <Transition transition="slide-up" mounted>
        {(transitionStyles) => (
          <Group
            p={5}
            spacing="xl"
            position="apart"
            style={transitionStyles}
            sx={(t) => ({
              boxShadow: t.shadows.xl,
              borderRadius: t.radius.xl,
              backgroundColor: t.colors.dark[7],
            })}
          >
            {toolbarItems.map((item) => (
              <ToolbarButton key={item.label} item={item} visible={visible} onMsg={onMsg} />
            ))}
          </Group>
        )}
      </Transition>
    </Affix>
  );
};
