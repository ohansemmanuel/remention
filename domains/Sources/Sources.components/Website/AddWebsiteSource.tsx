import {
  Box,
  Space,
  Title,
  Stack,
  Group,
  Text,
  Button,
  Avatar,
  Center,
  ActionIcon,
  Container,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDisclosure } from '@mantine/hooks';
import { AnimatePresence } from 'framer-motion';
import { useMutation, useQueryClient } from 'react-query';
import { showNotification } from '@mantine/notifications';
import { IconPlus, IconTrash } from '@tabler/icons-react';

import { isValidUrl } from '@app/utils/isValidUrl';
import { LIST_VARIANT } from '@app/constants/motion';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Popup } from '@app/ui-lib/components/Popup/Popup';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { MotionBox } from '@app/ui-lib/components/MotionBox';

import { getCleanUrlWithScheme } from '@app/utils/getCleanUrlWithScheme';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { getDomainWithoutWWW } from '@app/ui-lib/utils/getDomainWithoutWWW';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { getSetupStatusQueryKey } from '@app/domains/Project/Project.api/getSetupStatus';

import { createWebsiteSource } from '../../Sources.api/createWebsiteSource';
import { getProjectSourcesQueryKey } from '../../Sources.api/getProjectSources';

type AddWebsiteSourceProps = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  onAddSource?: () => void;
};

export const AddWebsiteSource = ({
  projectId,
  workspaceId,
  onAddSource,
}: AddWebsiteSourceProps) => {
  const queryClient = useQueryClient();

  const form = useForm({
    initialValues: {
      links: [{ url: '' }],
    },
  });

  const metadataForm = useForm({
    initialValues: {
      title: '',
      description: '',
    },
    validate: {
      title: (value) => (value.trim() ? null : 'Title cannot be empty'),
    },
  });

  const [popupOpened, popupHandlers] = useDisclosure(false);

  const createSourceMutation = useMutation(createWebsiteSource, {
    onSuccess: () => {
      queryClient.invalidateQueries(getProjectSourcesQueryKey([projectId, 'website']));
      queryClient.invalidateQueries(getSetupStatusQueryKey(projectId));

      showNotification({
        color: 'green',
        title: 'Success',
        message: 'Your sources have been added successfully',
      });

      popupHandlers.close();
      metadataForm.reset();
      form.reset();
      form.setFieldValue('links', [{ url: '' }]);

      onAddSource?.();
    },
    onError: (error) => {
      console.error(error);

      showNotification({
        color: 'red',
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to add sources',
      });
    },
  });

  const addLinkInput = () => {
    form.insertListItem('links', { url: '' });
  };

  const removeLinkInput = (index: number) => {
    form.removeListItem('links', index);
  };

  const handleFetchLinks = () => {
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

    if (!hasErrors) {
      popupHandlers.open();
    }
  };

  const handleSubmitUrls = () => {
    const { hasErrors } = metadataForm.validate();

    if (!hasErrors) {
      createSourceMutation.mutate({
        projectId,
        workspaceId,
        links: form.values.links.map((link) => ({
          url: getCleanUrlWithScheme(link.url),
        })),
        title: metadataForm.values.title,
        description: metadataForm.values.description,
      });
    }
  };

  return (
    <>
      <Container size="xs">
        <FadeIn>
          <Stack>
            <Stack spacing={6}>
              <Group spacing={2} position="apart">
                <Stack spacing={2}>
                  <Title order={2} size="h5" opacity={0.9}>
                    Add Website Links
                  </Title>
                  <Text size="sm" color="dimmed">
                    Add links to crawl and extract content for your AI agents. Focus on quality
                    content
                  </Text>
                </Stack>
              </Group>
            </Stack>

            <Space h="xs" />

            <Box>
              <MotionBox variants={LIST_VARIANT.parent} initial="hidden" animate="visible">
                <Stack spacing="md">
                  <AnimatePresence>
                    {form.values.links.map((link, index) => (
                      <MotionBox
                        variants={LIST_VARIANT.child}
                        key={index}
                        exit={{ opacity: 0, y: -10 }}
                      >
                        <Group position="apart" align="center">
                          <TextInput
                            size="sm"
                            withUrlIcon
                            label={`Link ${index + 1}`}
                            placeholder={`https://www.blog.com/blog-post-${index + 1}`}
                            sx={{ flex: 1 }}
                            {...form.getInputProps(`links.${index}.url`)}
                          />

                          {form.values.links.length > 1 && (
                            <ActionIcon
                              variant="subtle"
                              onClick={() => removeLinkInput(index)}
                              sx={{ marginTop: '4px' }}
                            >
                              <IconTrash size={16} color="red" />
                            </ActionIcon>
                          )}
                        </Group>
                      </MotionBox>
                    ))}
                  </AnimatePresence>

                  <MotionBox variants={LIST_VARIANT.child} ml="auto" mt="lg">
                    <TranslucentButton
                      compact
                      color="pink"
                      variant="light"
                      onClick={addLinkInput}
                      leftIcon={<IconPlus size={16} />}
                    >
                      Add link
                    </TranslucentButton>
                  </MotionBox>

                  <Space h="md" />

                  <MotionBox variants={LIST_VARIANT.child}>
                    <Button onClick={handleFetchLinks} fullWidth>
                      Add sources
                    </Button>
                  </MotionBox>
                </Stack>
              </MotionBox>
            </Box>
          </Stack>
        </FadeIn>
      </Container>

      <Popup isOpen={popupOpened} onClose={popupHandlers.close}>
        <Popup.Header withoutFormatting>Provide details</Popup.Header>
        <Popup.Description>
          Add a title and optional description for this group of links
        </Popup.Description>

        <Popup.Body>
          <Stack spacing="md" mt="md">
            <TextInput
              label="Title"
              placeholder="Product documentation"
              required
              {...metadataForm.getInputProps('title')}
            />

            <Textarea
              minRows={2}
              label="Description (optional)"
              placeholder="Blog content on how the main the product works"
              {...metadataForm.getInputProps('description')}
            />

            <Button
              mt="xl"
              fullWidth
              onClick={handleSubmitUrls}
              loading={createSourceMutation.isLoading}
            >
              Continue
            </Button>
          </Stack>
        </Popup.Body>
      </Popup>
    </>
  );
};
