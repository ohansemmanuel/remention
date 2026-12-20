import { useForm } from '@mantine/form';
import { AnimatePresence } from 'framer-motion';
import { useMutation, useQueryClient } from 'react-query';
import { showNotification } from '@mantine/notifications';
import { IconPlus, IconTrash, IconLink, IconAlertCircle } from '@tabler/icons-react';
import { Box, Stack, Group, Button, Avatar, Center, ActionIcon, Space } from '@mantine/core';

import { LIST_VARIANT } from '@app/constants/motion';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { Popup } from '@app/ui-lib/components/Popup/Popup';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { normaliseUniqueURL } from '@app/utils/normaliseUniqueURL';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { getDomainWithoutWWW } from '@app/ui-lib/utils/getDomainWithoutWWW';

import { Source } from '../../Sources.types/Source';
import { isWebsiteSource } from '../../Sources.utils/isWebsiteSource';
import { updateWebsiteSource } from '../../Sources.api/updateWebsiteSource';
import { getProjectSourcesQueryKey } from '../../Sources.api/getProjectSources';

type AddLinksToWebsiteSourceProps = {
  source: Source;
  isOpen: boolean;
  onClose: () => void;
  onLinksAdded?: () => void;
};

export const AddLinksToWebsiteSource = ({
  source,
  isOpen,
  onClose,
  onLinksAdded,
}: AddLinksToWebsiteSourceProps) => {
  const queryClient = useQueryClient();

  if (!isWebsiteSource(source)) {
    return null;
  }

  const form = useForm({
    initialValues: {
      links: [{ url: '' }],
    },
  });

  const updateMutation = useMutation(updateWebsiteSource, {
    onSuccess: (data) => {
      queryClient.invalidateQueries(getProjectSourcesQueryKey([source.projectId, 'website']));

      showNotification({
        color: 'green',
        title: 'Success',
        message: `Added ${data.data.addedLinksCount} new link${
          data.data.addedLinksCount === 1 ? '' : 's'
        } to source.`,
      });

      onClose();
      form.reset();
      form.setFieldValue('links', [{ url: '' }]);
      onLinksAdded?.();
    },
    onError: (error) => {
      console.error(error);

      showNotification({
        color: 'red',
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to add links',
      });
    },
  });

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

  const addLinkInput = () => {
    form.insertListItem('links', { url: '' });
  };

  const removeLinkInput = (index: number) => {
    form.removeListItem('links', index);
  };

  const handleSubmit = () => {
    let hasErrors = false;

    form.values.links.forEach((link, index) => {
      if (!link.url.trim()) {
        form.setFieldError(`links.${index}.url`, 'URL cannot be empty');
        hasErrors = true;
      } else if (!isValidUrl(link.url)) {
        form.setFieldError(`links.${index}.url`, 'Invalid URL format');
        hasErrors = true;
      } else {
        form.clearFieldError(`links.${index}.url`);
      }
    });

    if (hasErrors) {
      return;
    }

    const newLinks = form.values.links
      .filter((link) => link.url.trim())
      .filter(
        (link) =>
          !source.data.links.some(
            (existingLink) => normaliseUniqueURL(existingLink.url) === normaliseUniqueURL(link.url)
          )
      );

    if (newLinks.length === 0) {
      showNotification({
        color: 'orange',
        title: 'No new links',
        icon: <IconAlertCircle size={20} />,
        message: 'All provided links already exist in this source',
      });
      return;
    }

    updateMutation.mutate({
      sourceId: source.id,
      projectId: source.projectId,
      workspaceId: source.workspaceId,
      data: {
        addLinks: newLinks,
      },
    });
  };

  const handleClose = () => {
    onClose();
    form.reset();
    form.setFieldValue('links', [{ url: '' }]);
  };

  return (
    <Popup isOpen={isOpen} onClose={handleClose}>
      <Popup.Header withoutFormatting>Add new links</Popup.Header>
      <Popup.Description>
        Add new links to "{source.data.title}". Only the new links will be processed
      </Popup.Description>

      <Popup.Body>
        <Box mt="md">
          <MotionBox variants={LIST_VARIANT.parent} initial="hidden" animate="visible">
            <Stack spacing="md">
              <AnimatePresence>
                {form.values.links.map((link, index) => (
                  <MotionBox
                    key={index}
                    variants={LIST_VARIANT.child}
                    exit={{ opacity: 0, y: -10 }}
                  >
                    <Group position="apart" align="center">
                      <TextInput
                        size="sm"
                        label={`Link ${index + 1}`}
                        placeholder={`https://www.example.com/page-${index + 1}`}
                        sx={{ flex: 1 }}
                        {...form.getInputProps(`links.${index}.url`)}
                        icon={
                          <FadeIn key={form.values.links[index].url}>
                            {isValidUrl(form.values.links[index].url) ? (
                              <Avatar
                                size={20}
                                radius="50%"
                                src={`${GOOGLE_FAVICON_URL}${getDomainWithoutWWW(
                                  form.values.links[index].url
                                )}`}
                              />
                            ) : (
                              <Center>
                                <IconLink size={20} color="gray" />
                              </Center>
                            )}
                          </FadeIn>
                        }
                      />

                      {form.values.links.length > 1 && (
                        <ActionIcon
                          variant="subtle"
                          onClick={() => removeLinkInput(index)}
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
                  onClick={addLinkInput}
                  leftIcon={<IconPlus size={16} />}
                  disabled={updateMutation.isLoading}
                >
                  Add link
                </TranslucentButton>
              </MotionBox>

              <Space h="xl" />

              <Button mt="xl" onClick={handleSubmit} loading={updateMutation.isLoading}>
                Add new link{form.values.links.length > 1 ? 's' : ''}
              </Button>
            </Stack>
          </MotionBox>
        </Box>
      </Popup.Body>
    </Popup>
  );
};
