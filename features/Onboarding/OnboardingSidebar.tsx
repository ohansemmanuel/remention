import { Box, Stack, Text, Group, UnstyledButton, rem, useMantineTheme } from '@mantine/core';
import { IconCheck, IconLogout } from '@tabler/icons-react';

import { Logo } from '@app/ui-lib/components/Layout/Logo';

import { OnboardingStep, ONBOARDING_STEPS, STEP_LABELS } from './types';

type Props = {
  variant?: 'fixed' | 'inline';
  currentStep: OnboardingStep;
  onStepClick: (step: OnboardingStep) => void;
  onExit: () => void;
};

const NAVIGABLE_STEPS = ONBOARDING_STEPS.filter((s) => s !== 'complete');

export const OnboardingSidebar = ({
  variant = 'fixed',
  currentStep,
  onStepClick,
  onExit,
}: Props) => {
  const theme = useMantineTheme();
  const currentIndex = ONBOARDING_STEPS.indexOf(currentStep);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        padding: theme.spacing.lg,
        ...(variant === 'fixed'
          ? {
              width: 240,
              height: '100vh',
              position: 'fixed',
              left: 0,
              top: 0,
              borderRight: `1px solid ${theme.colors.dark[6]}`,
            }
          : {
              height: '100%',
            }),
      }}
    >
      <Box pt="sm" pb="xl" sx={{ width: 110 }}>
        <Logo />
      </Box>

      <Stack spacing={0} sx={{ flex: 1 }}>
        {NAVIGABLE_STEPS.map((step, i) => {
          const stepIndex = ONBOARDING_STEPS.indexOf(step);
          const isActive = step === currentStep;
          const isCompleted = stepIndex < currentIndex;
          const isClickable = isCompleted;
          const isLast = i === NAVIGABLE_STEPS.length - 1;

          return (
            <UnstyledButton
              key={step}
              onClick={() => isClickable && onStepClick(step)}
              sx={{
                cursor: isClickable ? 'pointer' : 'default',
                display: 'flex',
                alignItems: 'stretch',
                '&:hover': isClickable ? { '& .step-label': { color: theme.colors.gray[3] } } : {},
              }}
            >
              {/* Thread line + indicator column */}
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  width: 24,
                  flexShrink: 0,
                }}
              >
                {/* Top connector */}
                {i > 0 ? (
                  <Box
                    sx={{
                      width: 2,
                      minHeight: rem(10),
                      background:
                        isCompleted || isActive ? theme.colors.pink[9] : theme.colors.dark[5],
                      transition: 'background 0.2s ease',
                    }}
                  />
                ) : (
                  <Box sx={{ minHeight: rem(10) }} />
                )}

                {/* Circle indicator */}
                <Box
                  sx={{
                    width: 22,
                    height: 22,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    ...(isCompleted
                      ? { background: theme.colors.pink[7] }
                      : isActive
                      ? {
                          border: `2px solid ${theme.colors.pink[7]}`,
                          background: 'rgba(190, 75, 120, 0.1)',
                        }
                      : { border: `2px solid ${theme.colors.dark[5]}` }),
                  }}
                >
                  {isCompleted && <IconCheck size={12} color="white" strokeWidth={3} />}
                </Box>

                {/* Bottom connector */}
                {!isLast && (
                  <Box
                    sx={{
                      width: 2,
                      flex: 1,
                      minHeight: rem(16),
                      background: isCompleted ? theme.colors.pink[9] : theme.colors.dark[5],
                      transition: 'background 0.2s ease',
                    }}
                  />
                )}
              </Box>

              {/* Label */}
              <Box sx={{ paddingLeft: rem(12), paddingBottom: isLast ? 0 : rem(20) }}>
                <Text
                  className="step-label"
                  size="sm"
                  fw={isActive ? 600 : 400}
                  color={isActive ? 'white' : isCompleted ? 'dimmed' : 'dark.3'}
                  mt={rem(8)}
                  sx={{ transition: 'color 0.15s ease', lineHeight: 1.4 }}
                >
                  {STEP_LABELS[step]}
                </Text>
              </Box>
            </UnstyledButton>
          );
        })}
      </Stack>

      <UnstyledButton
        onClick={onExit}
        sx={{
          padding: `${rem(8)} ${rem(12)}`,
          borderRadius: theme.radius.md,
          '&:hover': { background: theme.colors.dark[6] },
        }}
      >
        <Group spacing="xs">
          <IconLogout size={16} color={theme.colors.dark[3]} />
          <Text size="sm" color="dimmed">
            Exit
          </Text>
        </Group>
      </UnstyledButton>
    </Box>
  );
};
