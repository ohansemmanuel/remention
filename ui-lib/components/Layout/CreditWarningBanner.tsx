import React from 'react';
import { Group, Text, Button, CloseButton, Anchor } from '@mantine/core';
import { IconAlertTriangle, IconAlertCircle } from '@tabler/icons-react';

import { FadeIn } from '../FadeIn';

type CreditState = 'critical' | 'exhausted';

type Props = {
  state: CreditState;
  creditsRemaining: number;
  onDismiss?: () => void;
  onPurchaseClick?: () => void;
  onViewDetailsClick?: () => void;
};

const BANNER_CONFIG: Record<
  CreditState,
  {
    bgColor: string;
    icon: React.ReactNode;
    getMessage: (credits: number) => string;
    buttonText: string;
    buttonColor: string;
  }
> = {
  critical: {
    bgColor: 'orange.7',
    icon: <IconAlertTriangle size={16} />,
    getMessage: () => 'Credits running low — top up to stay uninterrupted',
    buttonText: 'Buy Credits',
    buttonColor: 'orange',
  },
  exhausted: {
    bgColor: 'red.7',
    icon: <IconAlertCircle size={16} />,
    getMessage: () => 'Out of credits — replies are paused',
    buttonText: 'Buy Credits',
    buttonColor: 'red',
  },
};

/**
 * A persistent top banner that warns users about critically low or exhausted credits.
 * Shows when usage >= 95% (critical) or >= 100% (exhausted).
 * Non-blocking but highly visible.
 */
export const CreditWarningBanner = ({
  state,
  creditsRemaining,
  onDismiss,
  onPurchaseClick,
  onViewDetailsClick,
}: Props) => {
  const config = BANNER_CONFIG[state];

  return (
    <FadeIn>
      <Group
        py={6}
        px="md"
        my={6}
        spacing="xs"
        position="apart"
        sx={(t) => ({
          top: 0,
          left: 0,
          right: 0,
          zIndex: 1,
          position: 'sticky',
          background: t.fn.themeColor(config.bgColor),
          color: 'white',
          borderRadius: t.radius.lg,
        })}
      >
        <Group spacing="xs">
          {config.icon}
          <Text size="sm" fw={500}>
            {config.getMessage(creditsRemaining)}
          </Text>
        </Group>

        <Group spacing="sm">
          {onViewDetailsClick && (
            <Anchor
              size="sm"
              fw={500}
              onClick={onViewDetailsClick}
              sx={{
                color: 'white',
                opacity: 0.9,
                textDecoration: 'underline',
                ':hover': { opacity: 1 },
              }}
            >
              View details
            </Anchor>
          )}

          <Button
            size="xs"
            variant="white"
            color={config.buttonColor}
            onClick={onPurchaseClick}
            sx={(t) => ({
              color: t.fn.themeColor(config.bgColor),
              fontWeight: 600,
            })}
          >
            {config.buttonText}
          </Button>

          {onDismiss && (
            <CloseButton
              size="sm"
              variant="transparent"
              onClick={onDismiss}
              sx={{
                color: 'inherit',
                opacity: 0.8,
                ':hover': { opacity: 1 },
              }}
            />
          )}
        </Group>
      </Group>
    </FadeIn>
  );
};
