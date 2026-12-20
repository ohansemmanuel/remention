import { useEffect } from 'react';
import { useForm } from '@mantine/form';
import { Stack, Button, useMantineTheme } from '@mantine/core';
import { showNotification } from '@mantine/notifications';
import { getAuth, sendPasswordResetEmail } from 'firebase/auth';

import { useScrollIntoView } from '@mantine/hooks';
import { TextInput } from '@app/ui-lib/components/TextInput';

import { getAuthErrorMessage } from '../../Auth.utils/getAuthErrorMessage';

type Props = {
  onPasswordResetEmailSent: () => void;
};

export const ResetPassword = ({ onPasswordResetEmailSent }: Props) => {
  const auth = getAuth();
  const theme = useMantineTheme();

  const { scrollIntoView, targetRef } = useScrollIntoView<HTMLButtonElement>({
    offset: 60,
  });

  useEffect(() => {
    scrollIntoView();
  }, []);

  const form = useForm({
    initialValues: {
      email: '',
      isSendingResetPasswordEmail: false,
    },

    validate: {
      email: (value) => (/^\S+@\S+$/.test(value) ? null : 'Please enter a valid email'),
    },
  });

  return (
    <form
      onSubmit={form.onSubmit(async (values) => {
        try {
          form.setFieldValue('isSendingResetPasswordEmail', true);

          if (!values.email) {
            throw new Error('Input an email');
          }
          await sendPasswordResetEmail(auth, values.email);
          onPasswordResetEmailSent();
        } catch (error) {
          form.setFieldValue('isLoggingIn', false);
          const authErrorMessage = getAuthErrorMessage(error);

          showNotification({
            title: authErrorMessage?.title || 'Something went wrong',
            message: authErrorMessage?.message || 'Please try again later',
            color: 'red',
          });
        } finally {
          form.setFieldValue('isSendingResetPasswordEmail', false);
        }
      })}
    >
      <Stack spacing="xl">
        <TextInput
          required
          radius="md"
          label="Email"
          placeholder="your@email.com"
          {...form.getInputProps('email')}
          onBlur={() => {
            if (!form.isDirty('email')) return;
            form.validateField('email');
          }}
          autoComplete="email"
          name="email"
        />

        <Button
          mt="xl"
          radius="md"
          type="submit"
          ref={targetRef}
          loading={form.values.isSendingResetPasswordEmail}
          sx={{
            backgroundColor: theme.primaryColor[8],
            ':hover': {
              backgroundColor: theme.primaryColor[9],
            },
          }}
          disabled={form.values.isSendingResetPasswordEmail}
        >
          Send reset instructions
        </Button>
      </Stack>
    </form>
  );
};
