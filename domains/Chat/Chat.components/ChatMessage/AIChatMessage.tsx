import { useState } from 'react';
import { TextUIPart } from 'ai';
import { AnimatePresence } from 'framer-motion';
import { useClickOutside } from '@mantine/hooks';
import { Box, Group, Image, Stack } from '@mantine/core';

import { MotionBox } from '@app/ui-lib/components/MotionBox';

import { MessageText } from './MessageText';
import { MessageTextEditing } from './MessageTextEditing';

type Props = {
  id: string;
  message: TextUIPart;
  isEditing: boolean;
  onEditingChange: (isEditing: boolean) => void;
  onUpdateMessageText?: (messageId: string, nextText: string) => void;
};

export const AIChatTextMessage = ({
  id,
  message,
  isEditing,
  onEditingChange,
  onUpdateMessageText,
}: Props) => {
  const [isEditingExpanded, setIsEditingExpanded] = useState(false);

  const clickOutsideRef = useClickOutside<HTMLDivElement>(() => {
    if (!isEditing) return;
    if (isEditingExpanded) return;
    onEditingChange(false);
  });

  return (
    <Group spacing={4} noWrap align="flex-start">
      <Box pt="sm">
        <Image src="/images/brand/icon.png" width={25} height={25} radius="50%" />
      </Box>

      <Stack w="90%" spacing="xs" align="flex-start">
        <Box ref={clickOutsideRef} w="100%">
          <AnimatePresence mode="wait" initial={false}>
            {isEditing ? (
              <MotionBox
                mb="xs"
                key="editing"
                initial={{ opacity: 0, y: -4, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.99 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
              >
                <MessageTextEditing
                  value={message.text}
                  onChange={(next) => {
                    onUpdateMessageText?.(id, next);
                  }}
                  onDone={() => onEditingChange(false)}
                  isExpanded={isEditingExpanded}
                  onExpandedChange={setIsEditingExpanded}
                />
              </MotionBox>
            ) : (
              <MotionBox
                key="view"
                initial={{ opacity: 0, y: -4, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.99 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
              >
                <MessageText role="assistant" text={message.text} />
              </MotionBox>
            )}
          </AnimatePresence>
        </Box>
      </Stack>
    </Group>
  );
};
