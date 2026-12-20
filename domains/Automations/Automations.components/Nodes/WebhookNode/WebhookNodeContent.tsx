import React, { useState } from 'react';
import { useForm } from '@mantine/form';
import { IconChevronDown, IconExternalLink, IconHelpCircle } from '@tabler/icons-react';
import { Stack, ActionIcon, Group, Anchor, Collapse, Text, Popover, Badge } from '@mantine/core';

import { TextInput } from '@app/ui-lib/components/TextInput';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';

import { WebhookData } from './types';

type Props = {
  id: string;
  data: WebhookData;
  updateNodeData: (nodeId: string, newData: WebhookData) => void;
};

export const WebhookNodeContent = ({ id, data, updateNodeData }: Props) => {
  const [showSigningSecret, setShowSigningSecret] = useState(false);

  const form = useForm({
    initialValues: {
      url: data.url || '',
      signingSecret: data.signingSecret || '',
    },
    validate: {
      url: (value) => {
        if (!value.trim()) return null;
        try {
          new URL(value.trim());
          return null;
        } catch {
          return 'Please enter a valid URL';
        }
      },
      signingSecret: (value) => {
        // Only validate if there's content (since it's optional)
        if (!value.trim()) return null;

        const secret = value.trim();

        // Check minimum length
        if (secret.length < 16) {
          return 'Secret must be at least 16 characters long';
        }

        // Check for default/weak patterns
        if (secret === 'default-webhook-secret') {
          return 'Using default secret is not secure for production';
        }

        // Check for common weak patterns
        if (/^(123|abc|password|secret|test)/i.test(secret)) {
          return 'Secret appears to use common weak patterns';
        }

        // Warning for recommended length (but don't block)
        if (secret.length < 32) {
          // This is a warning, not an error, so we'll let it pass
          return null;
        }

        return null;
      },
    },
  });

  const handleSubmit = (values: { url: string; signingSecret: string }) => {
    updateNodeData(id, {
      ...data,
      url: values.url.trim(),
      signingSecret: values.signingSecret.trim(),
    });
    form.resetDirty();
  };

  const isProcessingNode =
    data.runState?.status === 'loading' || data.runState?.status === 'paused';

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack spacing="md">
        <Stack spacing={3}>
          <Group position="apart">
            <Text size="sm" color="dimmed" fw={500}>
              URL
            </Text>

            <Popover
              withArrow
              width={200}
              shadow="md"
              position="bottom"
              classNames={{ dropdown: 'nowheel nodrag' }}
            >
              <Popover.Target>
                <ActionIcon variant="subtle" size="sm" radius="lg" className="nowheel nodrag">
                  <IconHelpCircle size={16} color="gray" />
                </ActionIcon>
              </Popover.Target>
              <Popover.Dropdown>
                <Text size="sm" color="dimmed">
                  You can begin testing your webhook with a free service like{' '}
                  <Anchor href="https://webhook.site" target="_blank">
                    webhook.site
                  </Anchor>
                </Text>
              </Popover.Dropdown>
            </Popover>
          </Group>

          <TextInput
            size="sm"
            withUrlIcon
            placeholder="https://your-webhook-endpoint.com/webhook"
            disabled={isProcessingNode}
            className="nowheel nodrag"
            rightSection={
              form.values.url && !form.errors.url ? (
                <Anchor href={form.values.url} target="_blank">
                  <ActionIcon color="pink" variant="subtle" size="sm" radius="lg">
                    <IconExternalLink size={14} />
                  </ActionIcon>
                </Anchor>
              ) : null
            }
            {...form.getInputProps('url')}
          />
        </Stack>

        <Stack spacing={3}>
          <Group position="apart">
            <Group spacing={1}>
              <Text size="sm" color="dimmed" fw={500}>
                Signing secret (optional)
              </Text>
              <ActionIcon
                onClick={() => setShowSigningSecret(!showSigningSecret)}
                className="nowheel nodrag"
              >
                <IconChevronDown size={16} color="gray" />
              </ActionIcon>
            </Group>

            <Popover width={300} position="bottom" classNames={{ dropdown: 'nowheel nodrag' }}>
              <Popover.Target>
                <ActionIcon variant="subtle" size="sm" radius="lg" className="nowheel nodrag">
                  <IconHelpCircle size={16} color="gray" />
                </ActionIcon>
              </Popover.Target>
              <Popover.Dropdown>
                <Text size="sm" color="dimmed">
                  This signature is included in the request headers, allowing you to verify that the
                  webhook came from Remention and wasn't tampered with.
                </Text>
              </Popover.Dropdown>
            </Popover>
          </Group>

          <Collapse in={showSigningSecret}>
            <TextInput
              size="sm"
              disabled={isProcessingNode}
              className="nowheel nodrag"
              placeholder="Add signing secret for additional security"
              {...form.getInputProps('signingSecret')}
            />
          </Collapse>
        </Stack>

        <Collapse in={form.isDirty()}>
          <Group mt="xs" align="center">
            <Badge
              variant="dot"
              color="pink"
              sx={{
                border: 0,
              }}
            >
              You have unsaved changes
            </Badge>
          </Group>
        </Collapse>

        <Group position="right" mb="xs">
          <TranslucentButton type="submit" disabled={isProcessingNode}>
            Save
          </TranslucentButton>
        </Group>
      </Stack>
    </form>
  );
};

const Loading = () => (
  <Stack spacing="sm">
    <TextInput size="sm" placeholder="Loading..." disabled />
    <TextInput size="sm" placeholder="Loading..." disabled />
    <Group position="right">
      <TranslucentButton type="submit" disabled>
        Save
      </TranslucentButton>
    </Group>
  </Stack>
);

WebhookNodeContent.Loading = Loading;
