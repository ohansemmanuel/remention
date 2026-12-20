import { ReasoningUIPart } from 'ai';
import { Accordion } from '@mantine/core';
import { formatDistanceStrict } from 'date-fns';
import React, { useEffect, useRef, useState } from 'react';

import { AIChatMarkdown } from './AIChatMarkdown';

const formatDuration = (milliseconds: number): string => {
  if (milliseconds < 1000) {
    return '0s';
  }

  const duration = formatDistanceStrict(0, milliseconds, {
    addSuffix: false,
    unit: milliseconds < 60000 ? 'second' : 'minute',
  });

  // Simplify the output: "5 seconds" -> "5s", "2 minutes" -> "2m"
  return duration
    .replace(' seconds', 's')
    .replace(' second', 's')
    .replace(' minutes', 'm')
    .replace(' minute', 'm');
};

export const AIChatReasoningMessage = ({ message }: { message: ReasoningUIPart }) => {
  const startTimeRef = useRef<number | null>(null);
  const [finalDuration, setFinalDuration] = useState<number | null>(null);

  useEffect(() => {
    // Initialize start time only once when streaming begins
    if (message.state === 'streaming' && startTimeRef.current === null) {
      startTimeRef.current = Date.now();
    }

    // Store final duration when state changes to done
    if (message.state === 'done') {
      // Only calculate and store final duration once
      if (finalDuration === null && startTimeRef.current !== null) {
        setFinalDuration(Date.now() - startTimeRef.current);
      }
    }
  }, [message.state]);

  switch (message.state) {
    case 'streaming':
      return <AIChatMarkdown>{message.text}</AIChatMarkdown>;

    case 'done':
      if (!finalDuration) {
        return null;
      }

      if (finalDuration < 1000) {
        /**
         * Hide reasoning message if it's too short
         * to be worth showing i.e., less than 1 second
         */
        return null;
      }

      return (
        <Accordion
          radius="lg"
          variant="separated"
          defaultValue="customization"
          styles={(t) => ({
            item: {
              border: 0,
              padding: 0,
              background: 'transparent',
            },
            label: {
              opacity: 0.6,
              fontSize: '0.95rem',
              position: 'relative',
              left: -4,
              flex: 'unset',
              ':hover': {
                opacity: 1,
              },
            },
            content: {
              opacity: 0.8,
            },
            control: {
              justifyContent: 'flex-end',
              padding: 0,
              paddingLeft: 4,
              ':hover': {
                background: 'transparent',
              },
              '&[data-active]': {
                paddingLeft: t.spacing.md,
              },
            },
            root: {
              border: 0,
            },
            chevron: {
              opacity: 0.6,
              marginLeft: '3px',
              transform: 'rotate(-90deg)',
              '&[data-rotate]': {
                transform: 'rotate(0deg)',
              },
              ':hover': {
                opacity: 1,
              },
            },
          })}
        >
          <Accordion.Item value="reasoning">
            <Accordion.Control>Thought for {formatDuration(finalDuration || 0)}</Accordion.Control>
            <Accordion.Panel>
              <AIChatMarkdown>{message.text}</AIChatMarkdown>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      );

    default:
      return null;
  }
};
