import { useForm } from '@mantine/form';
import { AnimatePresence } from 'framer-motion';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { showNotification } from '@mantine/notifications';
import { useMutation, useQueryClient } from 'react-query';
import { Box, Stack, Group, Button, ActionIcon, Space } from '@mantine/core';

import { LIST_VARIANT } from '@app/constants/motion';
import { Popup } from '@app/ui-lib/components/Popup/Popup';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';

import { Source } from '../../Sources.types/Source';
import { isTextSource } from '../../Sources.utils/isTextSource';
import { updateTextSource } from '../../Sources.api/updateTextSource';
import { getProjectSourcesQueryKey } from '../../Sources.api/getProjectSources';
import { getTextSourceBlocksStatusQueryKey } from '../../Sources.api/getTextSourceBlocksStatus';

type AddBlocksToTextSourceProps = {
  source: Source;
  isOpen: boolean;
  onClose: () => void;
  onBlocksAdded?: () => void;
};

export const AddBlocksToTextSource = ({
  source,
  isOpen,
  onClose,
  onBlocksAdded,
}: AddBlocksToTextSourceProps) => {
  const queryClient = useQueryClient();

  if (!isTextSource(source)) {
    return null;
  }

  const form = useForm({
    initialValues: {
      blocks: [{ content: '' }],
    },
  });

  const updateMutation = useMutation(updateTextSource, {
    onSuccess: (data) => {
      queryClient.invalidateQueries(getProjectSourcesQueryKey([source.projectId, 'text']));
      queryClient.invalidateQueries(getTextSourceBlocksStatusQueryKey([source.id]));

      showNotification({
        color: 'green',
        title: 'Success',
        message: `Added ${data.data.addedBlocksCount} new block${
          data.data.addedBlocksCount === 1 ? '' : 's'
        } to source.`,
      });

      onClose();
      form.reset();
      form.setFieldValue('blocks', [{ content: '' }]);
      onBlocksAdded?.();
    },
    onError: (error) => {
      console.error(error);

      showNotification({
        color: 'red',
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to add blocks',
      });
    },
  });

  const addBlockInput = () => {
    form.insertListItem('blocks', { content: '' });
  };

  const removeBlockInput = (index: number) => {
    form.removeListItem('blocks', index);
  };

  const handleSubmit = () => {
    let hasErrors = false;

    form.values.blocks.forEach((block, index) => {
      if (!block.content.trim()) {
        form.setFieldError(`blocks.${index}.content`, 'Text block cannot be empty');
        hasErrors = true;
      } else {
        form.clearFieldError(`blocks.${index}.content`);
      }
    });

    if (hasErrors) {
      return;
    }

    const newBlocks = form.values.blocks
      .map((block) => ({ content: block.content.trim() }))
      .filter((block) => block.content.length > 0);

    if (newBlocks.length === 0) {
      showNotification({
        color: 'orange',
        title: 'No new blocks',
        message: 'Please add at least one new block of text.',
      });
      return;
    }

    updateMutation.mutate({
      sourceId: source.id,
      projectId: source.projectId,
      workspaceId: source.workspaceId,
      data: {
        addBlocks: newBlocks,
      },
    });
  };

  const handleClose = () => {
    onClose();
    form.reset();
    form.setFieldValue('blocks', [{ content: '' }]);
  };

  return (
    <Popup isOpen={isOpen} onClose={handleClose}>
      <Popup.Header withoutFormatting>Add new blocks</Popup.Header>
      <Popup.Description>
        Add new text blocks to "{source.data.title}". Only the new blocks will be processed
      </Popup.Description>

      <Popup.Body>
        <Box mt="md">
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
                          disabled={updateMutation.isLoading}
                        >
                          <IconTrash size={16} color="red" />
                        </ActionIcon>
                      )}
                    </Group>
                  </MotionBox>
                ))}
              </AnimatePresence>

              <MotionBox variants={LIST_VARIANT.child} ml="auto">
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
                <Button onClick={handleSubmit} loading={updateMutation.isLoading} fullWidth>
                  Add blocks
                </Button>
              </MotionBox>
            </Stack>
          </MotionBox>
        </Box>
      </Popup.Body>
    </Popup>
  );
};
