import { useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { AnimatePresence } from 'framer-motion';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { showNotification } from '@mantine/notifications';
import { useMutation, useQueryClient } from 'react-query';
import {
  Box,
  Text,
  Space,
  Title,
  Stack,
  Group,
  Button,
  ActionIcon,
  Container,
} from '@mantine/core';

import { LIST_VARIANT } from '@app/constants/motion';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Popup } from '@app/ui-lib/components/Popup/Popup';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { getSetupStatusQueryKey } from '@app/domains/Project/Project.api/getSetupStatus';

import { createTextSource } from '../../Sources.api/createTextSource';
import { getProjectSourcesQueryKey } from '../../Sources.api/getProjectSources';

type AddTextSourceProps = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  onAddSource?: () => void;
};

export const AddTextSource = ({ projectId, workspaceId, onAddSource }: AddTextSourceProps) => {
  const queryClient = useQueryClient();

  const form = useForm({
    initialValues: {
      blocks: [{ content: '' }],
    },
  });

  const metadataForm = useForm({
    initialValues: {
      title: '',
      description: '',
    },
    validate: {
      title: (value) => (value.trim() ? null : 'Title cannot be empty'),
    },
  });

  const [popupOpened, popupHandlers] = useDisclosure(false);

  const createSourceMutation = useMutation(createTextSource, {
    onSuccess: () => {
      queryClient.invalidateQueries(getProjectSourcesQueryKey([projectId, 'text']));
      queryClient.invalidateQueries(getSetupStatusQueryKey(projectId));

      showNotification({
        color: 'green',
        title: 'Success',
        message: 'Your sources have been added successfully',
      });

      popupHandlers.close();
      metadataForm.reset();
      form.reset();
      form.setFieldValue('blocks', [{ content: '' }]);

      onAddSource?.();
    },
    onError: (error) => {
      console.error(error);

      showNotification({
        color: 'red',
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to add sources',
      });
    },
  });

  const addBlockInput = () => {
    form.insertListItem('blocks', { content: '' });
  };

  const removeBlockInput = (index: number) => {
    form.removeListItem('blocks', index);
  };

  const handleAddBlocks = () => {
    let hasErrors = false;

    form.values.blocks.forEach((block, index) => {
      if (!block.content.trim()) {
        form.setFieldError(`blocks.${index}.content`, 'Text block cannot be empty');
        hasErrors = true;
      } else {
        form.clearFieldError(`blocks.${index}.content`);
      }
    });

    if (!hasErrors) {
      popupHandlers.open();
    }
  };

  const handleSubmitBlocks = () => {
    const { hasErrors } = metadataForm.validate();

    if (!hasErrors) {
      createSourceMutation.mutate({
        projectId,
        workspaceId,
        blocks: form.values.blocks.map((block) => ({
          content: block.content.trim(),
        })),
        title: metadataForm.values.title,
        description: metadataForm.values.description,
      });
    }
  };

  return (
    <>
      <Container size="xs">
        <FadeIn>
          <Stack>
            <Stack spacing={6}>
              <Group spacing={2} position="apart">
                <Stack spacing={2}>
                  <Title order={2} size="h5" opacity={0.9}>
                    Add Text Blocks
                  </Title>
                  <Text size="sm" color="dimmed">
                    Add text content to extract knowledge for your AI agents. Focus on the most
                    useful sections.
                  </Text>
                </Stack>
              </Group>
            </Stack>

            <Space h="xs" />

            <Box>
              <MotionBox variants={LIST_VARIANT.parent} initial="hidden" animate="visible">
                <Stack spacing="md">
                  <AnimatePresence>
                    {form.values.blocks.map((block, index) => (
                      <MotionBox
                        key={index}
                        variants={LIST_VARIANT.child}
                        exit={{ opacity: 0, y: -10 }}
                      >
                        <Group position="apart" align="center">
                          <Textarea
                            size="sm"
                            minRows={4}
                            label={`Text block ${index + 1}`}
                            placeholder="Paste your text content here..."
                            sx={{ flex: 1 }}
                            {...form.getInputProps(`blocks.${index}.content`)}
                          />

                          {form.values.blocks.length > 1 && (
                            <ActionIcon
                              variant="subtle"
                              onClick={() => removeBlockInput(index)}
                              sx={{ marginTop: '4px' }}
                            >
                              <IconTrash size={16} color="red" />
                            </ActionIcon>
                          )}
                        </Group>
                      </MotionBox>
                    ))}
                  </AnimatePresence>

                  <MotionBox variants={LIST_VARIANT.child} ml="auto" mt="lg">
                    <TranslucentButton
                      compact
                      color="pink"
                      variant="light"
                      onClick={addBlockInput}
                      leftIcon={<IconPlus size={16} />}
                    >
                      Add block
                    </TranslucentButton>
                  </MotionBox>

                  <Space h="md" />

                  <MotionBox variants={LIST_VARIANT.child}>
                    <Button onClick={handleAddBlocks} fullWidth>
                      Add sources
                    </Button>
                  </MotionBox>
                </Stack>
              </MotionBox>
            </Box>
          </Stack>
        </FadeIn>
      </Container>

      <Popup isOpen={popupOpened} onClose={popupHandlers.close}>
        <Popup.Header withoutFormatting>Provide details</Popup.Header>
        <Popup.Description>
          Add a title and optional description for this group of text blocks
        </Popup.Description>

        <Popup.Body>
          <Stack spacing="md" mt="md">
            <TextInput
              required
              label="Title"
              placeholder="Customer interview notes"
              {...metadataForm.getInputProps('title')}
            />

            <Textarea
              minRows={2}
              label="Description (optional)"
              placeholder="Key takeaways from user feedback sessions"
              {...metadataForm.getInputProps('description')}
            />

            <Button
              mt="xl"
              fullWidth
              onClick={handleSubmitBlocks}
              loading={createSourceMutation.isLoading}
            >
              Continue
            </Button>
          </Stack>
        </Popup.Body>
      </Popup>
    </>
  );
};
