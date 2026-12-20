import { useState } from 'react';
import { AxiosError } from 'axios';
import { useForm } from '@mantine/form';
import { useRouter } from 'next/router';
import { showNotification } from '@mantine/notifications';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { Avatar, Button, Divider, PasswordInput, Stack } from '@mantine/core';

import { ROUTES } from '@app/constants/routes';
import { Popup } from '@app/ui-lib/components/Popup';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { useGooglePopupAuth } from '@app/domains/Auth/Auth.utils/useGooglePopupAuth';
import { getAuthErrorMessage } from '@app/domains/Auth/Auth.utils/getAuthErrorMessage';
import { getAccountSetupErrorNotification } from '@app/domains/Auth/Auth.utils/googleAuth';

import { joinWorkspaceWithInvite } from './Invites.api/joinWorkspaceWithInvite';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  inviteCode: string;
};

/**
 * Lets someone who already has an account join the workspace behind an invite code.
 * They sign in first (Google or email/password) so the invite is applied to their
 * own account, never to an account named by email alone.
 */
export const ExistingUserPopup = ({ isOpen, onClose, inviteCode }: Props) => {
  const auth = getAuth();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { isLoading: isGoogleLoading, startGoogleAuth } = useGooglePopupAuth();

  const form = useForm({
    initialValues: {
      email: '',
      password: '',
    },
    validate: {
      email: (value) => (/^\S+@\S+$/.test(value) ? null : 'Please enter a valid email'),
      password: (value) => (value.length > 0 ? null : 'Please enter your password'),
    },
  });

  const onJoined = () => {
    showNotification({
      color: 'green',
      title: 'Success',
      message: 'You have been added to the workspace',
    });
    onClose();
    router.push(ROUTES.onboarding);
  };

  const showError = (error: unknown) => {
    if (error instanceof AxiosError) {
      showNotification({
        ...getAccountSetupErrorNotification(error, 'Could not join workspace'),
        color: 'red',
      });
      return;
    }

    const authErrorMessage = getAuthErrorMessage(error);

    showNotification({
      color: 'red',
      title: authErrorMessage?.title || 'Something went wrong',
      message: authErrorMessage?.message || 'Please try again later',
    });
  };

  const handleSubmit = async (values: typeof form.values) => {
    try {
      setIsSubmitting(true);

      const { user } = await signInWithEmailAndPassword(auth, values.email, values.password);
      const idToken = await user.getIdToken();

      await joinWorkspaceWithInvite({ idToken, inviteCode });

      onJoined();
    } catch (error) {
      showError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = () =>
    startGoogleAuth({
      onSuccess: async ({ idToken }) => {
        // Joins with the Google account just signed in to. The route only sets up
        // usage/activation data when it's missing, so an existing account keeps its own.
        await joinWorkspaceWithInvite({ idToken, inviteCode });
        onJoined();
      },
      onError: showError,
    });

  return (
    <Popup isOpen={isOpen} onClose={onClose}>
      <Popup.Header>Join Workspace</Popup.Header>
      <Popup.Description>Sign in to your account to join the workspace</Popup.Description>

      <Popup.Body>
        <Stack mt="md">
          <Button
            radius="lg"
            type="button"
            variant="white"
            loading={isGoogleLoading}
            onClick={handleGoogleSignIn}
            disabled={isGoogleLoading || isSubmitting}
            leftIcon={<Avatar size={26} src={`${GOOGLE_FAVICON_URL}google.com`} />}
          >
            Sign in with Google
          </Button>

          <Divider label="Or" labelPosition="center" />

          <form onSubmit={form.onSubmit(handleSubmit)}>
            <Stack>
              <TextInput required placeholder="your@email.com" {...form.getInputProps('email')} />

              <PasswordInput
                required
                radius="lg"
                placeholder="Password"
                autoComplete="current-password"
                {...form.getInputProps('password')}
              />

              <Button type="submit" fullWidth loading={isSubmitting} disabled={isGoogleLoading}>
                Join Workspace
              </Button>
            </Stack>
          </form>
        </Stack>
      </Popup.Body>
    </Popup>
  );
};
