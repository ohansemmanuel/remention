import React from 'react';
import { IconChecks, IconMaximize } from '@tabler/icons-react';
import { ActionIcon, Box, Group, Tooltip, useMantineTheme } from '@mantine/core';

import { Drawer } from '@app/ui-lib/components/Drawer';
import { Textarea } from '@app/ui-lib/components/TextArea';

type MessageTextEditingProps = {
  value: string;
  onChange: (nextValue: string) => void;
  onDone: () => void;
  isExpanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

export const MessageTextEditing = ({
  value,
  onChange,
  onDone,
  isExpanded,
  onExpandedChange,
}: MessageTextEditingProps) => {
  const theme = useMantineTheme();

  return (
    <>
      <Box pos="relative">
        <Group spacing={6} position="right" mb="xs">
          <Tooltip label="Maximise" position="top" color="dark.9">
            <ActionIcon
              radius="xl"
              variant="subtle"
              onClick={() => {
                onExpandedChange?.(true);
              }}
            >
              <IconMaximize size={18} color={theme.colors.pink[5]} />
            </ActionIcon>
          </Tooltip>

          <Tooltip label="Done" position="top" color="dark.9">
            <ActionIcon radius="xl" variant="subtle" onClick={onDone}>
              <IconChecks size={18} color={theme.colors.pink[5]} />
            </ActionIcon>
          </Tooltip>
        </Group>

        <Textarea
          autosize
          autoFocus
          size="md"
          minRows={15}
          value={value}
          sx={{
            borderRadius: theme.radius.xl,
            background: 'transparent',
          }}
          onChange={(e) => onChange(e.currentTarget.value)}
          inputProps={{
            padding: 10,
            width: '100%',
            border: `1px solid ${theme.colors.gray[9]}`,
          }}
        />
      </Box>

      <Drawer
        nested
        opened={isExpanded}
        onClose={() => {
          onExpandedChange?.(false);
          onDone();
        }}
      >
        <Textarea
          autosize
          size="md"
          minRows={20}
          value={value}
          onChange={(e) => onChange(e.currentTarget.value)}
          inputProps={{
            padding: 12,
            width: '100%',
            border: `1px solid ${theme.colors.gray[9]}`,
          }}
          sx={{
            borderRadius: theme.radius.xl,
            background: 'transparent',
          }}
        />
      </Drawer>
    </>
  );
};
