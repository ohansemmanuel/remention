import {
  Box,
  Text,
  Group,
  Stack,
  Button,
  Tooltip,
  Container,
  ThemeIcon,
  ActionIcon,
  useMantineTheme,
} from '@mantine/core';
import { formatDistanceToNow } from 'date-fns';
import React, { ReactNode, useState } from 'react';
import { InfoCircle, LockOpen } from 'tabler-icons-react';
import { IconClock, IconClockExclamation } from '@tabler/icons-react';

import { assertNever } from '@app/utils/assertNever';
import { SubscriptionPlansPopup } from '@app/domains/Workspace/Workspace.components/SubscriptionPlansPopup';

import { BottomLayoutMessageStatus } from './types';

type WrapperProps = {
  children: ReactNode;
  fromColor?: string;
  toColor?: string;
};

const Wrapper = ({ children, fromColor, toColor }: WrapperProps) => (
  <Box
    h={70}
    mt="sm"
    maw="100%"
    sx={(t) => ({
      color: t.white,
      overflow: 'hidden',
      borderRadius: t.radius.lg,
      backgroundImage: t.fn.gradient({
        from: fromColor ?? t.colors.dark[6],
        to: toColor ?? t.colors.dark[9],
        deg: 45,
      }),
    })}
  >
    <Container size="xl">{children}</Container>
  </Box>
);

export const BottomLayoutMessage = ({
  status,
}: {
  status: Extract<BottomLayoutMessageStatus, { type: 'show' }>;
}) => {
  const theme = useMantineTheme();
  const [isSubscriptionPlansPopupOpen, setIsSubscriptionPlansPopupOpen] = useState(false);

  return (
    <>
      {(() => {
        switch (status.variant) {
          case 'expired_no_cc_trial':
            return (
              <Wrapper fromColor="#1A1B41" toColor="#66C3FF">
                <Group align="end" p="sm">
                  <Group spacing={10}>
                    <ThemeIcon
                      size="xl"
                      radius="xl"
                      color="red"
                      sx={(t) => ({
                        [t.fn.smallerThan('sm')]: {
                          display: 'none',
                        },
                      })}
                    >
                      <IconClockExclamation size={24} strokeWidth={2} />
                    </ThemeIcon>
                    <Stack spacing={2}>
                      <Group spacing={2}>
                        <Text size="sm" fw={700}>
                          Your free trial has expired
                        </Text>
                        <Tooltip
                          label={`Expired ${formatDistanceToNow(new Date(status.trialEndsAt))} ago`}
                        >
                          <ActionIcon size="xs" variant="transparent">
                            <InfoCircle size={16} strokeWidth={2} color={theme.colors.gray[4]} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                      <Text size="sm">
                        <Text
                          component="span"
                          sx={(t) => ({
                            cursor: 'pointer',
                            [t.fn.smallerThan('sm')]: {
                              textDecoration: 'underline',
                              fontWeight: 600,
                            },
                          })}
                          onClick={() => setIsSubscriptionPlansPopupOpen(true)}
                        >
                          Upgrade
                        </Text>{' '}
                        your account to continue using Remention
                      </Text>
                    </Stack>
                  </Group>

                  <Button
                    mr={50}
                    size="sm"
                    ml="auto"
                    color="dark"
                    leftIcon={<LockOpen size={16} strokeWidth={3} />}
                    onClick={() => setIsSubscriptionPlansPopupOpen(true)}
                    sx={(t) => ({
                      [t.fn.smallerThan('sm')]: {
                        display: 'none',
                      },
                    })}
                  >
                    Upgrade account
                  </Button>
                </Group>
              </Wrapper>
            );

          case 'active_no_cc_trial':
            return (
              <Wrapper>
                <Group align="end" p="sm">
                  <Group spacing={10}>
                    <ThemeIcon
                      size="xl"
                      radius="xl"
                      color="indigo"
                      sx={(t) => ({
                        [t.fn.smallerThan('sm')]: {
                          display: 'none',
                        },
                      })}
                    >
                      <IconClock size={24} strokeWidth={2} />
                    </ThemeIcon>
                    <Stack spacing={2}>
                      <Group spacing={2}>
                        <Text size="sm" fw={700}>
                          Free trial of Remention
                        </Text>
                        <Tooltip
                          label={`Expires in ${formatDistanceToNow(new Date(status.trialEndsAt))}`}
                        >
                          <ActionIcon size="xs" variant="transparent">
                            <InfoCircle size={16} strokeWidth={2} color={theme.colors.gray[4]} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                      <Group spacing={2}>
                        <Text size="sm">
                          <Text
                            component="a"
                            sx={(t) => ({
                              cursor: 'pointer',
                              [t.fn.smallerThan('sm')]: {
                                textDecoration: 'underline !important',
                                fontWeight: 600,
                              },
                            })}
                            onClick={() => setIsSubscriptionPlansPopupOpen(true)}
                          >
                            Get full access
                          </Text>{' '}
                          to all platforms and more
                        </Text>
                        <Tooltip label="More keywords, more projects, more insights!">
                          <ActionIcon size="xs" variant="transparent">
                            <InfoCircle size={16} strokeWidth={2} color={theme.colors.gray[4]} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    </Stack>
                  </Group>

                  <Button
                    mr={50}
                    size="sm"
                    ml="auto"
                    color="pink"
                    leftIcon={<LockOpen size={16} strokeWidth={3} />}
                    onClick={() => setIsSubscriptionPlansPopupOpen(true)}
                    sx={(t) => ({
                      [t.fn.smallerThan('sm')]: {
                        display: 'none',
                      },
                    })}
                  >
                    Get full access today
                  </Button>
                </Group>
              </Wrapper>
            );

          default:
            return assertNever(status.variant);
        }
      })()}

      <SubscriptionPlansPopup
        activePlan={undefined}
        isOpen={isSubscriptionPlansPopupOpen}
        onClose={() => setIsSubscriptionPlansPopupOpen(false)}
      />
    </>
  );
};
