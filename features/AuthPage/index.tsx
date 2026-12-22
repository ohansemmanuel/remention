import Link from 'next/link';
import { useState } from 'react';
import { User } from 'firebase/auth';
import { motion } from 'framer-motion';
import { useRouter } from 'next/router';
import { Box, Space, SegmentedControl, Center, Title, Text, Group } from '@mantine/core';

import { assertNever } from '@app/utils/assertNever';
import { Layout } from '@app/ui-lib/components/Layout';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { LTD_PARTNERS } from '@app/constants/ltdPartners';
import { ROUTES, URL_PARAMS } from '@app/constants/routes';
import { Login } from '@app/domains/Auth/Auth.features/Login';
import { Signup } from '@app/domains/Auth/Auth.features/Signup';
import { createServerSession } from '@app/domains/Auth/Auth.utils/session';

/**
 * Waits for the session cookie before opening onboarding. Without it, onboarding's
 * server-side auth check runs before the cookie exists and bounces to the login page
 */
const useNavigateToOnboarding = () => {
  const router = useRouter();

  return async (user: User) => {
    try {
      await createServerSession(user);
    } catch {
      // Navigate anyway: next-firebase-auth also calls the login endpoint and redirects
    }

    await router.push(ROUTES.onboarding);
  };
};

type Variant = 'log_in' | 'sign_up';

export const AuthPage = ({ variant }: { variant: Variant }) => {
  const router = useRouter();
  const navigateToOnboarding = useNavigateToOnboarding();

  const [activeFeature, setActiveFeature] = useState<Variant>(variant);

  const ltdPartnerParam = router.query[URL_PARAMS.signup.ltdPartner]?.toString();

  const isRockethubSignup = ltdPartnerParam === LTD_PARTNERS.ROCKETHUB;

  return (
    <Layout variant="static_action" withPoweredBy={false}>
      <SegmentedControl
        mt="xl"
        size="sm"
        radius="lg"
        value={activeFeature}
        transitionDuration={500}
        transitionTimingFunction="linear"
        onChange={(v: Variant) => {
          setActiveFeature(v);
        }}
        data={[
          { label: 'Sign in', value: 'log_in' },
          { label: 'Sign up', value: 'sign_up' },
        ]}
      />

      <Center sx={{}}>
        <Box w="100%">
          {(() => {
            switch (activeFeature) {
              case 'log_in':
                return (
                  <FadeIn key="log_in">
                    <Title order={1} size="h1" mt="lg">
                      Sign in
                    </Title>
                    <Text color="dimmed" mt="xs" size="sm">
                      Existing user? Sign in to your account, and welcome back! 👋
                    </Text>
                    <Space h="xl" />

                    <Login />

                    <Group mt={4} position="right">
                      <Link
                        href={ROUTES.forgotPassword}
                        passHref
                        style={{
                          textDecoration: 'none',
                        }}
                      >
                        <Text
                          mt="sm"
                          size="sm"
                          color="dimmed"
                          sx={(theme) => ({
                            ':hover': {
                              color: theme.colors.pink[6],
                            },
                          })}
                        >
                          Forgot Password?
                        </Text>
                      </Link>
                    </Group>
                  </FadeIn>
                );

              case 'sign_up':
                return (
                  <FadeIn key="sign_up">
                    <Title order={1} size="h1" mt="lg">
                      Sign up
                    </Title>
                    <Text color="dimmed" mt="xs" size="sm">
                      New user? Sign up to create an account, and welcome aboard! 🚀
                    </Text>
                    <Space h="xl" />

                    <Signup
                      ltdPartner={isRockethubSignup ? LTD_PARTNERS.ROCKETHUB : undefined}
                      onAccountExists={() => setActiveFeature('log_in')}
                      onSignup={navigateToOnboarding}
                    />

                    <Space h="xl" />
                    <Space h="xl" />

                    <FadeIn delay={1}>
                      <Text
                        fw={600}
                        size="sm"
                        sx={{ textAlign: 'center', opacity: 0.1, fontSize: '3rem', lineHeight: 1 }}
                      >
                        Start getting your product seeeeeen{' '}
                        <motion.span
                          initial={{ opacity: 1 }}
                          animate={{
                            opacity: [1, 0, 1, 0, 1],
                          }}
                          transition={{
                            duration: 0.5,
                            times: [0, 0.2, 0.4, 0.6, 0.8],
                            repeat: 2,
                            repeatDelay: 2,
                          }}
                        >
                          👀
                        </motion.span>{' '}
                        <br />
                        <Text span size="xl">
                          in millions of online discussions
                        </Text>
                      </Text>
                    </FadeIn>
                  </FadeIn>
                );

              default:
                return assertNever(activeFeature);
            }
          })()}
        </Box>
      </Center>
    </Layout>
  );
};
