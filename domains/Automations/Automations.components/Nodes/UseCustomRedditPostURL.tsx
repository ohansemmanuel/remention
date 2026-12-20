import { useForm } from '@mantine/form';
import { Popup } from '@app/ui-lib/components/Popup';
import { Stack, Alert, Text, Button, Space, Collapse } from '@mantine/core';

import { TextInput } from '@app/ui-lib/components/TextInput';
import { isReplyableRedditUrl } from '@app/domains/Reply/Reply.utils/isReplyableRedditUrl';

type UseCustomRedditPostURLProps = {
  open: boolean;
  onClose: () => void;
  onSave: (url: string) => void;
  initialValue?: string;
};

type FormValues = {
  url: string;
};

export const UseCustomRedditPostURL = ({
  open,
  onClose,
  onSave,
  initialValue = '',
}: UseCustomRedditPostURLProps) => {
  const form = useForm<FormValues>({
    initialValues: {
      url: initialValue,
    },
    validate: {
      url: (value) => {
        const trimmedValue = value.trim();

        // Allow empty strings (user can clear the URL)
        if (trimmedValue === '') {
          return null;
        }

        // Validate Reddit URL format
        if (!isReplyableRedditUrl(trimmedValue)) {
          return 'Please enter a valid Reddit post URL';
        }

        return null;
      },
    },
  });

  const handleSubmit = (values: FormValues) => {
    const trimmedUrl = values.url.trim();
    onSave(trimmedUrl);
    onClose();
  };

  const handleCancel = () => {
    form.setFieldValue('url', initialValue);
    form.clearErrors();
    onClose();
  };

  return (
    <Popup isOpen={open} onClose={handleCancel}>
      <Popup.Header>Custom Reddit Post</Popup.Header>
      <Popup.Description>
        Enter a specific Reddit post URL to test your automation
      </Popup.Description>

      <Space h="md" />

      <Popup.Body>
        <form onSubmit={form.onSubmit(handleSubmit)}>
          <Stack spacing="xl">
            <TextInput
              label="Reddit Post URL"
              placeholder="https://reddit.com/r/askreddit/comments/..."
              {...form.getInputProps('url')}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  form.onSubmit(handleSubmit)();
                }
              }}
            />

            <Collapse in={form.values.url.trim() !== ''}>
              <Alert color="gray">
                <Text fw={500} c="dimmed">
                  NB
                </Text>
                <Text size="sm" c="dimmed">
                  If fetching your post fails, we'll fallback to a default subreddit post instead
                </Text>
              </Alert>
            </Collapse>

            <Space h="xl" />

            <Button type="submit" disabled={Object.keys(form.errors).length > 0}>
              {form.values.url.trim() === '' ? 'Clear URL' : 'Use this Post'}
            </Button>
          </Stack>
        </form>
      </Popup.Body>
    </Popup>
  );
};
