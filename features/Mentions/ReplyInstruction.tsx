import { useState } from 'react';
import { useForm } from '@mantine/form';
import { useUser } from 'next-firebase-auth';
import { showNotification } from '@mantine/notifications';
import { Button, Box, Stack, rem, Badge, Group, Collapse } from '@mantine/core';

import { Popup } from '@app/ui-lib/components/Popup';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { updateReplySettings } from '@app/domains/Project/Project.api/updateReplySettings';

type ReplyInstructionProps = {
  isOpen: boolean;
  onClose: () => void;
  currentReplyInstruction: string | null;
  projectId: ProjectId;
  onUpdate: (instruction: string | null) => void;
  onAfterSave?: () => void;
};

export const ReplyInstruction = ({
  isOpen,
  onClose,
  projectId,
  onUpdate,
  onAfterSave,
  currentReplyInstruction,
}: ReplyInstructionProps) => {
  const user = useUser();
  const [isUpdating, setIsUpdating] = useState(false);

  const replyInstructionForm = useForm({
    initialValues: {
      replyInstruction: currentReplyInstruction,
    },
    validate: {
      replyInstruction: (value) => {
        if (!value) return null;
        if (value.length > 3000) return 'Reply instruction must be less than 3000 characters long';
        return null;
      },
    },
  });

  const handleClose = () => {
    onClose();
  };

  const handleSubmit = async (values: typeof replyInstructionForm.values) => {
    const token = await user?.getIdToken();
    if (!token) throw new Error('User not authenticated');

    try {
      setIsUpdating(true);
      await updateReplySettings(projectId, {
        token,
        replyInstruction: values.replyInstruction || '',
      });

      showNotification({
        title: 'That worked!',
        color: 'green',
        message: 'Reply instructions updated',
      });

      onUpdate(values.replyInstruction ?? null);
      onAfterSave?.();
      handleClose();
    } catch (error) {
      showNotification({
        title: 'Oops!',
        color: 'red',
        message: error instanceof Error ? error.message : 'Failed to update reply instructions',
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <Popup isOpen={isOpen} onClose={handleClose} size="md">
      <Popup.Header>Reply Instructions</Popup.Header>
      <Popup.Description>
        Add custom instructions for your AI replies. This will apply to{' '}
        <strong>all replies </strong>
        in the project
      </Popup.Description>

      <Popup.Body>
        <Stack spacing={rem(40)} mt="lg">
          <form onSubmit={replyInstructionForm.onSubmit(handleSubmit)}>
            <Stack spacing="md">
              <Box>
                <Textarea
                  size="md"
                  minRows={5}
                  placeholder="Custom instructions for AI replies (e.g., Always reply in French. Do this, not that)"
                  {...replyInstructionForm.getInputProps('replyInstruction')}
                  disabled={isUpdating}
                />

                <Collapse in={replyInstructionForm.isDirty()}>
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
              </Box>

              <Button type="submit" fullWidth mt="xl" loading={isUpdating}>
                Save Changes
              </Button>
            </Stack>
          </form>
        </Stack>
      </Popup.Body>
    </Popup>
  );
};
