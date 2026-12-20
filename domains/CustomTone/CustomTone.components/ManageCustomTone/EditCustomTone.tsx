import React from 'react';
import { useMutation, useQueryClient } from 'react-query';
import { useDisclosure } from '@mantine/hooks';
import { showNotification } from '@mantine/notifications';
import { IconCheck, IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import { Button, Collapse, Group, ScrollArea, Space, Stack } from '@mantine/core';

import { Popup } from '@app/ui-lib/components/Popup';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';

import { Msg, State } from './types';
import { useEditCustomToneFormContext } from './form-context';

import { updateCustomTone } from '../../CustomTone.api/updateCustomTone';
import { getCustomTonesQueryKey } from '../../CustomTone.api/getCustomTones';

type EditCustomToneProps = {
  onMsg: (msg: Msg) => void;
  state: Extract<State, { type: 'edit_tone' }>;
};

export const EditCustomTone = ({ state, onMsg }: EditCustomToneProps) => {
  const queryClient = useQueryClient();
  const form = useEditCustomToneFormContext();
  const [opened, { toggle }] = useDisclosure(false);

  const updateToneMutation = useMutation(updateCustomTone, {
    onSuccess: (updatedTone) => {
      queryClient.invalidateQueries(getCustomTonesQueryKey([state.initialTone.projectId]));

      showNotification({
        color: 'green',
        title: 'Tone updated',
        message: `${updatedTone.name} now saved`,
      });

      onMsg({
        type: 'tone_updated',
        tone: updatedTone,
      });
    },
    onError: (error) => {
      console.error(error);

      const errorMessage =
        error instanceof Error ? error.message : 'An unknown error occurred. Please try again.';

      showNotification({
        color: 'red',
        title: 'Something went wrong',
        message: errorMessage,
      });
    },
  });

  const handleSubmit = (values: typeof form.values) => {
    updateToneMutation.mutate({
      id: state.initialTone.id,
      projectId: state.initialTone.projectId,
      name: values.name,
      style: values.style,
      summary: values.summary,
      userExamples: values.userExamples,
    });
  };

  return (
    <>
      <Popup.Header onBack={() => onMsg({ type: 'go_back_clicked' })}>Edit style</Popup.Header>

      <Popup.Body>
        <ScrollArea h={400}>
          <form onSubmit={form.onSubmit(handleSubmit)}>
            <Stack spacing="md">
              <TextInput
                label="Name"
                placeholder="Enter tone name"
                {...form.getInputProps('name')}
              />

              <Textarea
                label="Summary"
                placeholder="Enter tone summary"
                minRows={3}
                {...form.getInputProps('summary')}
              />

              <Collapse in={opened}>
                <Stack spacing="md">
                  <Textarea
                    autosize
                    label="Style"
                    minRows={10}
                    placeholder="Enter tone style"
                    {...form.getInputProps('style')}
                  />

                  <Textarea
                    autosize
                    label="Examples"
                    placeholder="Enter examples (one per line)"
                    minRows={4}
                    value={form.values.userExamples.join('\n')}
                    onChange={(event) => {
                      const examples = event.currentTarget.value
                        .split('\n')
                        .filter((example) => example.trim() !== '');
                      form.setFieldValue('userExamples', examples);
                    }}
                    error={form.errors.userExamples}
                  />
                </Stack>
              </Collapse>

              <Group>
                <TranslucentButton
                  compact
                  ml="auto"
                  onClick={toggle}
                  leftIcon={opened ? <IconChevronUp size={18} /> : <IconChevronDown size={18} />}
                >
                  {opened ? 'Fewer properties' : 'More properties'}
                </TranslucentButton>
              </Group>
            </Stack>
          </form>
        </ScrollArea>

        <Space h="md" />
        <Space h="md" />

        <Button
          fullWidth
          type="submit"
          leftIcon={<IconCheck size={20} />}
          loading={updateToneMutation.isLoading}
          onClick={() => form.onSubmit(handleSubmit)()}
        >
          Update style
        </Button>
      </Popup.Body>
    </>
  );
};
