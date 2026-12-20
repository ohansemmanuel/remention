import Link from 'next/link';
import React, { useState } from 'react';
import { IconArrowBack } from '@tabler/icons-react';
import { Box, Space, Center, Title, Text } from '@mantine/core';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { Layout } from '@app/ui-lib/components/Layout';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { ResetPassword } from '@app/domains/Auth/Auth.features/ResetPassword';

export const PasswordResetEmailRequestPage = () => {
  const [state, setState] = useState<'RESET_PASSWORD' | 'EMAIL_SENT'>('RESET_PASSWORD');
  return (
    <Layout variant="static_action" withPoweredBy={false}>
      <Center h="100%">
        <Box w="100%" h="100%">
          <FadeIn key="log_in">
            <Title order={1} size="h1" mt="lg">
              Reset Password
            </Title>

            {(() => {
              switch (state) {
                case 'EMAIL_SENT':
                  return (
                    <>
                      <Text color="dimmed" mt="xs" size="sm">
                        We have sent you reset instructions. Check your spam folder if you have not
                        received it after a few minutes.
                      </Text>

                      <Link
                        passHref
                        href={ROUTES.login}
                        style={{
                          gap: '10px',
                          display: 'flex',
                          marginTop: '30px',
                          alignItems: 'center',
                          textDecoration: 'none',
                        }}
                      >
                        <Text
                          color="pink"
                          size="sm"
                          sx={(theme) => ({
                            ':hover': {
                              color: theme.colors.pink[4],
                            },
                          })}
                        >
                          Go back to sign in
                        </Text>

                        <IconArrowBack size="18" color="#909296" />
                      </Link>
                    </>
                  );

                case 'RESET_PASSWORD':
                  return (
                    <>
                      <Text color="dimmed" mt="xs" size="sm">
                        Enter your email address below, and we will send you instructions on how to
                        reset your password.
                      </Text>

                      <Space h="xl" />

                      <ResetPassword
                        onPasswordResetEmailSent={() => {
                          setState('EMAIL_SENT');
                        }}
                      />

                      <Link
                        passHref
                        href={ROUTES.login}
                        style={{
                          textDecoration: 'none',
                          display: 'flex',
                          justifyContent: 'center',
                          gap: '10px',
                          marginTop: '30px',
                          alignItems: 'center',
                        }}
                      >
                        <Text
                          size="sm"
                          color="pink"
                          sx={(t) => ({
                            ':hover': {
                              color: t.colors.pink[4],
                            },
                          })}
                        >
                          Go back to sign in
                        </Text>
                        <IconArrowBack size="18" color="#909296" />
                      </Link>
                    </>
                  );
                default:
                  return assertNever(state);
              }
            })()}
          </FadeIn>
        </Box>
      </Center>
    </Layout>
  );
};
