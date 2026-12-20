import {
  Box,
  Text,
  Button,
  Group,
  Stack,
  Center,
  Space,
  Popover,
  ActionIcon,
  ColorPicker,
} from '@mantine/core';
import { useState } from 'react';
import { useForm } from '@mantine/form';
import { showNotification } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { IconPlus, IconTrash, IconCheck, IconPalette, IconPencil } from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { Label } from '@app/domains/Label/Label.types/Label';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { Mention } from '@app/domains/Mention/Mention.types/Mention';
import { createLabel } from '@app/domains/Label/Label.api/createLabel';
import { updateLabel } from '@app/domains/Label/Label.api/updateLabel';
import { deleteLabel } from '@app/domains/Label/Label.api/deleteLabel';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { getLabels, getLabelsQueryKey } from '@app/domains/Label/Label.api/getLabels';
import { addLabelsToMention } from '@app/domains/Mention/Mention.api/addLabelToMention';
import { removeLabelsFromMention } from '@app/domains/Mention/Mention.api/removeLabelFromMention';

const SWATCHES = ['#228be6', '#fa5252', '#fab005', '#40c057', '#be4bdb', '#fd7e14', '#868e96'];

type Props =
  | {
      type: 'default';
      projectId: ProjectId;
      onSelectSuccess?: () => void;
    }
  | {
      type: 'selectable';
      projectId: ProjectId;
      activeMention: Mention;
      onSelectSuccess: () => void;
    };

export const ManageLabels = (props: Props) => {
  const { projectId, type } = props;

  const queryClient = useQueryClient();

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [labelToDelete, setLabelToDelete] = useState<Label | null>(null);

  // Track initial labels that were already on the mention
  const [initialLabelIds] = useState<Set<string>>(
    new Set(props.type === 'selectable' ? props.activeMention.labels?.map((l) => l.id) || [] : [])
  );

  const [selectedLabelIds, setSelectedLabelIds] = useState<Set<string>>(
    new Set(props.type === 'selectable' ? props.activeMention.labels?.map((l) => l.id) || [] : [])
  );

  const query = useQuery(getLabelsQueryKey(projectId), () => getLabels({ projectId }), {
    enabled: !!projectId,
  });

  // Add form
  const addForm = useForm({
    initialValues: {
      value: '',
      description: '',
      color: SWATCHES[0],
    },
    validate: {
      value: (value) => {
        if (!value.trim()) return 'Label name is required';

        return null;
      },
    },
  });

  // Edit form
  const editForm = useForm({
    initialValues: {
      id: '',
      value: '',
      description: '',
      color: SWATCHES[0],
    },
    validate: {
      value: (value, values) => {
        if (!value.trim()) return 'Label name is required';

        return null;
      },
    },
  });

  const updateMentionLabelsMutation = useMutation(
    async () => {
      if (props.type !== 'selectable') {
        throw new Error('Invalid operation for non-selectable mode');
      }

      // Calculate what labels need to be added and removed
      const labelsToAdd = Array.from(selectedLabelIds).filter((id) => !initialLabelIds.has(id));
      const labelsToRemove = Array.from(initialLabelIds).filter((id) => !selectedLabelIds.has(id));

      const promises = [];

      // Add new labels if any
      if (labelsToAdd.length > 0) {
        promises.push(
          addLabelsToMention({
            projectId,
            url: props.activeMention.url,
            labelIds: labelsToAdd,
          })
        );
      }

      // Remove labels if any
      if (labelsToRemove.length > 0) {
        promises.push(
          removeLabelsFromMention({
            projectId,
            url: props.activeMention.url,
            labelIds: labelsToRemove,
          })
        );
      }

      // Execute all operations
      if (promises.length > 0) {
        await Promise.all(promises);
      }

      return { labelsToAdd, labelsToRemove };
    },
    {
      onSuccess: ({ labelsToAdd, labelsToRemove }) => {
        const addedCount = labelsToAdd.length;
        const removedCount = labelsToRemove.length;

        let message = 'Labels updated successfully';
        if (addedCount > 0 && removedCount > 0) {
          message = `Added ${addedCount} and removed ${removedCount} labels`;
        } else if (addedCount > 0) {
          message = `Added ${addedCount} label${addedCount > 1 ? 's' : ''}`;
        } else if (removedCount > 0) {
          message = `Removed ${removedCount} label${removedCount > 1 ? 's' : ''}`;
        }

        showNotification({
          message,
          color: 'green',
          title: 'Labels updated successfully',
        });

        queryClient.invalidateQueries(getLabelsQueryKey(projectId));
        props.onSelectSuccess?.();
      },
      onError: (err: any) => {
        showNotification({
          title: 'Oops!',
          message: err?.response?.data?.message || 'Something went wrong. Please try again',
          color: 'red',
        });
      },
    }
  );

  const createLabelMutation = useMutation(
    (params: { value: string; description: string; color: string }) =>
      createLabel({ ...params, projectId }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(getLabelsQueryKey(projectId));
        setCreateModalOpen(false);
        addForm.reset();
      },
      onError: (err: any) => {
        addForm.setFieldError('value', err?.response?.data?.message || 'Error creating label');
      },
    }
  );

  const updateLabelMutation = useMutation(
    (params: { labelId: string; value: string; description: string; color: string }) =>
      updateLabel({ ...params, projectId }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(getLabelsQueryKey(projectId));
        setEditModalOpen(false);
        editForm.reset();
      },
      onError: (err: any) => {
        editForm.setFieldError('value', err?.response?.data?.message || 'Error updating label');
      },
    }
  );

  const deleteLabelMutation = useMutation(
    (labelId: string) => deleteLabel({ labelId, projectId }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(getLabelsQueryKey(projectId));
      },
    }
  );

  const openAddModal = () => {
    addForm.reset();
    setCreateModalOpen(true);
  };

  const openEditModal = (label: Label) => {
    editForm.setValues({
      id: label.id,
      value: label.value,
      description: label.description || '',
      color: label.color || SWATCHES[0],
    });
    setEditModalOpen(true);
  };

  const handleAdd = (values: typeof addForm.values) => {
    createLabelMutation.mutate({
      value: values.value.trim(),
      description: values.description.trim(),
      color: values.color,
    });
  };

  const handleEdit = (values: typeof editForm.values) => {
    updateLabelMutation.mutate({
      labelId: values.id,
      value: values.value.trim(),
      description: values.description.trim(),
      color: values.color,
    });
  };

  const handleDelete = (labelId: string) => {
    deleteLabelMutation.mutate(labelId);
    setLabelToDelete(null);
  };

  switch (query.status) {
    case 'idle':
    case 'loading':
      return (
        <>
          <Item.Loading />
          <Item.Loading />
          <Item.Loading />
        </>
      );

    case 'error':
      return <ErrorUI label="Something went wrong" retry={query.refetch} />;

    case 'success':
      const labels = query.data;

      return (
        <Stack mih="85vh">
          {labels.length === 0 && (
            <Center mih="60vh">
              <Stack align="center">
                <Box h={120} w={200}>
                  <RiveEmptyState animation="tag" />
                </Box>

                <Text color="dimmed" size="sm" pl="sm" pb="sm">
                  Create labels to organize your mentions
                </Text>

                <Button
                  fullWidth
                  size="xs"
                  onClick={openAddModal}
                  leftIcon={<IconPlus size={16} />}
                >
                  Create Label
                </Button>
              </Stack>
            </Center>
          )}

          <ItemGroup>
            {labels.length > 0 && (
              <>
                {props.type === 'default' && (
                  <Group position="left" mb="xs" mt="xs">
                    <TranslucentButton
                      compact
                      size="sm"
                      onClick={() => {
                        if (editModalOpen) {
                          setEditModalOpen(false);
                        }

                        openAddModal();
                      }}
                      leftIcon={<IconPlus size={16} />}
                    >
                      Add
                    </TranslucentButton>
                  </Group>
                )}

                {labels.map((label: Label) => {
                  if (type === 'selectable') {
                    return (
                      <Item
                        key={label.id}
                        variant="checkbox"
                        checked={selectedLabelIds.has(label.id)}
                        onClick={() => {
                          setSelectedLabelIds((prev) => {
                            const newSet = new Set(prev);
                            if (newSet.has(label.id)) {
                              newSet.delete(label.id);
                            } else {
                              newSet.add(label.id);
                            }
                            return newSet;
                          });
                        }}
                      >
                        <Item.Avatar
                          style={{
                            width: 20,
                            height: 20,
                            minWidth: 20,
                            minHeight: 20,
                            background: label.color || SWATCHES[0],
                          }}
                        >
                          {' '}
                        </Item.Avatar>

                        <Item.Content>
                          <Item.Title truncate>{label.value}</Item.Title>
                          <Item.Description>
                            {label.description || (
                              <span style={{ fontStyle: 'italic', opacity: 0.5 }}>
                                No description
                              </span>
                            )}
                          </Item.Description>
                        </Item.Content>
                      </Item>
                    );
                  }

                  return (
                    <Item key={label.id}>
                      <Item.Avatar
                        style={{
                          background: label.color || SWATCHES[0],
                          width: 20,
                          height: 20,
                          minWidth: 20,
                          minHeight: 20,
                        }}
                      >
                        {' '}
                      </Item.Avatar>

                      <Item.Content>
                        <Item.Title truncate>{label.value}</Item.Title>
                        <Item.Description>
                          {label.description || (
                            <span style={{ fontStyle: 'italic', opacity: 0.5 }}>
                              No description
                            </span>
                          )}
                        </Item.Description>
                      </Item.Content>

                      <Item.Side>
                        <Group spacing="sm" align="center" noWrap>
                          <ActionIcon
                            size="sm"
                            radius="xl"
                            color="gray"
                            title="Edit label"
                            aria-label="Edit label"
                            onClick={() => {
                              if (createModalOpen) {
                                setCreateModalOpen(false);
                              }

                              openEditModal(label);
                            }}
                            sx={{
                              opacity: 0.6,
                              '&:hover': {
                                opacity: 1,
                              },
                            }}
                          >
                            <IconPencil size={18} />
                          </ActionIcon>

                          <ActionIcon
                            size="sm"
                            color="red"
                            radius="xl"
                            title="Delete label"
                            aria-label="Delete label"
                            onClick={() => setLabelToDelete(label)}
                            loading={deleteLabelMutation.isLoading}
                            sx={{
                              opacity: 0.6,
                              '&:hover': {
                                opacity: 1,
                              },
                            }}
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Item.Side>
                    </Item>
                  );
                })}
              </>
            )}
          </ItemGroup>

          {type === 'selectable' && (
            <Button
              mt="auto"
              disabled={
                selectedLabelIds.size === initialLabelIds.size &&
                Array.from(selectedLabelIds).every((id) => initialLabelIds.has(id))
              }
              onClick={() => {
                updateMentionLabelsMutation.mutate();
              }}
              loading={updateMentionLabelsMutation.isLoading}
            >
              Update labels
            </Button>
          )}

          <Popup isOpen={!!labelToDelete} onClose={() => setLabelToDelete(null)}>
            <Popup.Header>Delete Label</Popup.Header>

            <Popup.Description>
              <FadeIn key={labelToDelete?.id}>
                <Text>
                  Are you sure you want to delete the label <b>{labelToDelete?.value}</b>? This
                  action cannot be undone
                </Text>
              </FadeIn>
            </Popup.Description>

            <Popup.Body>
              <Stack mt="xl">
                <Button
                  color="red"
                  loading={deleteLabelMutation.isLoading}
                  onClick={() => labelToDelete && handleDelete(labelToDelete.id)}
                >
                  Yes, delete
                </Button>
              </Stack>
            </Popup.Body>
          </Popup>

          <Popup isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)}>
            <Popup.Header>Create Label</Popup.Header>

            <Popup.Body>
              <form onSubmit={addForm.onSubmit(handleAdd)}>
                <Stack>
                  <TextInput
                    required
                    label="Label Name"
                    disabled={createLabelMutation.isLoading}
                    placeholder="e.g., urgent, positive, complaint, feature-request"
                    {...addForm.getInputProps('value')}
                  />

                  <Textarea
                    minRows={2}
                    label="Description (optional)"
                    placeholder="What this label is for..."
                    disabled={createLabelMutation.isLoading}
                    {...addForm.getInputProps('description')}
                  />

                  <BeautifulColorPicker
                    value={addForm.values.color}
                    disabled={createLabelMutation.isLoading}
                    onChange={(color) => addForm.setFieldValue('color', color)}
                  />

                  <Space h="xl" />

                  <Group position="right">
                    <TranslucentButton
                      type="submit"
                      fullWidth
                      loading={createLabelMutation.isLoading}
                      leftIcon={<IconPlus size={16} />}
                    >
                      Create
                    </TranslucentButton>
                  </Group>
                </Stack>
              </form>
            </Popup.Body>
          </Popup>

          <Popup isOpen={editModalOpen} onClose={() => setEditModalOpen(false)}>
            <Popup.Header>Edit Label</Popup.Header>

            <Popup.Body>
              <Box component="form" onSubmit={editForm.onSubmit(handleEdit)}>
                <Stack>
                  <TextInput
                    label="Label Name"
                    placeholder="e.g., urgent, positive, complaint, feature-request"
                    required
                    disabled={updateLabelMutation.isLoading}
                    {...editForm.getInputProps('value')}
                  />
                  <Textarea
                    label="Description (optional)"
                    placeholder="Describe what this label is used for..."
                    minRows={2}
                    disabled={updateLabelMutation.isLoading}
                    {...editForm.getInputProps('description')}
                  />
                  <BeautifulColorPicker
                    value={editForm.values.color}
                    onChange={(color) => editForm.setFieldValue('color', color)}
                    disabled={updateLabelMutation.isLoading}
                  />

                  <Space h="xl" />

                  <TranslucentButton
                    fullWidth
                    type="submit"
                    color="pink"
                    loading={updateLabelMutation.isLoading}
                    leftIcon={<IconCheck size={16} />}
                  >
                    Save
                  </TranslucentButton>
                </Stack>
              </Box>
            </Popup.Body>
          </Popup>
        </Stack>
      );
  }
};

function BeautifulColorPicker({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (c: string) => void;
  disabled?: boolean;
}) {
  const [customOpen, setCustomOpen] = useState(false);
  const [customColor, setCustomColor] = useState(value);
  const isCustomColor = value && !SWATCHES.includes(value);

  return (
    <Stack spacing="xs">
      <Text size="sm" weight={500}>
        Color
      </Text>

      <Group spacing={12}>
        {SWATCHES.map((color) => (
          <MotionBox
            key={color}
            sx={(t) => ({
              width: 26,
              height: 26,
              display: 'flex',
              background: color,
              borderRadius: '50%',
              alignItems: 'center',
              position: 'relative',
              justifyContent: 'center',
              transition: 'border 0.2s',
              cursor: disabled ? 'not-allowed' : 'pointer',
              boxShadow: value === color ? `0 0 0 2px ${t.colors.dark[7]}` : undefined,
              border: value === color ? `1px solid ${t.colors.gray[3]}` : 'none',
            })}
            whileTap={{ scale: 0.9 }}
            onClick={() => !disabled && onChange(color)}
          >
            {value === color && (
              <IconCheck size={14} color="#fff" style={{ position: 'absolute' }} />
            )}
          </MotionBox>
        ))}

        <Popover
          withArrow
          position="bottom"
          opened={customOpen}
          onClose={() => setCustomOpen(false)}
        >
          <Popover.Target>
            <MotionBox
              sx={(t) => ({
                width: 30,
                height: 30,
                display: 'flex',
                borderRadius: '50%',
                position: 'relative',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'border 0.2s',
                cursor: disabled ? 'not-allowed' : 'pointer',
                background: isCustomColor ? value : t.colors.dark[6],
                boxShadow: isCustomColor ? `0 0 0 2px ${t.colors.dark[7]}` : undefined,
                border: isCustomColor ? `3px solid ${t.colors.pink[6]}` : '2px solid transparent',
              })}
              onClick={() => !disabled && setCustomOpen((o) => !o)}
              whileTap={{ scale: 0.9 }}
            >
              <IconPalette size={18} color="#fff" />

              {isCustomColor && (
                <IconCheck size={14} color="#fff" style={{ position: 'absolute' }} />
              )}
            </MotionBox>
          </Popover.Target>

          <Popover.Dropdown miw={250}>
            <Stack spacing="xs">
              <ColorPicker
                fullWidth
                format="hex"
                value={customColor}
                onChange={(color) => {
                  setCustomColor(color);
                  onChange(color);
                }}
              />

              <Text size="xs" color="dimmed" align="center">
                {customColor.toUpperCase()}
              </Text>
            </Stack>
          </Popover.Dropdown>
        </Popover>
      </Group>
    </Stack>
  );
}
