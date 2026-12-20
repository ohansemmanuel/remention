import { useEffect, useRef } from 'react';
import { IconAlertTriangle, IconCheck } from '@tabler/icons-react';
import { Button, Center, Loader, Space, Stack, Text, ThemeIcon, Title } from '@mantine/core';

import { LIST_VARIANT } from '@app/constants/motion';
import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { showConfettiFireworks } from '@app/ui-lib/utils/showConfettiFireworks';

import { useProgressiveText } from '../useProgressiveText';

type Props = {
  status: 'creating' | 'success' | 'error';
  errorMessage?: string;
  onGoToDashboard: () => void;
  onRetry: () => void;
};

const CREATING_MESSAGES = [
  'Setting up your project...',
  'Configuring your keywords...',
  'Preparing your platforms...',
  'Training AI agents on your business...',
  'Almost ready...',
];

const AUTO_REDIRECT_DELAY_MS = 2000;

export const CompleteStep = ({ status, errorMessage, onGoToDashboard, onRetry }: Props) => {
  const loadingText = useProgressiveText(CREATING_MESSAGES, 2000);
  const hasTriggeredConfetti = useRef(false);

  useEffect(() => {
    if (status !== 'success') return;

    if (!hasTriggeredConfetti.current) {
      hasTriggeredConfetti.current = true;
      showConfettiFireworks(1);
    }

    const timeout = setTimeout(() => {
      onGoToDashboard();
    }, AUTO_REDIRECT_DELAY_MS);

    return () => clearTimeout(timeout);
  }, [status, onGoToDashboard]);

  switch (status) {
    case 'creating':
      return (
        <Center h="100%">
          <FadeIn>
            <Stack align="center" spacing="md">
              <Space h="xl" />
              <Loader size="xl" />
              <Text size="sm" color="dimmed" key={loadingText}>
                {loadingText}
              </Text>
            </Stack>
          </FadeIn>
        </Center>
      );

    case 'error':
      return (
        <Center h="100%">
          <FadeIn>
            <Stack align="center" spacing="md">
              <Space h="xl" />
              <ThemeIcon size="xl" radius="50%" color="red">
                <IconAlertTriangle size={24} />
              </ThemeIcon>
              <Title order={3}>Something went wrong</Title>
              <Text size="sm" color="dimmed" maw={350} align="center">
                {errorMessage || 'We could not create your project. Please try again.'}
              </Text>
              <Button onClick={onRetry} mt="md">
                Try again
              </Button>
            </Stack>
          </FadeIn>
        </Center>
      );

    case 'success':
      return (
        <MotionStack
          initial="hidden"
          animate="visible"
          variants={LIST_VARIANT.parent}
          spacing="lg"
          align="center"
        >
          <Space h="xl" />

          <MotionBox variants={LIST_VARIANT.child}>
            <ThemeIcon size={64} radius="50%" color="pink">
              <IconCheck size={32} />
            </ThemeIcon>
          </MotionBox>

          <MotionBox variants={LIST_VARIANT.child}>
            <Title order={2} size="h3" align="center">
              You&apos;re all set!
            </Title>
            <Space h={4} />
            <Text size="sm" color="dimmed" align="center" maw={400}>
              Your project is live. Taking you to your mentions now...
            </Text>
          </MotionBox>

          <MotionBox variants={LIST_VARIANT.child}>
            <Text size="xs" color="dark.3" align="center">
              Redirecting automatically...
            </Text>
          </MotionBox>
        </MotionStack>
      );

    default:
      return assertNever(status, 'Unhandled CompleteStep status');
  }
};
