import axios from 'axios';
import { useState } from 'react';
import { useForm } from '@mantine/form';
import { useUser } from 'next-firebase-auth';
import { useDisclosure } from '@mantine/hooks';
import { IconExternalLink } from '@tabler/icons-react';
import { showNotification } from '@mantine/notifications';
import { Stack, Button, PasswordInput, Text, Space, List } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { PlatformAvatar } from '@app/domains/Mention/Mention.components/PlatformAvatar';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

export const BlueskyAuthDrawer = ({
  isOpen,
  onClose,
  onSuccess,
  projectId,
  workspaceId,
}: Props) => {
  const user = useUser();
  const [isConnecting, setIsConnecting] = useState(false);

  const [handleModalOpened, { open: openHandleModal, close: closeHandleModal }] =
    useDisclosure(false);
  const [appPasswordModalOpened, { open: openAppPasswordModal, close: closeAppPasswordModal }] =
    useDisclosure(false);
  const [securityModalOpened, { open: openSecurityModal, close: closeSecurityModal }] =
    useDisclosure(false);

  const form = useForm({
    initialValues: {
      handle: '',
      appPassword: '',
    },

    validate: {
      handle: (value) => {
        if (!value.trim()) return 'Bluesky handle is required';
        if (!value.includes('.'))
          return 'Please enter a valid Bluesky handle (e.g., username.bsky.social)';
        return null;
      },
      appPassword: (value) => {
        if (!value.trim()) return 'App password is required';
        if (value.length < 8) return 'App password must be at least 8 characters';
        return null;
      },
    },
  });

  const handleSubmit = async (values: { handle: string; appPassword: string }) => {
    if (!user.id) {
      showNotification({
        title: 'Authentication Error',
        message: 'Please sign in to connect your Bluesky account',
        color: 'red',
      });
      return;
    }

    try {
      setIsConnecting(true);

      const response = await axios.post('/api/auth/bsky', {
        handle: values.handle.trim(),
        appPassword: values.appPassword,
        userId: user.id,
        projectId,
        workspaceId,
      });

      if (response.data.success) {
        showNotification({
          title: 'Success!',
          message: 'Your Bluesky account has been connected successfully',
          color: 'green',
        });

        form.reset();
        onSuccess();
        onClose();
      }
    } catch (error: any) {
      console.error('Bluesky connection error:', error);

      const errorMessage =
        error.response?.data?.error || 'Failed to connect Bluesky account. Please try again.';

      showNotification({
        title: 'Connection Failed',
        message: errorMessage,
        color: 'red',
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  return (
    <Drawer opened={isOpen} onClose={handleClose} title="Connect Bluesky Account">
      <form onSubmit={form.onSubmit(handleSubmit)}>
        <Stack spacing="xl">
          <TextInput
            required
            label="Bluesky Handle"
            placeholder="username.bsky.social"
            {...form.getInputProps('handle')}
            onBlur={() => {
              if (!form.isDirty('handle')) return;
              form.validateField('handle');
            }}
          />

          <PasswordInput
            required
            label="App Password"
            placeholder="Enter your app password"
            toggleTabIndex={0}
            {...form.getInputProps('appPassword')}
            onBlur={() => {
              if (!form.isDirty('appPassword')) return;
              form.validateField('appPassword');
            }}
            styles={(t) => ({
              input: {
                background: 'transparent',
                border: `1px solid ${t.colors.gray[9]}`,
              },
            })}
          />

          <Stack spacing="sm">
            <Button
              type="submit"
              fullWidth
              loading={isConnecting}
              disabled={isConnecting || !form.isValid()}
            >
              Connect Account
            </Button>
          </Stack>

          <Space h="xl" />

          <ItemGroup title="Need help?">
            <Item
              onClick={() => {
                if (appPasswordModalOpened) {
                  closeAppPasswordModal();
                }

                if (securityModalOpened) {
                  closeSecurityModal();
                }

                openHandleModal();
              }}
            >
              <Item.Avatar color="black">
                <PlatformAvatar platform="bsky" size={25} />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>Bluesky handle?</Item.Title>
                <Item.Description>How to get your Bluesky handle</Item.Description>
              </Item.Content>
            </Item>

            <Item
              onClick={() => {
                if (handleModalOpened) {
                  closeHandleModal();
                }

                if (securityModalOpened) {
                  closeSecurityModal();
                }

                openAppPasswordModal();
              }}
            >
              <Item.Avatar color="black">
                <PlatformAvatar platform="bsky" size={25} />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>Bluesky app password?</Item.Title>
                <Item.Description>How to create a bluesky app password</Item.Description>
              </Item.Content>
            </Item>

            <Item
              onClick={() => {
                if (handleModalOpened) {
                  closeHandleModal();
                }

                if (appPasswordModalOpened) {
                  closeAppPasswordModal();
                }

                openSecurityModal();
              }}
            >
              <Item.Avatar color="black">
                <PlatformAvatar platform="bsky" size={25} />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>Security information</Item.Title>
                <Item.Description>Is my app password safe?</Item.Description>
              </Item.Content>
            </Item>
          </ItemGroup>
        </Stack>
      </form>

      {/* Handle Help Modal */}
      <Popup isOpen={handleModalOpened} onClose={closeHandleModal}>
        <Popup.Header>How to get your Bluesky handle</Popup.Header>
        <Popup.Body>
          <Text size="sm" mb="sm" color="dimmed">
            Your handle is visible in your profile URL. For example, if your profile is at{' '}
            <strong>bsky.app/profile/username.bsky.social</strong>, then your handle is{' '}
            <strong>username.bsky.social</strong>
          </Text>

          <Button fullWidth onClick={closeHandleModal} mt="xl">
            Got it
          </Button>
        </Popup.Body>
      </Popup>

      {/* App Password Help Modal */}
      <Popup isOpen={appPasswordModalOpened} onClose={closeAppPasswordModal}>
        <Popup.Header>How to create an app password</Popup.Header>
        <Popup.Body>
          <Stack spacing="md">
            <Text size="sm" color="dimmed">
              App passwords are different from your login password and are specifically for
              third-party applications.
            </Text>

            <List spacing="xs" withPadding size="sm" my="md" listStyleType="none">
              <List.Item>1. Go to your the "App Passwords" settings page</List.Item>
              <List.Item>2. Create a new password</List.Item>
              <List.Item>
                3. Use your handle and the generated password to connect your account{' '}
              </List.Item>
            </List>

            <Button
              mt="xl"
              fullWidth
              component="a"
              target="_blank"
              rel="noopener noreferrer"
              leftIcon={<IconExternalLink size={14} />}
              href="https://bsky.app/settings/app-passwords"
            >
              Go to App Passwords Settings
            </Button>
          </Stack>
        </Popup.Body>
      </Popup>

      {/* Security Help Modal */}
      <Popup isOpen={securityModalOpened} onClose={closeSecurityModal}>
        <Popup.Header>Security information</Popup.Header>
        <Popup.Body>
          <Text size="sm" color="dimmed">
            App passwords are separate from your login password and can be revoked at any time. We
            never see your login password
          </Text>

          <Button fullWidth onClick={closeSecurityModal} mt="xl">
            Got it
          </Button>
        </Popup.Body>
      </Popup>
    </Drawer>
  );
};
