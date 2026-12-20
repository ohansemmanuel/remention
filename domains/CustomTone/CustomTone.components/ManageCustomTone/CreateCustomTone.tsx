import React from 'react';
import { AnimatePresence } from 'framer-motion';
import { IconPlus, IconNotebook, IconCopy, IconTrash, IconLink } from '@tabler/icons-react';
import { Box, rem, Text, Menu, Space, Stack, Group, Button, ActionIcon } from '@mantine/core';

import { Popup } from '@app/ui-lib/components/Popup';
import { LIST_VARIANT } from '@app/constants/motion';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { MotionButton } from '@app/ui-lib/components/MotionButton';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';

import { State, Msg } from './types';
import { useAddLinkFormContext, usePasteTextFormContext } from './form-context';

type CreateCustomToneProps = {
  onMsg: (msg: Msg) => void;
  state: Extract<State, { type: 'create_tone' }>;
};

export const CreateCustomTone = ({ state, onMsg }: CreateCustomToneProps) => {
  const viaLinkForm = useAddLinkFormContext();
  const viaTextForm = usePasteTextFormContext();
  const { isEnabled } = useFeatureFlags();
  const isToneFromUrlsEnabled = isEnabled('toneFromUrls');

  const addLinkInput = () => {
    viaLinkForm.insertListItem('links', { url: '' });
  };

  const removeLinkInput = (index: number) => {
    viaLinkForm.removeListItem('links', index);
  };

  const isValidUrl = (url: string): boolean => {
    if (!url) return false;

    try {
      const urlObj = new URL(url.startsWith('www.') ? `https://${url}` : url);
      const hostname = urlObj.hostname;

      // For www. urls, require at least two dots (e.g., www.google.com)
      if (hostname.startsWith('www.')) {
        const dots = hostname.split('.').length - 1;
        return dots >= 2 && hostname.length > hostname.lastIndexOf('.') + 1;
      }

      // For other urls, require at least one dot and content after it
      return hostname.includes('.') && hostname.length > hostname.lastIndexOf('.') + 1;
    } catch {
      return false;
    }
  };

  return (
    <>
      <Popup.Header
        onBack={state.action === 'idle' ? undefined : () => onMsg({ type: 'go_back_clicked' })}
      >
        Create style
      </Popup.Header>

      {(() => {
        switch (state.action) {
          case 'idle':
            return (
              <>
                <Popup.Description>
                  Share a writing example and we'll create a custom-tailored tone for you
                </Popup.Description>

                <Popup.Body>
                  <FadeIn>
                    <Stack align="center" mt="xl">
                      <Space h="xl" />

                      <Box h={120} w={300}>
                        <RiveEmptyState animation="newsletter" />
                      </Box>

                      <Space h="xl" />

                      <Menu
                        position="bottom"
                        transitionProps={{ transition: 'pop', duration: 200 }}
                      >
                        <Menu.Target>
                          <Button fullWidth leftIcon={<IconPlus size={20} />}>
                            Add Writing Example
                          </Button>
                        </Menu.Target>

                        <Menu.Dropdown
                          p="sm"
                          sx={(theme) => ({
                            border: 0,
                            minWidth: rem(150),
                            backgroundColor: theme.colors.dark[9],
                          })}
                        >
                          <Menu.Item
                            icon={<IconNotebook size={16} />}
                            closeMenuOnClick={isToneFromUrlsEnabled}
                            opacity={isToneFromUrlsEnabled ? 1 : 0.6}
                            sx={{ cursor: isToneFromUrlsEnabled ? undefined : 'not-allowed' }}
                            onClick={() => {
                              if (isToneFromUrlsEnabled) onMsg({ type: 'add_link_clicked' });
                            }}
                          >
                            <Text size="sm">Add article links</Text>

                            {!isToneFromUrlsEnabled && (
                              <Box maw={rem(240)} mt={4}>
                                <FeatureNotConfigured feature="toneFromUrls" variant="inline" />
                              </Box>
                            )}
                          </Menu.Item>

                          <Menu.Item
                            icon={<IconCopy size={16} />}
                            onClick={() => onMsg({ type: 'paste_text_clicked' })}
                          >
                            <Text size="sm">Paste text content</Text>
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </Stack>
                  </FadeIn>
                </Popup.Body>
              </>
            );

          case 'paste_text':
            return (
              <>
                <Popup.Description>
                  Paste a writing example and we'll create a custom-tailored tone for you
                </Popup.Description>

                <Popup.Body mt="sm">
                  <form
                    onSubmit={viaTextForm.onSubmit((values) =>
                      onMsg({
                        type: 'create_tone_from_text_submitted',
                        text: values.text,
                      })
                    )}
                  >
                    <MotionBox variants={LIST_VARIANT.parent} initial="hidden" animate="visible">
                      <MotionBox variants={LIST_VARIANT.child}>
                        <Textarea
                          size="md"
                          minRows={13}
                          placeholder="Paste at least a few paragraphs of sample writing"
                          {...viaTextForm.getInputProps('text')}
                        />
                      </MotionBox>

                      <Space h="lg" />
                      <Space h="lg" />

                      <MotionButton
                        fullWidth
                        type="submit"
                        loading={state.loading}
                        variants={LIST_VARIANT.child}
                        leftIcon={<IconPlus size={20} />}
                      >
                        Create Tone
                      </MotionButton>
                    </MotionBox>
                  </form>
                </Popup.Body>
              </>
            );

          case 'add_link':
            return (
              <>
                <Popup.Description>
                  Share links to articles and we'll create a custom-tailored tone for you
                </Popup.Description>

                <Popup.Body mt="sm">
                  <form
                    onSubmit={viaLinkForm.onSubmit((values) =>
                      onMsg({
                        type: 'create_tone_from_links_submitted',
                        links: values.links,
                      })
                    )}
                  >
                    <MotionBox variants={LIST_VARIANT.parent} initial="hidden" animate="visible">
                      <Stack spacing="md">
                        <AnimatePresence>
                          {viaLinkForm.values.links.map((link, index) => (
                            <MotionBox
                              variants={LIST_VARIANT.child}
                              key={index}
                              exit={{ opacity: 0, y: -10 }}
                            >
                              <Group position="apart">
                                <TextInput
                                  size="sm"
                                  placeholder="Enter article link"
                                  sx={{
                                    flex: 1,
                                  }}
                                  {...viaLinkForm.getInputProps(`links.${index}.url`)}
                                  icon={
                                    <IconLink
                                      size={20}
                                      color={
                                        isValidUrl(viaLinkForm.values.links[index].url)
                                          ? 'green'
                                          : 'gray'
                                      }
                                    />
                                  }
                                />

                                {viaLinkForm.values.links.length > 1 && (
                                  <ActionIcon
                                    variant="subtle"
                                    onClick={() => removeLinkInput(index)}
                                    sx={{ marginTop: '4px' }}
                                  >
                                    <IconTrash size={20} color="red" />
                                  </ActionIcon>
                                )}
                              </Group>
                            </MotionBox>
                          ))}
                        </AnimatePresence>

                        <MotionButton
                          compact
                          ml="auto"
                          variant="light"
                          onClick={addLinkInput}
                          variants={LIST_VARIANT.child}
                          leftIcon={<IconPlus size={20} />}
                        >
                          Add
                        </MotionButton>
                      </Stack>

                      <Space h="lg" />
                      <Space h="lg" />

                      <MotionButton
                        fullWidth
                        loading={state.loading}
                        variants={LIST_VARIANT.child}
                        leftIcon={<IconPlus size={20} />}
                        type="submit"
                      >
                        Create Tone
                      </MotionButton>
                    </MotionBox>
                  </form>
                </Popup.Body>
              </>
            );
        }
      })()}
    </>
  );
};
