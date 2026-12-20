import {
  Stack,
  Avatar,
  Button,
  Divider,
  Tooltip,
  ActionIcon,
  PasswordInput,
  useMantineTheme,
} from '@mantine/core';
import {
  getAuth,
  linkWithCredential,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { useState } from 'react';
import { AxiosError } from 'axios';
import { useRouter } from 'next/router';
import { useForm } from '@mantine/form';
import { IconArrowLeft } from '@tabler/icons-react';
import { showNotification } from '@mantine/notifications';

import { URL_PARAMS } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { TextInput } from '@app/ui-lib/components/TextInput';

import {
  completeGoogleSignup,
  storePendingGoogleCredential,
  consumePendingGoogleCredential,
  getAccountSetupErrorNotification,
} from '../../Auth.utils/googleAuth';
import { getAuthErrorMessage } from '../../Auth.utils/getAuthErrorMessage';
import { useGooglePopupAuth } from '../../Auth.utils/useGooglePopupAuth';

type Props = {
  onLogin?: () => void;
};

type State = { type: 'idle' } | { type: 'email_form' };

export const Login = ({ onLogin }: Props) => {
  const auth = getAuth();
  const router = useRouter();
  const theme = useMantineTheme();

  const [state, setState] = useState<State>({ type: 'idle' });
  const { isLoading: isGoogleLoading, startGoogleAuth } = useGooglePopupAuth();

  const form = useForm({
    initialValues: {
      email: '',
      password: '',
      stayLoggedIn: true,
      isLoggingIn: false,
    },

    validate: {
      email: (value) => (/^\S+@\S+$/.test(value) ? null : 'Please enter a valid email'),
    },
  });

  const linkPendingGoogleCredential = async (email?: string) => {
    try {
      const pendingCredential = await consumePendingGoogleCredential(email);

      if (!pendingCredential || !auth.currentUser) {
        return;
      }

      if (!pendingCredential.idToken && !pendingCredential.accessToken) {
        return;
      }

      const credential = GoogleAuthProvider.credential(
        pendingCredential.idToken || null,
        pendingCredential.accessToken || null
      );

      await linkWithCredential(auth.currentUser, credential);

      showNotification({
        title: 'Accounts linked',
        message: 'Your Google account has been linked successfully.',
        color: 'green',
      });
    } catch (error) {
      showNotification({
        title: 'Linking failed',
        message: 'We could not link your Google account. Please try again.',
        color: 'yellow',
      });
    }
  };

  const handleGoogleLogin = async () => {
    await startGoogleAuth({
      onSuccess: async ({ idToken, isNewUser }) => {
        const inviteCode = router.query[URL_PARAMS.signup.inviteCode]?.toString();

        if (isNewUser || inviteCode) {
          await completeGoogleSignup({ idToken, inviteCode });
        }
        onLogin?.();
      },
      onAccountExists: async ({ email, credential }) => {
        try {
          await storePendingGoogleCredential({
            email,
            credential,
          });

          showNotification({
            title: 'Account already exists',
            message: 'Continue with email to link your Google account',
            color: 'yellow',
          });

          setState({ type: 'email_form' });
        } catch (storeError) {
          showNotification({
            title: 'Sign in interrupted',
            message: 'Unable to save your sign-in details. Please try again',
            color: 'red',
          });
        }
      },
      onError: (error) => {
        if (error instanceof AxiosError) {
          showNotification({
            ...getAccountSetupErrorNotification(error, 'Account setup failed'),
            color: 'red',
          });
          return;
        }

        const authErrorMessage = getAuthErrorMessage(error);

        showNotification({
          title: authErrorMessage?.title || 'Google sign in failed',
          message: authErrorMessage?.message || 'Please try again later',
          color: 'red',
        });
      },
    });
  };

  return (
    <form
      onSubmit={form.onSubmit(async (values) => {
        try {
          form.setFieldValue('isLoggingIn', true);

          if (!values.email || !values.password) {
            throw new Error('invalid form inputs');
          }

          await signInWithEmailAndPassword(auth, values.email, values.password);
          await linkPendingGoogleCredential(values.email);

          form.setFieldValue('isLoggingIn', false);
          onLogin?.();
        } catch (error) {
          form.setFieldValue('isLoggingIn', false);
          const authErrorMessage = getAuthErrorMessage(error);

          showNotification({
            title: authErrorMessage?.title || 'Something went wrong',
            message: authErrorMessage?.message || 'Please try again later',
            color: 'red',
          });
        }
      })}
    >
      <FadeIn key={state.type}>
        {(() => {
          switch (state.type) {
            case 'idle':
              return (
                <Stack spacing="lg">
                  <Button
                    radius="lg"
                    type="button"
                    variant="white"
                    loading={isGoogleLoading}
                    leftIcon={<Avatar size={26} src={`${GOOGLE_FAVICON_URL}google.com`} />}
                    disabled={isGoogleLoading || auth.currentUser !== null}
                    onClick={handleGoogleLogin}
                    sx={{
                      color: theme.colors.dark[8],
                    }}
                  >
                    Sign in with Google
                  </Button>

                  <Divider my="xs" label="Or" labelPosition="center" />

                  <Button
                    radius="lg"
                    type="button"
                    variant="subtle"
                    onClick={() => setState({ type: 'email_form' })}
                    disabled={isGoogleLoading || auth.currentUser !== null}
                  >
                    Continue with Email
                  </Button>
                </Stack>
              );

            case 'email_form':
              return (
                <Stack spacing="xl">
                  <Tooltip label="Go back" color="dark" position="top">
                    <ActionIcon
                      px={2}
                      onClick={() => {
                        setState({ type: 'idle' });
                      }}
                      sx={{
                        opacity: 0.7,
                        minWidth: 'max-content',
                        background: 'transparent',
                        ':hover': {
                          opacity: 1,
                          background: 'rgba(255,255,255, 0.05)',
                        },
                      }}
                    >
                      <IconArrowLeft size={20} />
                    </ActionIcon>
                  </Tooltip>

                  <TextInput
                    required
                    radius="lg"
                    label="Email"
                    placeholder="your@email.com"
                    {...form.getInputProps('email')}
                    onBlur={() => {
                      if (!form.isDirty('email')) return;
                      form.validateField('email');
                    }}
                  />

                  <PasswordInput
                    required
                    radius="lg"
                    label="Password"
                    toggleTabIndex={0}
                    autoComplete="current-password"
                    {...form.getInputProps('password')}
                    styles={(t) => ({
                      input: {
                        background: 'transparent',
                        border: `1px solid ${t.colors.gray[9]}`,
                      },
                    })}
                  />

                  <Button
                    mt="sm"
                    radius="lg"
                    type="submit"
                    loading={form.values.isLoggingIn}
                    sx={{
                      backgroundColor: theme.primaryColor[8],
                      ':hover': {
                        backgroundColor: theme.primaryColor[9],
                      },
                    }}
                    disabled={auth.currentUser !== null}
                  >
                    Login
                  </Button>
                </Stack>
              );

            default:
              return assertNever(state);
          }
        })()}
      </FadeIn>
    </form>
  );
};
