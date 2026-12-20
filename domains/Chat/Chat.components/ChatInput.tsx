import { useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { RichTextEditor } from '@mantine/tiptap';
import { IconArrowUp } from '@tabler/icons-react';
import Placeholder from '@tiptap/extension-placeholder';
import { Box, Global, ActionIcon, useMantineTheme, Group, ScrollArea } from '@mantine/core';

import { APP_NAME } from '@app/constants/app';

type ChatInputProps = {
  value: string;
  onSubmit: (e: React.FormEvent) => void;
  onChange: (v: string) => void;

  placeholder?: string;
  disabled?: boolean;
  topContent?: React.ReactNode;
  bottomContent?: React.ReactNode;
};

const SubmitButton = ({ disabled }: { disabled: boolean }) => (
  <ActionIcon
    size="lg"
    color="pink.6"
    type="submit"
    variant="filled"
    disabled={disabled}
    sx={() => ({
      '&[data-disabled]': { opacity: 0.4 },
    })}
  >
    <IconArrowUp stroke={2} size={20} />
  </ActionIcon>
);

export const ChatInput = ({
  value,
  onChange,
  onSubmit,
  topContent,
  bottomContent,
  disabled = false,
  placeholder = `Message ${APP_NAME} ...`,
}: ChatInputProps) => {
  const editor = useEditor({
    extensions: [StarterKit, Placeholder.configure({ placeholder })],
    content: '',
    onUpdate: ({ editor }) => {
      const text = editor.getText() ?? '';

      onChange(text.trim());
    },
  });

  const theme = useMantineTheme();
  const bg = theme.colors.dark[9];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(e);
    editor?.commands.setContent('');
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      onSubmit(event);
      editor?.commands.setContent('');
    }
  };

  return (
    <Box
      p="xs"
      component="form"
      onSubmit={handleSubmit}
      sx={{
        background: bg,
        boxShadow: theme.shadows.xs,
        borderRadius: theme.radius.xl,
        border: `1px solid ${theme.colors.dark[7]}`,
      }}
    >
      {topContent && (
        <Group w="100%" noWrap mb="md" ml="xs">
          {topContent}
        </Group>
      )}

      <Global
        styles={(t) => ({
          '.tiptap.ProseMirror': {
            padding: 0,
          },
        })}
      />

      <Box
        sx={{
          gap: '10px',
          display: 'flex',
          alignItems: 'flex-end',
        }}
      >
        {/* NB: value is NOT passed to the rich text editor as it is NOT a controlled component. 
        It is controlled by the tiptap editor instance */}
        <RichTextEditor
          editor={editor}
          styles={{
            root: {
              flex: 1,
              border: 0,
              padding: 0,
              maxWidth: '100%',
              '& .ProseMirror': {
                wordBreak: 'break-word',
              },
            },
            content: {
              background: bg,
              paddingLeft: theme.spacing.sm,
              // Spacing to counteract send icon's size
              position: 'relative',
              top: '-6px',
            },
          }}
          onKeyDown={handleKeyDown}
        >
          <ScrollArea.Autosize mah={250}>
            <RichTextEditor.Content />
          </ScrollArea.Autosize>
        </RichTextEditor>

        {!bottomContent && <SubmitButton disabled={!value.trim() || disabled} />}
      </Box>

      {bottomContent && (
        <Group w="100%" noWrap py={2} mt="xl">
          {bottomContent}
          <SubmitButton disabled={!value.trim() || disabled} />
        </Group>
      )}
    </Box>
  );
};
