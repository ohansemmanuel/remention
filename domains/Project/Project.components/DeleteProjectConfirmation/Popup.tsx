import { useForm } from '@mantine/form';
import { useRouter } from 'next/router';
import { useMutation } from 'react-query';
import { useState, useEffect } from 'react';
import { AlertTriangle } from 'tabler-icons-react';
import { showNotification } from '@mantine/notifications';
import { IconTrash, IconClock, IconAlertCircleFilled } from '@tabler/icons-react';
import { rem, Text, Stack, Space, Group, Center, Button, Collapse, Alert } from '@mantine/core';

import { ROUTES } from '@app/constants/routes';
import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';

import { Project } from '../../Project.types/Project';
import { deleteProject } from '../../Project.api/deleteProject';

type DeleteProjectConfirmationState =
  | { type: 'initial' }
  | { type: 'confirming' }
  | { type: 'rate_limited'; message: string };

type Props = {
  project: Project;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
};

export const DeleteProjectConfirmationPopup = ({ project, isOpen, onClose, onSuccess }: Props) => {
  const router = useRouter();

  const [showTimeLimitReason, setShowTimeLimitReason] = useState(false);

  const [state, setState] = useState<DeleteProjectConfirmationState>({ type: 'initial' });

  const expectedDeleteText = `delete-${project.name.toLowerCase()}`;

  const form = useForm({
    initialValues: {
      confirmationText: '',
    },
    validate: {
      confirmationText: (value) => {
        if (!value) {
          return 'Please enter the confirmation text';
        }
        if (value !== expectedDeleteText) {
          return `Please type "${expectedDeleteText}" to confirm deletion`;
        }
        return null;
      },
    },
  });

  // Reset form when entering confirming state
  useEffect(() => {
    if (state.type === 'confirming') {
      form.reset();
    }
  }, [state.type]);

  const handleClose = () => {
    setState({ type: 'initial' });
    form.reset();
    onClose();
  };

  const deleteProjectMutation = useMutation(
    async () => {
      return deleteProject({ projectId: project.id });
    },
    {
      onSuccess: (result) => {
        switch (result.type) {
          case 'success':
            showNotification({
              color: 'green',
              title: 'Project deleted',
              message: `We've deleted ${project.name} and all associated keywords`,
            });

            onSuccess?.();
            setState({ type: 'initial' });

            form.reset();
            onClose();

            router.push(ROUTES.plainOverview);
            break;

          case 'rate_limited':
            setState({
              type: 'rate_limited',
              message: result.message,
            });
            break;

          case 'not_found':
            showNotification({
              color: 'red',
              title: 'Project not found',
              message: 'The project may be wrong or deleted',
            });
            break;

          case 'unauthorized':
            showNotification({
              color: 'red',
              title: 'Unauthorized',
              message: 'You are not authorized to delete this project.',
            });
            break;

          case 'validation_error':
            showNotification({
              color: 'red',
              title: 'Something went wrong',
              message: result.errors.join(', '),
            });
            break;

          case 'unknown_error':
            showNotification({
              color: 'red',
              title: 'Something went wrong',
              message: result.message,
            });
            break;

          default:
            return assertNever(result);
        }
      },
      onError: (error) => {
        showNotification({
          color: 'red',
          title: 'Something went wrong',
          message: 'Project not deleted. Please try again later',
        });
      },
    }
  );

  const handleConfirmedDelete = () => {
    const validation = form.validate();

    if (!validation.hasErrors) {
      deleteProjectMutation.mutate();
    }
  };

  const renderContent = () => {
    switch (state.type) {
      case 'initial':
        return (
          <>
            <Popup.Header withoutFormatting>Delete this project</Popup.Header>
            <Popup.Description>
              <Text>
                Are you sure you want to delete{' '}
                <Text component="span" weight={700} color="pink.5">
                  {project.name}
                </Text>{' '}
                ?
              </Text>
            </Popup.Description>

            <Popup.Body mt="xl">
              <ItemGroup>
                <Item>
                  <Item.Avatar>
                    <AlertTriangle size={rem(24)} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>Irreversible</Item.Title>
                    <Item.Description>
                      This action will delete all associated keywords and cannot be undone
                    </Item.Description>
                  </Item.Content>
                </Item>

                <Item>
                  <Item.Avatar>
                    <IconClock size={rem(24)} />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>Time Limit</Item.Title>
                    <Item.Description>
                      After deletion, you won't be able to delete another project for 72 hours
                    </Item.Description>
                  </Item.Content>
                </Item>

                <Space h="xl" />
                <Space h="xl" />

                <Button
                  fullWidth
                  color="red"
                  leftIcon={<IconTrash size={16} />}
                  onClick={() => setState({ type: 'confirming' })}
                >
                  Delete Project
                </Button>
              </ItemGroup>
            </Popup.Body>
          </>
        );

      case 'confirming':
        return (
          <>
            <Popup.Header withoutFormatting>Final Confirmation</Popup.Header>

            <Popup.Description>
              <Text>
                You're about to permanently delete{' '}
                <Text component="span" weight={700} color="red.5">
                  {project.name}
                </Text>{' '}
                and all its keywords. This action cannot be undone, and you won't be able to delete
                another project for 72 hours.
              </Text>
            </Popup.Description>

            <Center my="xl">
              <IconAlertCircleFilled size={100} color="red" strokeWidth={2} />
            </Center>

            <Popup.Body>
              <Stack spacing="md">
                <TextInput
                  required
                  autoFocus
                  autoComplete="off"
                  placeholder={expectedDeleteText}
                  {...form.getInputProps('confirmationText')}
                  label={`Type "${expectedDeleteText}" to confirm deletion`}
                />

                <Button
                  mt="xl"
                  fullWidth
                  color="red"
                  onClick={handleConfirmedDelete}
                  leftIcon={<IconTrash size={16} />}
                  loading={deleteProjectMutation.isLoading}
                  disabled={!form.isValid() || !form.values.confirmationText}
                >
                  Yes, Delete Forever
                </Button>
              </Stack>
            </Popup.Body>
          </>
        );

      case 'rate_limited':
        return (
          <>
            <Popup.Header withoutFormatting>
              Please Wait Before Deleting Another Project
            </Popup.Header>

            <Center my="xl">
              <IconClock size={100} />
            </Center>

            <Popup.Description>{state.message}</Popup.Description>

            <Group>
              <TranslucentButton
                compact
                my="sm"
                ml="auto"
                onClick={() => setShowTimeLimitReason((prev) => !prev)}
              >
                {showTimeLimitReason ? 'Hide' : 'See'} why
              </TranslucentButton>
            </Group>

            <Collapse in={showTimeLimitReason}>
              <Alert title="Why wait?" color="gray.6">
                <Text size="sm">
                  This limit prevents misuse and attempts to circumvent plan limits. Need help?
                  Contact us
                </Text>
              </Alert>
            </Collapse>

            <Popup.Body mt="xl">
              <Button onClick={handleClose} fullWidth>
                Got it
              </Button>
            </Popup.Body>
          </>
        );

      default:
        return assertNever(state);
    }
  };

  return (
    <Popup size="md" isOpen={isOpen} onClose={handleClose}>
      <FadeIn key={state.type}>{renderContent()}</FadeIn>
    </Popup>
  );
};
