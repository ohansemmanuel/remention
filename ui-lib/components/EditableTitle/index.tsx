import { useState } from 'react';
import { rem, Text, TextInput } from '@mantine/core';
import { showNotification } from '@mantine/notifications';

import { assertNever } from '@app/utils/assertNever';

import { FadeIn } from '../FadeIn';

type Props = {
  initialValue?: string;
  onSave?: (value: string) => void | Promise<void>;
};

export type EditableTitleState = { type: 'viewing' } | { type: 'editing' } | { type: 'saving' };

export const EditableTitle = ({ initialValue = 'Untitled', onSave }: Props) => {
  const [value, setValue] = useState(initialValue);
  const [state, setState] = useState<EditableTitleState>({ type: 'viewing' });

  const handleSave = async () => {
    if (!onSave) {
      setState({ type: 'viewing' });
      return;
    }

    setState({ type: 'saving' });

    try {
      await onSave(value);
      setState({ type: 'viewing' });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';

      showNotification({
        color: 'red',
        title: 'Failed to save title',
        message: errorMessage,
      });

      setState({ type: 'editing' });
    }
  };

  switch (state.type) {
    case 'viewing':
      return (
        <FadeIn key={state.type}>
          <Text
            p={2}
            px={6}
            size="lg"
            fw={600}
            sx={(theme) => ({
              cursor: 'pointer',
              borderRadius: theme.radius.md,
              ':hover': {
                backgroundColor: theme.colors.gray[9],
              },
            })}
            onClick={() => setState({ type: 'editing' })}
          >
            {value}
          </Text>
        </FadeIn>
      );

    case 'editing':
      return (
        <FadeIn key={state.type}>
          <TextInput
            autoFocus
            size="sm"
            value={value}
            onBlur={handleSave}
            onChange={(e) => setValue(e.currentTarget.value)}
            styles={(theme) => ({
              input: {
                margin: 0,
                fontWeight: 600,
                height: 'auto !important',
                minHeight: 'auto !important',
                fontSize: theme.fontSizes.lg,
                backgroundColor: 'transparent',
                padding: `${rem(2)} ${rem(6)} ${rem(2)} ${rem(10)}`,
              },
            })}
          />
        </FadeIn>
      );

    case 'saving':
      return <TextInput value={value} disabled size="lg" />;

    default:
      return assertNever(state);
  }
};
