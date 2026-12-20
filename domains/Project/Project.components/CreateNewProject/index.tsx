import {
  Box,
  Text,
  Center,
  Stack,
  Loader,
  Avatar,
  Group,
  Space,
  Button,
  Tooltip,
  Collapse,
  ActionIcon,
  ScrollArea,
} from '@mantine/core';
import { titleCase } from 'title-case';
import { useForm } from '@mantine/form';
import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'react-query';
import { useDebouncedValue, useDisclosure } from '@mantine/hooks';
import { showNotification, notifications } from '@mantine/notifications';
import { AlertTriangle, ArrowsMaximize, AlertCircle } from 'tabler-icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { IconInfoCircle } from '@tabler/icons-react';
import { LIST_VARIANT } from '@app/constants/motion';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { assertNever } from '@app/utils/assertNever';
import { Popup } from '@app/ui-lib/components/Popup';
import { formatLimit } from '@app/utils/formatLimit';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import {
  checkSlugAvailability,
  checkSlugAvailabilityQueryKey,
} from '@app/domains/Project/Project.api/checkSlugAvailability';
import { MultiSelect } from '@app/ui-lib/components/MultiSelect';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { getUrlFriendlyString } from '@app/utils/getUrlFriendlyString';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { getDomainWithoutWWW } from '@app/ui-lib/utils/getDomainWithoutWWW';
import { useLoggedInUser } from '@app/domains/User/User.hooks/useLoggedInUser';
import { MotionUnstyledButton } from '@app/ui-lib/components/MotionUnstyledButton';
import { WorkspaceSubscriptionTier } from '@app/domains/Workspace/Workspace.types/WorkspaceSubscription';

import { createProject } from '../../Project.api/createProject';
import {
  getSuggestedMetadata,
  getSuggestedMetadataQueryKey,
} from '../../Project.api/getSuggestedMetadata';

import type { Steps, onMsg } from './types';

export const CreateNewProject = ({
  workspace,
  onMsg = () => {},
  maxKeywords,
  subscriptionTier,
}: {
  workspace: Workspace;
  onMsg?: onMsg;
  maxKeywords: number;
  subscriptionTier?: WorkspaceSubscriptionTier;
}) => {
  const user = useLoggedInUser();
  const [suggestedKeywords, setSuggestedKeywords] = useState<
    Array<{ value: string; query: string; ratingFocus: string }>
  >([]);
  const keywordsData = suggestedKeywords.map((k) => k.value);
  const [step, setStep] = useState<Steps>({ type: 'initial_entry' });

  const [descriptionPopupOpen, { open: openDescriptionPopup, close: closeDescriptionPopup }] =
    useDisclosure();

  const form = useForm({
    initialValues: {
      name: '',
      url: '',
      slug: '',
      image: '',
      title: 'Brand name',
      keywords: ['brand'],
      description: 'Brand description',
    },
    validate: {
      name: (value) => (value.length < 3 ? 'Name must be at least 3 characters long' : null),
      url: (value) => (value.length < 3 ? 'URL must be at least 3 characters long' : null),
      slug: (value) => (value.length < 3 ? 'Slug must be at least 3 characters long' : null),
      keywords: (value) => {
        if (value.length === 0) return 'At least one keyword is required';
        if (value.length > maxKeywords) {
          return isBillingEnabled()
            ? `You are on the ${
                subscriptionTier || 'free trial'
              } plan and can only add up to ${maxKeywords} keywords`
            : `A project can have up to ${maxKeywords} keywords`;
        }
        return null;
      },
      description: (value) =>
        value.length < 10 ? 'Description must be at least 10 characters long' : null,
      title: (value) => (value.length < 3 ? 'Title must be at least 3 characters long' : null),
    },
  });

  const [debouncedSlug] = useDebouncedValue(form.values.slug, 300);

  const slugAvailabilityQuery = useQuery(
    checkSlugAvailabilityQueryKey([{ slug: debouncedSlug, workspaceId: workspace.id }]),
    () => checkSlugAvailability({ slug: debouncedSlug, workspaceId: workspace.id }),
    {
      enabled: debouncedSlug.length >= 3,
      refetchOnWindowFocus: false,
      onSuccess: (data) => {
        switch (data.type) {
          case 'slug_already_exists':
            form.setFieldError('slug', 'Slug not available');
            break;

          case 'success':
            form.setFieldError('slug', null);
            break;

          default:
            assertNever(data);
        }
      },
      onError: () => {
        form.setFieldError('slug', 'Could not check slug availability. Please try again.');
      },
    }
  );

  const suggestedMetadataQuery = useQuery(
    getSuggestedMetadataQueryKey([{ url: form.values.url, name: form.values.name }]),
    () => getSuggestedMetadata({ url: form.values.url, name: form.values.name }),
    {
      retry: false,
      refetchOnWindowFocus: false,
      enabled: step.type === 'edit_project_details',
      onSuccess: (data) => {
        const normalizedKeywords = data.data.keywords.map((k) =>
          typeof k === 'string'
            ? { value: k, query: '', ratingFocus: '' }
            : { value: k.value ?? '', query: k.query ?? '', ratingFocus: k.ratingFocus ?? '' }
        );

        form.setValues({
          title: data.data.title,
          image: data.data.image ?? '',
          keywords: normalizedKeywords.slice(0, 2).map((k) => k.value),
          description: data.data.description,
        });

        setSuggestedKeywords(normalizedKeywords);

        onMsg({
          type: 'metadata_loaded',
          metadata: { ...data.data, keywords: normalizedKeywords },
        });
      },
      onError: () => {
        const FALLBACK_METADATA = {
          title: form.values.name,
          image: '',
          keywords: [],
          description: '...',
        };

        form.setValues(FALLBACK_METADATA);

        notifications.show({
          color: 'yellow',
          title: 'Could not fetch project details',
          message: 'Please update your project details manually',
          icon: <AlertCircle size={16} />,
        });

        onMsg({
          type: 'metadata_loaded',
          metadata: FALLBACK_METADATA,
        });
      },
    }
  );

  const createProjectMutation = useMutation(createProject, {
    onSuccess: (response) => {
      if (response.type === 'success') {
        onMsg({
          type: 'project_created',
          payload: { workspaceSlug: workspace.slug, projectSlug: response.data.slug },
        });
      } else {
        showNotification({
          color: 'red',
          title: 'Something went wrong',
          message: (() => {
            switch (response.type) {
              case 'validation_error':
                return response.errors.join(', ');

              case 'workspace_project_limit_reached':
                return response.message;

              case 'workspace_keyword_limit_reached':
                return response.message;

              case 'slug_already_exists':
                return response.message;

              case 'unknown_error':
                return response.message;

              default:
                return assertNever(response);
            }
          })(),
        });
      }
    },
    onError: () => {
      showNotification({
        color: 'red',
        title: 'Something went wrong',
        message: 'An unexpected error occurred',
      });
    },
  });

  const handleNameChange = (value: string) => {
    form.setFieldValue('name', value);
    form.setFieldValue('slug', getUrlFriendlyString(value));
  };

  const hasErrors = Object.keys(form.errors).length > 0;

  const keywordsCount = form.values.keywords.length;
  const isNearKeywordLimit = keywordsCount >= Math.max(0, maxKeywords - 3);

  useEffect(() => {
    if (suggestedMetadataQuery.status === 'loading') {
      onMsg({ type: 'loading_suggested_metadata' });
    }
  }, [suggestedMetadataQuery.status]);

  return (
    <>
      <form
        onSubmit={form.onSubmit((values) => {
          if (user.type === 'logged-in-user') {
            const formatUrl = (url: string) => {
              if (url.startsWith('https://') || url.startsWith('http://')) return url;
              return `https://${url}`;
            };

            createProjectMutation.mutate({
              name: values.name,
              slug: values.slug,
              title: values.title,
              createdBy: user.uid,
              workspaceId: workspace.id,
              keywords: values.keywords.map((kw) => {
                const suggested = suggestedKeywords.find((s) => s.value === kw);

                return {
                  value: kw,
                  query: suggested?.query ?? '',
                  ratingFocus: suggested?.ratingFocus ?? '',
                };
              }),
              url: formatUrl(values.url),
              description: values.description,
              image: values.image ? formatUrl(values.image) : null,
            });
          }
        })}
      >
        <MotionStack initial="hidden" animate="visible" variants={LIST_VARIANT.parent}>
          {(() => {
            switch (step.type) {
              case 'initial_entry': {
                return (
                  <>
                    <MotionBox variants={LIST_VARIANT.child}>
                      <TextInput
                        required
                        label="Name"
                        placeholder="Brand name"
                        value={form.values.name}
                        error={form.errors.name}
                        onChange={(e) => handleNameChange(e.currentTarget.value)}
                      />
                    </MotionBox>

                    <MotionBox variants={LIST_VARIANT.child}>
                      <TextInput
                        required
                        label="URL"
                        withUrlIcon
                        placeholder="www.brand.com"
                        {...form.getInputProps('url')}
                      />
                    </MotionBox>

                    <Collapse in={debouncedSlug.length >= 3}>
                      <TextInput
                        required
                        placeholder="slug"
                        label="Slug"
                        {...form.getInputProps('slug')}
                        description="Unique identifier used in your project URL"
                      />
                    </Collapse>

                    <MotionBox variants={LIST_VARIANT.child} mt="lg">
                      <Button
                        type="button"
                        onClick={() => {
                          const isValid = form.validate();
                          if (!isValid.hasErrors) {
                            setStep({ type: 'edit_project_details' });
                          }
                        }}
                        fullWidth
                        disabled={hasErrors}
                        loading={slugAvailabilityQuery.isLoading}
                      >
                        {slugAvailabilityQuery.isLoading ? 'Checking slug...' : 'Continue'}
                      </Button>
                    </MotionBox>
                  </>
                );
              }

              case 'edit_project_details': {
                switch (suggestedMetadataQuery.status) {
                  case 'idle':
                    return null;

                  case 'loading':
                    return (
                      <Center h="100%">
                        <FadeIn>
                          <Stack align="center">
                            <Space h="md" />

                            <Loader size="xl" />

                            <Text size="sm" color="dimmed">
                              Analyzing your project with AI to extract key details
                            </Text>
                          </Stack>
                          <Space h="xl" />
                        </FadeIn>
                      </Center>
                    );

                  case 'error':
                  case 'success': {
                    return (
                      <>
                        <MotionBox variants={LIST_VARIANT.child}>
                          <Item>
                            <Item.Avatar color="white">
                              <Avatar
                                src={`${GOOGLE_FAVICON_URL}${getDomainWithoutWWW(form.values.url)}`}
                                radius="50%"
                              >
                                {form.values.name.slice(0, 2)}
                              </Avatar>
                            </Item.Avatar>
                            <Item.Content>
                              <Item.Title>{titleCase(form.values.name)}</Item.Title>
                              <Item.Description>{form.values.url}</Item.Description>
                            </Item.Content>
                          </Item>
                        </MotionBox>

                        <MotionBox variants={LIST_VARIANT.child}>
                          <TextInput
                            required
                            label="Title"
                            placeholder="Project title"
                            {...form.getInputProps('title')}
                          />
                        </MotionBox>

                        <MotionBox variants={LIST_VARIANT.child}>
                          <Box pos="relative">
                            <Tooltip label="Expand for easier editing" color="dark">
                              <MotionUnstyledButton
                                pos="absolute"
                                top={0}
                                right={5}
                                onClick={() => {
                                  openDescriptionPopup();
                                }}
                                whileTap={{ scale: 0.9 }}
                              >
                                <Group spacing={4}>
                                  <Text size="sm" color="pink.5">
                                    Expand
                                  </Text>
                                  <ArrowsMaximize size={16} color="gray" />
                                </Group>
                              </MotionUnstyledButton>
                            </Tooltip>
                            <Textarea
                              required
                              minRows={4}
                              label="Description"
                              placeholder="Project description"
                              {...form.getInputProps('description')}
                            />
                          </Box>
                        </MotionBox>

                        <MotionBox
                          variants={LIST_VARIANT.child}
                          sx={{
                            position: 'relative',
                          }}
                        >
                          <MultiSelect
                            searchable
                            required
                            creatable
                            label="Keywords"
                            data={keywordsData}
                            maxSelectedValues={maxKeywords}
                            placeholder="Project keywords"
                            getCreateLabel={(query) => `+ Create "${query}"`}
                            onCreate={(query) => {
                              const item = query.trim();
                              if (!form.values.keywords.includes(item)) {
                                setSuggestedKeywords((prev) => [
                                  ...prev,
                                  { value: item, query: '', ratingFocus: '' },
                                ]);
                              }
                              return item;
                            }}
                            {...form.getInputProps('keywords')}
                          />

                          <Box pos="absolute" top={0} right={0}>
                            <Tooltip
                              withinPortal
                              multiline
                              maw={300}
                              color="dark.5"
                              label={
                                isBillingEnabled()
                                  ? `You are on the ${
                                      subscriptionTier || 'free trial'
                                    } plan which supports up to ${maxKeywords} keywords. You can change your keywords later in the project settings`
                                  : `A project can have up to ${maxKeywords} keywords. You can change your keywords later in the project settings`
                              }
                            >
                              <Group spacing={0}>
                                <Text size="sm" color="dimmed">
                                  <Text
                                    component="span"
                                    color={isNearKeywordLimit ? 'yellow.7' : 'dimmed'}
                                    fw={isNearKeywordLimit ? 600 : 400}
                                  >
                                    {keywordsCount}
                                  </Text>{' '}
                                  / {formatLimit(maxKeywords)} keywords
                                </Text>
                                <ActionIcon>
                                  <IconInfoCircle size={16} color="gray" />
                                </ActionIcon>
                              </Group>
                            </Tooltip>
                          </Box>
                        </MotionBox>

                        <MotionBox variants={LIST_VARIANT.child}>
                          <Item>
                            <Item.Avatar color="red" size="md">
                              <AlertTriangle size={18} />
                            </Item.Avatar>
                            <Item.Content>
                              <Item.Title>Tweak your project details</Item.Title>
                              <Item.Description>
                                Please review and edit to accurately represent your business. This
                                is critical for Remention to create contextual replies online.
                              </Item.Description>
                            </Item.Content>
                          </Item>
                        </MotionBox>

                        <MotionBox variants={LIST_VARIANT.child} mt="lg">
                          <Button
                            type="submit"
                            fullWidth
                            loading={createProjectMutation.isLoading}
                            disabled={createProjectMutation.isLoading}
                          >
                            {createProjectMutation.isLoading
                              ? 'Creating project...'
                              : 'Create project'}
                          </Button>
                        </MotionBox>
                      </>
                    );
                  }

                  default: {
                    return assertNever(suggestedMetadataQuery);
                  }
                }
              }

              default: {
                return assertNever(step);
              }
            }
          })()}
        </MotionStack>
      </form>

      <Popup isOpen={descriptionPopupOpen} onClose={closeDescriptionPopup}>
        <Popup.Header>Edit Description</Popup.Header>
        <Popup.Description>Update your project description below</Popup.Description>

        <Popup.Body>
          <Space h="md" />
          <ScrollArea h={550} type="always">
            <Textarea
              required
              size="md"
              autosize
              minRows={20}
              placeholder="Project description"
              {...form.getInputProps('description')}
            />
          </ScrollArea>

          <Button fullWidth onClick={closeDescriptionPopup} mt="lg">
            Save changes
          </Button>
        </Popup.Body>
      </Popup>
    </>
  );
};
