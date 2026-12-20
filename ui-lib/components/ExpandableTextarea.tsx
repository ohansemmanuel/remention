import { forwardRef } from 'react';
import { useDisclosure } from '@mantine/hooks';
import { ArrowsMaximize } from 'tabler-icons-react';
import {
  Box,
  Button,
  Tooltip,
  CSSObject,
  TextareaProps,
  Textarea as MantineTextarea,
} from '@mantine/core';

import { Textarea } from './TextArea';
import { Popup } from './Popup/Popup';
import { MotionUnstyledButton } from './MotionUnstyledButton';

type ExpandableTextareaProps = TextareaProps & {
  transparent?: boolean;
  inputProps?: CSSObject;
  popupTitle: string;
  popupDescription: string;
};

export const ExpandableTextarea = forwardRef<HTMLTextAreaElement, ExpandableTextareaProps>(
  ({ popupTitle, popupDescription, transparent, inputProps, ...textareaProps }, ref) => {
    const [isOpen, { open, close }] = useDisclosure();

    return (
      <>
        <Box pos="relative">
          <Tooltip label="Expand for easier editing" color="dark">
            <MotionUnstyledButton
              pos="absolute"
              top={5}
              right={5}
              onClick={open}
              whileTap={{ scale: 0.9 }}
            >
              <ArrowsMaximize size={14} color="pink" opacity={0.7} />
            </MotionUnstyledButton>
          </Tooltip>

          <Textarea
            ref={ref}
            transparent={transparent}
            inputProps={inputProps}
            {...textareaProps}
            classNames={{ input: 'modern-scrollbar' }}
          />
        </Box>

        <Popup
          isOpen={isOpen}
          onClose={close}
          size={720}
          styles={{ content: { maxHeight: '90vh', overflow: 'hidden' } }}
        >
          <Box
            sx={() => ({
              display: 'flex',
              flexDirection: 'column',
              height: 'calc(90vh - 2rem)',
              overflow: 'hidden',
            })}
          >
            <Box sx={{ flexShrink: 0 }}>
              <Popup.Header>{popupTitle}</Popup.Header>
              <Popup.Description>{popupDescription}</Popup.Description>
            </Box>
            <Box
              my="lg"
              sx={{ flex: 1, minHeight: 0, overflow: 'hidden', paddingTop: 8, paddingBottom: 8 }}
            >
              <MantineTextarea
                size="md"
                required={textareaProps.required}
                value={textareaProps.value}
                onChange={textareaProps.onChange}
                placeholder={textareaProps.placeholder}
                classNames={{ input: 'modern-scrollbar' }}
                styles={(t) => ({
                  root: { height: '100%', display: 'flex', flexDirection: 'column' },
                  wrapper: { flex: 1, display: 'flex' },
                  input: {
                    flex: 1,
                    borderRadius: 8,
                    resize: 'none',
                    background: 'transparent',
                    border: `1px solid ${t.colors.gray[9]}`,
                  },
                })}
              />
            </Box>
            <Box sx={{ flexShrink: 0, paddingBottom: 16 }}>
              <Button fullWidth onClick={close}>
                Done
              </Button>
            </Box>
          </Box>
        </Popup>
      </>
    );
  }
);
