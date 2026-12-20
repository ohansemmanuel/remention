import { useUser } from 'next-firebase-auth';
import { useForm } from '@mantine/form';
import { Stack, Button } from '@mantine/core';
import { useMutation } from 'react-query';
import { showNotification } from '@mantine/notifications';

import { Drawer } from '@app/ui-lib/components/Drawer';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { updateWorkspaceName } from '@app/domains/Workspace/Workspace.api/updateWorkspaceName';

type Props = {
  workspace: Workspace;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

export const WorkspaceEditDrawer = ({ workspace, isOpen, onClose, onSuccess }: Props) => {
  const user = useUser();

  const form = useForm({
    initialValues: {
      name: workspace.name,
    },
    validate: {
      name: (value) => {
        if (!value || value.trim().length === 0) {
          return 'Workspace name is required';
        }
        if (value.length > 100) {
          return 'Workspace name must be less than 100 characters';
        }
        return null;
      },
    },
  });

  const updateWorkspaceNameMutation = useMutation({
    mutationFn: updateWorkspaceName,
    onSuccess: () => {
      showNotification({
        title: 'That worked!',
        message: 'Workspace name updated successfully',
        color: 'green',
      });
      onSuccess();
    },
    onError: (error: Error) => {
      showNotification({
        title: 'Something went wrong',
        message: error.message,
        color: 'red',
      });
    },
  });

  const handleSubmit = async (values: typeof form.values) => {
    if (!user?.id) {
      showNotification({
        title: 'Something went wrong',
        message: 'Could not authenticate your account',
        color: 'red',
      });
      return;
    }

    const token = await user.getIdToken();
    if (!token) {
      showNotification({
        title: 'Something went wrong',
        message: 'Could not authenticate your account',
        color: 'red',
      });
      return;
    }

    updateWorkspaceNameMutation.mutate({
      workspaceId: workspace.id,
      name: values.name.trim(),
      token,
    });
  };

  const handleClose = () => {
    form.reset();
    onClose();
  };

  return (
    <Drawer opened={isOpen} onClose={handleClose} title="Edit Workspace">
      <form
        onSubmit={form.onSubmit(handleSubmit)}
        style={{
          height: '100%',
        }}
      >
        <Stack h="100%" spacing="md">
          <TextInput
            label="Name"
            placeholder="Enter workspace name"
            disabled={updateWorkspaceNameMutation.isLoading}
            {...form.getInputProps('name')}
          />

          <Stack spacing="sm" mt="auto">
            <Button type="submit" fullWidth loading={updateWorkspaceNameMutation.isLoading}>
              Save Changes
            </Button>
            <Button
              variant="subtle"
              fullWidth
              onClick={handleClose}
              disabled={updateWorkspaceNameMutation.isLoading}
            >
              Cancel
            </Button>
          </Stack>
        </Stack>
      </form>
    </Drawer>
  );
};
