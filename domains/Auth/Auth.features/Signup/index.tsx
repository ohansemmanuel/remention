import {
  Stack,
  Button,
  Avatar,
  Divider,
  Tooltip,
  Collapse,
  ActionIcon,
  PasswordInput,
  useMantineTheme,
} from '@mantine/core';
import { useState } from 'react';
import { useForm } from '@mantine/form';
import { useRouter } from 'next/router';
import axios, { AxiosError } from 'axios';
import { IconArrowLeft } from '@tabler/icons-react';
import { showNotification } from '@mantine/notifications';
import { User, getAuth, signInWithEmailAndPassword } from 'firebase/auth';

import { URL_PARAMS } from '@app/constants/routes';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { assertNever } from '@app/utils/assertNever';
import { LTDPartner } from '@app/constants/ltdPartners';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { hasCookieYesAdvertisementConsent } from '@app/utils/cookieYesConsent';

import { useGooglePopupAuth } from '../../Auth.utils/useGooglePopupAuth';
import { getAuthErrorMessage } from '../../Auth.utils/getAuthErrorMessage';
import {
  completeGoogleSignup,
  storePendingGoogleCredential,
  getAccountSetupErrorNotification,
} from '../../Auth.utils/googleAuth';

type Props = {
  onSignup?: (user: User) => void | Promise<void>;
  ltdPartner?: LTDPartner;
  onAccountExists?: () => void;
};

type State = { type: 'idle' } | { type: 'email_form' };

export const Signup = ({ onSignup, ltdPartner, onAccountExists }: Props) => {
  const auth = getAuth();
  const router = useRouter();
  const theme = useMantineTheme();
  const [state, setState] = useState<State>({ type: 'idle' });
  const { isLoading: isGoogleLoading, startGoogleAuth } = useGooglePopupAuth();

  const form = useForm({
    initialValues: {
      fullName: '',
      email: '',
      password: '',
      passwordRepeat: '',
      stayLoggedIn: true,
      redemptionCode: '',
      isLoggingIn: false,
    },

    validate: {
      fullName: (value) => {
        if (value && value.split(' ').length >= 2) {
          return null;
        }

        return 'Please enter a first and last name';
      },
      email: (value) => (/^\S+@\S+$/.test(value) ? null : 'Please enter a valid email'),
      password: (value) => (value.length < 8 ? 'Password must be at least 8 characters' : null),
      passwordRepeat: (value, values) =>
        value !== values.password ? 'Passwords do not match' : null,
      redemptionCode: (value) => {
        if (ltdPartner) {
          if (!value || value.trim().length === 0) {
            return 'Redemption code is required';
          }

          if (value.length < 8) {
            return 'Please enter a valid redemption code';
          }
        }

        return null;
      },
    },
  });

  const hasErrors = Object.keys(form.errors).length > 0;

  const handleGoogleSignup = async () => {
    const redemptionCodeValue = form.values.redemptionCode.trim();

    if (ltdPartner && redemptionCodeValue.length < 8) {
      form.setFieldError(
        'redemptionCode',
        redemptionCodeValue.length === 0
          ? 'Redemption code is required'
          : 'Please enter a valid redemption code'
      );
      showNotification({
        title: 'Redemption code required',
        message: 'Please enter a valid redemption code to continue.',
        color: 'yellow',
      });
      return;
    }

    await startGoogleAuth({
      onSuccess: async ({ user, idToken }) => {
        const inviteCode = router.query[URL_PARAMS.signup.inviteCode]?.toString();

        await completeGoogleSignup({
          idToken,
          inviteCode,
          redemptionCode: ltdPartner ? redemptionCodeValue : undefined,
        });

        await onSignup?.(user);
      },
      onAccountExists: async ({ email, credential }) => {
        try {
          await storePendingGoogleCredential({
            email,
            credential,
          });

          showNotification({
            title: 'Account already exists',
            message: 'Sign in with email to link your Google account',
            color: 'yellow',
          });

          onAccountExists?.();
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
          title: authErrorMessage?.title || 'Google sign up failed',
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
          if (!values.email || !values.fullName || !values.password) {
            throw new Error('invalid form inputs');
          }

          if (window.Tinybird) {
            window.Tinybird.trackEvent('signup', {
              source: document.referrer,
            });
          }

          form.setFieldValue('isLoggingIn', true);

          await axios.post('/api/signup', {
            email: values.email,
            fullName: values.fullName,
            password: values.password,
            inviteCode: router.query[URL_PARAMS.signup.inviteCode],
            redemptionCode: ltdPartner ? values.redemptionCode : undefined,
          });

          const { user } = await signInWithEmailAndPassword(auth, values.email, values.password);

          await onSignup?.(user);
          form.setFieldValue('isLoggingIn', false);
        } catch (error) {
          form.setFieldValue('isLoggingIn', false);

          if (error instanceof AxiosError) {
            showNotification({
              ...getAccountSetupErrorNotification(error, 'Sign up failed'),
              color: 'red',
            });
          } else {
            showNotification({
              title: 'Sign up failed',
              message: 'Please try again later',
              color: 'red',
            });
          }
        }
      })}
    >
      <FadeIn key={state.type}>
        {(() => {
          switch (state.type) {
            case 'idle':
              return (
                <Stack spacing="lg">
                  <Collapse in={!!ltdPartner}>
                    <TextInput
                      radius="md"
                      required={!!ltdPartner}
                      label="Redemption code"
                      placeholder="Enter redemption code"
                      {...form.getInputProps('redemptionCode')}
                      onBlur={() => {
                        if (!form.isDirty('redemptionCode')) return;

                        form.validateField('redemptionCode');
                      }}
                    />
                  </Collapse>

                  <Button
                    radius="lg"
                    type="button"
                    variant="white"
                    loading={isGoogleLoading}
                    disabled={isGoogleLoading || auth.currentUser !== null}
                    leftIcon={<Avatar size={26} src={`${GOOGLE_FAVICON_URL}google.com`} />}
                    onClick={handleGoogleSignup}
                    sx={{
                      color: theme.colors.dark[8],
                    }}
                  >
                    Continue with Google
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
                <Stack spacing="sm">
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
                    label="Full name"
                    autoComplete="name"
                    placeholder="Jane Doe"
                    {...form.getInputProps('fullName')}
                    onBlur={() => {
                      if (!form.isDirty('fullName')) return;
                      form.validateField('fullName');
                    }}
                  />

                  <TextInput
                    required
                    radius="lg"
                    label="Email"
                    name="email"
                    autoComplete="email"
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
                    autoComplete="new-password"
                    {...form.getInputProps('password')}
                    styles={(t) => ({
                      input: {
                        background: 'transparent',
                        border: `1px solid ${t.colors.gray[9]}`,
                      },
                      label: {
                        paddingBottom: '5px',
                        opacity: 0.7,
                      },
                    })}
                  />

                  <PasswordInput
                    required
                    radius="lg"
                    label="Repeat password"
                    toggleTabIndex={0}
                    autoComplete="new-password"
                    {...form.getInputProps('passwordRepeat')}
                    styles={(t) => ({
                      input: {
                        background: 'transparent',
                        border: `1px solid ${t.colors.gray[9]}`,
                      },
                      label: {
                        paddingBottom: '5px',
                        opacity: 0.7,
                      },
                    })}
                  />

                  <Collapse in={!!ltdPartner}>
                    <TextInput
                      radius="md"
                      required={!!ltdPartner}
                      label="Redemption code"
                      placeholder="Enter redemption code"
                      {...form.getInputProps('redemptionCode')}
                      onBlur={() => {
                        if (!form.isDirty('redemptionCode')) return;

                        form.validateField('redemptionCode');
                      }}
                    />
                  </Collapse>

                  <Button
                    mt="sm"
                    radius="lg"
                    type="submit"
                    disabled={hasErrors || auth.currentUser !== null}
                    loading={form.values.isLoggingIn}
                    sx={{
                      backgroundColor: theme.primaryColor[8],
                      ':hover': {
                        backgroundColor: theme.primaryColor[9],
                      },
                    }}
                    onClick={() => {
                      if (hasCookieYesAdvertisementConsent()) {
                        try {
                          fbq?.('track', 'CompleteRegistration');
                        } catch (error) {}
                      }
                    }}
                  >
                    Sign up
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
