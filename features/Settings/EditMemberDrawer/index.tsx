import { useEffect, useState } from 'react';
import { useForm } from '@mantine/form';
import { useUser } from 'next-firebase-auth';
import { IconCheck } from '@tabler/icons-react';
import { useMutation, useQuery } from 'react-query';
import { Stack, Button, Avatar, Group, Text } from '@mantine/core';
import { showNotification } from '@mantine/notifications';

import {
  getMemberProjectAccess,
  getMemberProjectAccessQueryKey,
} from '@app/domains/Workspace/Workspace.api/getMemberProjectAccess';

import { Item } from '@app/ui-lib/components/Item';
import { Error } from '@app/ui-lib/components/Error';
import { assertNever } from '@app/utils/assertNever';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { Project } from '@app/domains/Project/Project.types/Project';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { WorkspaceMember } from '@app/domains/Workspace/Workspace.types/WorkspaceMember';
import { updateMemberName } from '@app/domains/Workspace/Workspace.api/updateMemberName';
import { removeWorkspaceMember } from '@app/domains/Workspace/Workspace.api/removeWorkspaceMember';
import { updateMemberProjectAccess } from '@app/domains/Workspace/Workspace.api/updateMemberProjectAccess';

import { ManageProjectAccess } from './ManageProjectAccess';

type Props = {
  member: WorkspaceMember | null;
  workspace: Workspace;
  allProjects: Project[];
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

export const EditMemberDrawer = ({
  member,
  workspace,
  allProjects,
  isOpen,
  onClose,
  onSuccess,
}: Props) => {
  const user = useUser();

  const form = useForm({
    initialValues: {
      name: member?.name || '',
      selectedProjectIds: [] as ProjectId[],
    },
    validate: {
      name: (value) => {
        if (!value || value.trim().length === 0) {
          return 'Member name is required';
        }
        if (value.length > 100) {
          return 'Member name must be less than 100 characters';
        }
        return null;
      },
    },
  });

  const memberProjectAccessQuery = useQuery(
    getMemberProjectAccessQueryKey([
      {
        memberId: member?.userId,
        workspaceId: workspace.id,
      },
    ]),
    async () => {
      const result = await getMemberProjectAccess({
        memberId: member?.userId,
        workspaceId: workspace.id,
      });

      return result;
    },
    {
      enabled: isOpen && !!member,
      onSuccess: (data) => {
        if (data) {
          form.setFieldValue('selectedProjectIds', data.accessibleProjectIds);
          // Reset dirty state after loading initial project access data
          form.resetDirty({
            name: form.values.name,
            selectedProjectIds: data.accessibleProjectIds,
          });
        }
      },
    }
  );

  const updateMemberNameMutation = useMutation({
    mutationFn: updateMemberName,
    onSuccess: () => {
      showNotification({
        title: 'Success',
        color: 'green',
        message: 'Member name updated successfully',
      });
      onSuccess();
    },
    onError: (error: Error) => {
      showNotification({
        color: 'red',
        message: error.message,
        title: 'Something went wrong',
      });
    },
  });

  const updateProjectAccessMutation = useMutation({
    mutationFn: updateMemberProjectAccess,
    onSuccess: () => {
      showNotification({
        title: 'Access updated',
        color: 'green',
        message: 'Member project access updated',
      });
      onSuccess();
    },
    onError: (error: Error) => {
      showNotification({
        color: 'red',
        message: error.message,
        title: 'Something went wrong',
      });
    },
  });

  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);

  const removeMemberMutation = useMutation({
    mutationFn: removeWorkspaceMember,
    onSuccess: () => {
      showNotification({
        title: 'Member removed',
        color: 'green',
        message: `${member?.name || 'The member'} no longer has access to this workspace`,
      });
      setIsConfirmingRemoval(false);
      onSuccess();
    },
    onError: (error: Error) => {
      setIsConfirmingRemoval(false);
      showNotification({
        color: 'red',
        message: error.message,
        title: 'Could not remove member',
      });
    },
  });

  /**
   * Reset form values when member changes
   */
  useEffect(() => {
    if (member?.name) {
      form.setValues({
        name: member.name,
        selectedProjectIds: [],
      });
      // Reset dirty state with new initial values
      form.resetDirty({
        name: member.name,
        selectedProjectIds: [],
      });
    }
  }, [member]);

  const handleSubmit = async (values: typeof form.values) => {
    if (!user?.id || !member) {
      showNotification({
        title: 'Error',
        message: 'User not authenticated or member not selected',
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

    const promises: Promise<any>[] = [];

    // Only update member name if it has changed
    if (form.isDirty('name')) {
      const namePromise = updateMemberNameMutation.mutateAsync({
        userId: member.userId,
        workspaceId: workspace.id,
        name: values.name.trim(),
        token,
      });
      promises.push(namePromise);
    }

    // Only update project access if it has changed and member is not an admin
    if (member.role !== 'admin' && form.isDirty('selectedProjectIds')) {
      const accessPromise = updateProjectAccessMutation.mutateAsync({
        token,
        memberId: member.userId,
        workspaceId: workspace.id,
        projectIds: values.selectedProjectIds,
      });
      promises.push(accessPromise);
    }

    try {
      if (promises.length > 0) {
        await Promise.all(promises);
      }
    } catch (error) {
      // Individual mutations will show their own error notifications
    }
  };

  const handleProjectAccessToggle = (projectId: ProjectId) => {
    const currentProjectIds = form.values.selectedProjectIds;
    if (currentProjectIds.includes(projectId)) {
      form.setFieldValue(
        'selectedProjectIds',
        currentProjectIds.filter((id) => id !== projectId)
      );
    } else {
      form.setFieldValue('selectedProjectIds', [...currentProjectIds, projectId]);
    }
  };

  const handleClose = () => {
    form.reset();
    setIsConfirmingRemoval(false);
    onClose();
  };

  const isAdmin = member?.role === 'admin';
  const isSelf = !!member && member.userId === user.id;
  const isLoading =
    updateMemberNameMutation.isLoading ||
    updateProjectAccessMutation.isLoading ||
    removeMemberMutation.isLoading;

  return (
    <Drawer opened={isOpen} onClose={handleClose} title="Edit Workspace Team">
      <form
        onSubmit={form.onSubmit(handleSubmit)}
        style={{
          height: '100%',
        }}
      >
        <Stack h="100%" spacing="xl">
          <TextInput
            label="Name"
            placeholder="Enter name"
            disabled={isLoading}
            {...form.getInputProps('name')}
          />

          {!isAdmin && (
            <>
              <Stack spacing="sm">
                {(() => {
                  switch (memberProjectAccessQuery.status) {
                    case 'idle':
                    case 'loading':
                      return (
                        <Stack spacing="xs">
                          <Item.Loading />
                          <Item.Loading />
                        </Stack>
                      );

                    case 'error':
                      return (
                        <Error
                          label="Failed to load user project access"
                          retry={memberProjectAccessQuery.refetch}
                        />
                      );

                    case 'success':
                      if (allProjects.length > 0) {
                        return (
                          <ManageProjectAccess
                            allProjects={allProjects}
                            selectedProjectIds={form.values.selectedProjectIds}
                            handleProjectAccessToggle={handleProjectAccessToggle}
                          />
                        );
                      }

                      return null;

                    default:
                      return assertNever(memberProjectAccessQuery);
                  }
                })()}
              </Stack>
            </>
          )}

          {isAdmin && (
            <ItemGroup title="Project Access">
              <Item>
                <Item.Avatar color="gray" size="sm">
                  <Avatar size="100%">
                    <IconCheck size={24} />
                  </Avatar>
                </Item.Avatar>
                <Item.Content>
                  <Item.Title>Admin rights</Item.Title>
                  <Item.Description>As an admin you have access to all projects</Item.Description>
                </Item.Content>
              </Item>
            </ItemGroup>
          )}

          {member && !isSelf && (
            <Stack spacing="xs">
              <Text size="sm" fw={500} color="dimmed">
                Remove member
              </Text>
              <Text size="sm">
                {isConfirmingRemoval
                  ? `Remove ${member.name} from ${workspace.name}?`
                  : `${member.name} will immediately lose access to this workspace and its projects`}
              </Text>

              {isConfirmingRemoval ? (
                <Group spacing="xs" grow>
                  <Button
                    color="red"
                    loading={removeMemberMutation.isLoading}
                    onClick={() =>
                      removeMemberMutation.mutate({
                        userId: member.userId,
                        workspaceId: workspace.id,
                      })
                    }
                  >
                    Yes, remove
                  </Button>
                  <Button
                    variant="default"
                    disabled={removeMemberMutation.isLoading}
                    onClick={() => setIsConfirmingRemoval(false)}
                  >
                    Cancel
                  </Button>
                </Group>
              ) : (
                <Button
                  color="red"
                  variant="light"
                  disabled={isLoading}
                  onClick={() => setIsConfirmingRemoval(true)}
                >
                  Remove member
                </Button>
              )}
            </Stack>
          )}

          <Stack spacing="sm" mt="auto">
            <Button
              fullWidth
              type="submit"
              loading={isLoading}
              disabled={!form.isDirty() || isLoading}
            >
              Save Changes
            </Button>
            <Button variant="subtle" fullWidth onClick={handleClose} disabled={isLoading}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      </form>
    </Drawer>
  );
};
