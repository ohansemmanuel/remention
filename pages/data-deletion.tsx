import Head from 'next/head';
import { NextPage } from 'next';
import { useForm } from '@mantine/form';
import { withUser } from 'next-firebase-auth';
import { showNotification } from '@mantine/notifications';
import { Stack, Button, Title, Text, Container, Box, useMantineTheme } from '@mantine/core';

import { APP_NAME } from '@app/constants/app';
import { Layout } from '@app/ui-lib/components/Layout';
import { TextInput } from '@app/ui-lib/components/TextInput';

const DataDeletionPage: NextPage = () => {
  const theme = useMantineTheme();

  const form = useForm({
    initialValues: {
      email: '',
      userId: '',
      isSubmitting: false,
    },
    validate: {
      email: (value) => (/^\S+@\S+$/.test(value) ? null : 'Please enter a valid email'),
    },
  });

  const handleSubmit = async (values: typeof form.values) => {
    try {
      form.setFieldValue('isSubmitting', true);

      const response = await fetch('/api/request-data-deletion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        throw new Error('Failed to submit request');
      }

      showNotification({
        message:
          'We will process your data deletion request within 30 days and send you a confirmation email.',
        color: 'green',
        title: 'Request Received',
      });

      form.reset();
    } catch (err) {
      showNotification({
        color: 'red',
        title: 'Request Failed',
        message: 'Failed to submit your request. Please try again later.',
      });
    } finally {
      form.setFieldValue('isSubmitting', false);
    }
  };

  return (
    <>
      <Head>
        <title>{`Request Data Deletion | ${APP_NAME}`}</title>
        <meta name="description" content="Request deletion of your data from our service" />
      </Head>

      <Layout variant="website">
        <Container size="xs" py="10vh">
          <Stack spacing="xl">
            <Title order={1} size="3rem">
              Data Deletion Request
            </Title>

            <Box>
              <Text mb="xl" color="dimmed" size="md">
                In compliance with data protection regulations, we provide a simple process for
                users to request the deletion of their personal data. <br />
                Please fill out the form below and we will process your request within 30 days.
              </Text>

              <form onSubmit={form.onSubmit(handleSubmit)}>
                <Stack spacing="xl">
                  <TextInput
                    required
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

                  <TextInput
                    label="User ID (if known)"
                    placeholder="Enter your user ID"
                    {...form.getInputProps('userId')}
                  />

                  <Button
                    mt="sm"
                    type="submit"
                    loading={form.values.isSubmitting}
                    sx={{
                      backgroundColor: theme.primaryColor[8],
                      ':hover': {
                        backgroundColor: theme.primaryColor[9],
                      },
                    }}
                    disabled={form.values.isSubmitting}
                  >
                    Submit Request
                  </Button>
                </Stack>
              </form>
            </Box>
          </Stack>
        </Container>
      </Layout>
    </>
  );
};

export default withUser()(DataDeletionPage);
