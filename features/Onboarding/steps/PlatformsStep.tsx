import {
  Box,
  Text,
  Group,
  Space,
  Title,
  Button,
  Tooltip,
  SimpleGrid,
  ActionIcon,
  useMantineTheme,
} from '@mantine/core';
import { UseFormReturnType } from '@mantine/form';
import { IconArrowLeft, IconCheck, IconCrown, IconInfoCircle } from '@tabler/icons-react';

import { LIST_VARIANT } from '@app/constants/motion';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { MentionPlatform } from '@app/domains/Mention/Mention.types/Mention';
import { platforms } from '@app/domains/Mention/Mention.constants/platforms';
import { MotionUnstyledButton } from '@app/ui-lib/components/MotionUnstyledButton';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';

import type { OnboardingFormValues } from '../types';

const AVAILABLE_PLATFORMS = platforms.filter((p) => p.type !== 'tiktok' && p.type !== 'instagram');

type Props = {
  form: UseFormReturnType<OnboardingFormValues>;
  unavailablePlatforms: string[];
  onNext: () => void;
  onPrevious: () => void;
};

export const PlatformsStep = ({ form, unavailablePlatforms, onNext, onPrevious }: Props) => {
  const theme = useMantineTheme();
  const { getUnconfiguredPlatformFeature } = useFeatureFlags();

  const unconfiguredFeature = AVAILABLE_PLATFORMS.map((p) =>
    getUnconfiguredPlatformFeature(p.type)
  ).find((feature) => feature !== null);

  const hasSelectedPaidPlatform = form.values.enabledPlatforms.some((p) =>
    unavailablePlatforms.includes(p)
  );

  const togglePlatform = (platformType: string) => {
    if (getUnconfiguredPlatformFeature(platformType)) return;

    const current = form.values.enabledPlatforms;
    const isEnabled = current.includes(platformType);

    if (isEnabled && current.length <= 1) return;

    form.setFieldValue(
      'enabledPlatforms',
      isEnabled ? current.filter((p) => p !== platformType) : [...current, platformType]
    );
  };

  return (
    <MotionStack initial="hidden" animate="visible" variants={LIST_VARIANT.parent} spacing="lg">
      <MotionBox variants={LIST_VARIANT.child} mb="xs">
        <ActionIcon
          ml={-5}
          onClick={onPrevious}
          sx={() => ({
            opacity: 0.7,
            ':hover': {
              opacity: 1,
            },
          })}
        >
          <IconArrowLeft size="20" />
        </ActionIcon>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child}>
        <Title order={2} size="h2">
          Select your platforms
        </Title>

        <Space h={4} />

        <Text size="sm" color="dimmed">
          {isBillingEnabled()
            ? 'Only enable the platforms that matter to you. Fewer platforms means your credits go further on conversations that matter'
            : 'Only enable the platforms that matter to you, so your mentions stay focused on the conversations that matter'}
        </Text>
      </MotionBox>

      <MotionBox variants={LIST_VARIANT.child} mt="xl">
        <SimpleGrid cols={2} spacing="sm">
          {AVAILABLE_PLATFORMS.map((platform) => {
            const isEnabled = form.values.enabledPlatforms.includes(platform.type);
            const isPaidPlatform = unavailablePlatforms.includes(platform.type);
            const isUnconfigured = getUnconfiguredPlatformFeature(platform.type) !== null;

            return (
              <Tooltip
                key={platform.type}
                withinPortal
                color="dark.6"
                disabled={!isUnconfigured}
                label="Not configured on this server"
              >
                <MotionUnstyledButton
                  sx={{ width: '100%', cursor: isUnconfigured ? 'not-allowed' : 'pointer' }}
                  whileTap={isUnconfigured ? undefined : { scale: 0.97 }}
                  onClick={() => togglePlatform(platform.type)}
                >
                  <Box
                    p="md"
                    sx={{
                      position: 'relative',
                      borderRadius: theme.radius.lg,
                      opacity: isUnconfigured ? 0.5 : 1,
                      cursor: isUnconfigured ? 'not-allowed' : 'pointer',
                      transition: 'border-color 0.15s ease, background 0.15s ease',
                      background: isEnabled ? theme.colors.dark[7] : theme.colors.dark[8],
                      border: `1px solid ${
                        isEnabled ? theme.colors.pink[7] : theme.colors.dark[5]
                      }`,
                    }}
                  >
                    {isEnabled && (
                      <Box
                        sx={{
                          top: 8,
                          right: 8,
                          width: 18,
                          height: 18,
                          display: 'flex',
                          borderRadius: '50%',
                          position: 'absolute',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: theme.colors.pink[7],
                        }}
                      >
                        <IconCheck size={12} color="white" />
                      </Box>
                    )}

                    <Group spacing="sm">
                      <PlatformAvatar platform={platform.type as MentionPlatform} size="sm" />
                      <Box>
                        <Group spacing={6}>
                          <Text size="sm" fw={500}>
                            {platform.name}
                          </Text>

                          {isUnconfigured && (
                            <Text
                              px={6}
                              py={2}
                              fw={700}
                              lh={1}
                              size={9}
                              color="dimmed"
                              sx={{ borderRadius: 99, background: theme.colors.dark[5] }}
                            >
                              NOT CONFIGURED
                            </Text>
                          )}

                          {isPaidPlatform && !isUnconfigured && (
                            <Group
                              spacing={4}
                              px={6}
                              py={2}
                              sx={{
                                borderRadius: 99,
                                background: theme.fn.rgba(theme.colors.yellow[6], 0.15),
                              }}
                            >
                              <IconCrown size={10} color={theme.colors.yellow[5]} />
                              <Text size={9} color={theme.colors.yellow[5]} fw={700} lh={1}>
                                PRO
                              </Text>
                            </Group>
                          )}
                        </Group>
                      </Box>
                    </Group>
                  </Box>
                </MotionUnstyledButton>
              </Tooltip>
            );
          })}
        </SimpleGrid>
      </MotionBox>

      {unconfiguredFeature && (
        <MotionBox variants={LIST_VARIANT.child}>
          <FeatureNotConfigured feature={unconfiguredFeature} />
        </MotionBox>
      )}

      {hasSelectedPaidPlatform && (
        <MotionBox
          variants={LIST_VARIANT.child}
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Group
            noWrap
            spacing="sm"
            p="sm"
            sx={{
              borderRadius: theme.radius.md,
              background: theme.fn.rgba(theme.colors.yellow[9], 0.1),
              border: `1px solid ${theme.fn.rgba(theme.colors.yellow[7], 0.25)}`,
            }}
          >
            <IconInfoCircle size={18} color={theme.colors.yellow[5]} style={{ flexShrink: 0 }} />
            <Text size="xs" color={theme.colors.yellow[4]}>
              Some platforms are only available on the Pro plan. Continue setup and upgrade anytime
              to start tracking mentions on them.
            </Text>
          </Group>
        </MotionBox>
      )}

      <MotionBox variants={LIST_VARIANT.child}>
        <Text size="xs" color="dimmed">
          You can always change this later in settings
        </Text>
      </MotionBox>

      <Space h="xl" />

      <MotionBox variants={LIST_VARIANT.child}>
        <Button fullWidth onClick={onNext}>
          Continue
        </Button>
      </MotionBox>
    </MotionStack>
  );
};
