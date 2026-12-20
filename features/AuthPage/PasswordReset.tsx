import {
  Box,
  Title,
  Text,
  Space,
  Group,
  Button,
  Center,
  Skeleton,
  PasswordInput,
  useMantineTheme,
} from '@mantine/core';
import { useRouter } from 'next/router';
import { useForm } from '@mantine/form';
import React, { useEffect, useState } from 'react';
import { showNotification } from '@mantine/notifications';
import { confirmPasswordReset, getAuth, verifyPasswordResetCode } from 'firebase/auth';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { Layout } from '@app/ui-lib/components/Layout';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Error as ErrorComponent } from '@app/ui-lib/components/Error';
import { getAuthErrorMessage } from '@app/domains/Auth/Auth.utils/getAuthErrorMessage';

export const PasswordResetPage = () => {
  const [state, setState] = useState<'LOADING' | 'ERROR' | 'READY' | 'IDLE'>('IDLE');

  const theme = useMantineTheme();
  const router = useRouter();

  const { oobCode } = router.query;
  const oobCodeValue = typeof oobCode === 'string' ? oobCode : null;

  const auth = getAuth();
  const form = useForm({
    initialValues: {
      newPassword: '',
      repeatPassword: '',
      isResettingPassword: false,
    },

    validate: {
      newPassword: (value, values) =>
        values.newPassword === value ? null : "Passwords don't match",
    },
  });

  useEffect(() => {
    setState('LOADING');

    if (oobCodeValue) {
      verifyPasswordResetCode(auth, oobCodeValue)
        .then(() => setState('READY'))
        .catch(() => {
          setState('ERROR');
        });
    } else {
      setState('ERROR');
    }
  }, [auth]);

  return (
    <Layout variant="static_action" withPoweredBy={false}>
      <Center>
        {(() => {
          switch (state) {
            case 'IDLE':
            case 'LOADING':
              return (
                <FadeIn key="idle_loading">
                  <Space h="xl" />
                  <Group position="right">
                    <Skeleton h={20} radius="md" maw="6rem" />
                  </Group>
                  <Space h="xl" />
                  <Skeleton height={100} radius="md" />
                  <Space h="xl" />
                  <Space h="xl" />
                  <Skeleton height={40} radius="md" />
                </FadeIn>
              );

            case 'ERROR':
              return (
                <ErrorComponent
                  label="Something went wrong. Make sure that you've clicked the link from your email"
                  retry={() => window.location.reload()}
                />
              );

            case 'READY':
              return (
                <Box w="100%">
                  <FadeIn key="log_in">
                    <Title order={1} size="h1" mt="lg">
                      New Password
                    </Title>
                    <Text color="dimmed" mt="xs" size="sm">
                      Please enter your new password and confirm it by typing it again.
                    </Text>
                    <form
                      style={{
                        marginTop: '40px',
                      }}
                      onSubmit={form.onSubmit(async (values) => {
                        try {
                          form.setFieldValue('isResettingPassword', true);

                          if (!values.newPassword || !values.repeatPassword) {
                            throw new Error('invalid form inputs');
                          }
                          await confirmPasswordReset(
                            auth,
                            oobCodeValue as string,
                            values.newPassword
                          );

                          form.setFieldValue('isResettingPassword', false);
                          showNotification({
                            color: 'green',
                            title: 'Password Reset',
                            message: 'Your password has been reset successfully',
                          });
                          router.push(ROUTES.login);
                        } catch (error) {
                          form.setFieldValue('isLoggingIn', false);
                          const authErrorMessage = getAuthErrorMessage(error);
                          form.setFieldValue('isResettingPassword', false);

                          showNotification({
                            title: authErrorMessage?.title || 'Something went wrong',
                            message: authErrorMessage?.message || 'Please try again later',
                            color: 'red',
                          });
                        }
                      })}
                    >
                      <PasswordInput
                        required
                        radius="md"
                        label="New Password"
                        toggleTabIndex={0}
                        autoComplete="new-password"
                        {...form.getInputProps('newPassword')}
                        styles={(t) => ({
                          input: {
                            background: 'transparent',
                            border: `1px solid ${t.colors.gray[9]}`,
                            marginBottom: '20px',
                          },
                        })}
                      />
                      <PasswordInput
                        required
                        radius="md"
                        label="Confirm Password"
                        toggleTabIndex={0}
                        autoComplete="new-password"
                        {...form.getInputProps('repeatPassword')}
                        styles={(t) => ({
                          input: {
                            background: 'transparent',
                            border: `1px solid ${t.colors.gray[9]}`,
                            marginBottom: '20px',
                          },
                        })}
                      />

                      <Button
                        mt="sm"
                        radius="md"
                        type="submit"
                        loading={form.values.isResettingPassword}
                        sx={{
                          backgroundColor: theme.primaryColor[8],
                          ':hover': {
                            backgroundColor: theme.primaryColor[9],
                          },
                        }}
                        disabled={form.values.isResettingPassword}
                      >
                        Reset Password
                      </Button>
                    </form>
                  </FadeIn>
                </Box>
              );

            default:
              return assertNever(state);
          }
        })()}
      </Center>
    </Layout>
  );
};
