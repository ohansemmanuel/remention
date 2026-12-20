import {
  Box,
  Text,
  Space,
  Group,
  Stack,
  Anchor,
  Image,
  Avatar,
  Button,
  Skeleton,
  Indicator,
  ScrollArea,
  TypographyStylesProvider,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { titleCase } from 'title-case';
import { formatDistance } from 'date-fns';
import ReactMarkdown from 'react-markdown';
import { useDisclosure } from '@mantine/hooks';
import { showNotification } from '@mantine/notifications';
import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';

import { Item } from '@app/ui-lib/components/Item';
import { assertNever } from '@app/utils/assertNever';
import { Popup } from '@app/ui-lib/components/Popup';
import { LIST_VARIANT } from '@app/constants/motion';
import { GOOGLE_FAVICON_URL } from '@app/constants/ui';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { TextButton } from '@app/ui-lib/components/TextButton';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { TextShimmer } from '@app/ui-lib/components/TextShimmer';
import { normaliseUniqueURL } from '@app/utils/normaliseUniqueURL';
import { Project } from '@app/domains/Project/Project.types/Project';

import { Source } from '../../Sources.types/Source';
import { deleteSource } from '../../Sources.api/deleteSource';
import { WebsiteSourceData } from '../../Sources.types/SourceDTO';
import { isWebsiteSource } from '../../Sources.utils/isWebsiteSource';
import { WebSourceLinkStat } from '../../Sources.types/WebSourceLinkStat';
import { updateWebsiteSource } from '../../Sources.api/updateWebsiteSource';
import { getProjectSourcesQueryKey } from '../../Sources.api/getProjectSources';
import {
  getWebsiteSourceDocument,
  getWebsiteSourceDocumentQueryKey,
} from '../../Sources.api/getWebsiteSourceDocument';
import {
  getWebsiteSourceLinksStatus,
  getWebsiteSourceLinksStatusQueryKey,
} from '../../Sources.api/getWebsiteSourceLinksStatus';

import { AddLinksToWebsiteSource } from './AddLinksToWebsiteSource';
import { SourceChat } from '../SourceChat';

type Props = {
  source: Source;
  onClose: () => void;
  activeProject?: Project;
};

type StatusAvatarProps = {
  url: string;
  status?: WebSourceLinkStat['status'];
};

type LinkEditState = { type: 'viewing' } | { type: 'editing'; selectedUrls: Set<string> };

const getRootStatusColor = (status: Source['status']) => {
  switch (status) {
    case 'processing':
      return undefined;

    case 'error':
      return 'red';

    case 'ready':
      return undefined;

    default:
      return assertNever(status);
  }
};

const getStatusColor = (status: WebSourceLinkStat['status']) => {
  switch (status) {
    case 'completed':
      return 'green';

    case 'saving':
      return 'indigo';

    case 'extracting':
      return 'yellow';

    case 'formatting':
      return 'orange';

    case 'vectorizing':
      return 'purple';

    case 'error':
      return 'red';

    default:
      return assertNever(status);
  }
};

const StatusAvatar = ({ url, status }: StatusAvatarProps) => (
  <Item.Avatar>
    <Indicator
      inline
      size={16}
      offset={5}
      withBorder
      position="bottom-end"
      label={status === 'error' ? 'X' : undefined}
      color={status ? getStatusColor(status) : 'gray'}
      processing={status !== 'completed' && status !== 'error'}
    >
      <Avatar src={`${GOOGLE_FAVICON_URL}${url}`} radius="xl" />
    </Indicator>
  </Item.Avatar>
);

const LinkStatusTitle = ({ linkStatus }: { linkStatus?: WebSourceLinkStat }) => {
  if (!linkStatus) {
    return <Skeleton height={16} width={100} />;
  }

  switch (linkStatus.status) {
    case 'completed':
      return <Text>{linkStatus.title}</Text>;

    case 'error':
      return (
        <Text color="red" fw={500}>
          Failed to process link
        </Text>
      );

    default:
      return <Skeleton height={16} width={100} />;
  }
};

export const WebsiteSourceDetails = ({ source, onClose, activeProject }: Props) => {
  const queryClient = useQueryClient();

  const [selectedLink, setSelectedLink] = useState<WebsiteSourceData['links'][number] | null>(null);

  const [isDeleteConfirmOpen, { open: openDeleteConfirm, close: closeDeleteConfirm }] =
    useDisclosure(false);

  const [isAddLinksOpen, { open: openAddLinks, close: closeAddLinks }] = useDisclosure(false);

  const [isEditDetailsOpen, { open: openEditDetails, close: closeEditDetails }] =
    useDisclosure(false);

  const [isChatOpen, { open: openChat, close: closeChat }] = useDisclosure(false);

  const editDetailsForm = useForm({
    initialValues: {
      title: source.data.title,
      description: source.data.description || '',
    },
    validate: {
      title: (value) => (value.trim() ? null : 'Title cannot be empty'),
    },
  });

  const [linkEditState, setLinkEditState] = useState<LinkEditState>({ type: 'viewing' });
  const [
    isDeleteLinksConfirmOpen,
    { open: openDeleteLinksConfirm, close: closeDeleteLinksConfirm },
  ] = useDisclosure(false);

  const sourceLinksStatusQuery = useQuery(
    getWebsiteSourceLinksStatusQueryKey([source.id]),
    () => getWebsiteSourceLinksStatus(source.id),
    {
      refetchInterval: (data) => {
        if (!data) return false;

        // Poll every 5 seconds if there are any links that are not completed
        return data.data
          .filter((link) => link.status !== 'error')
          .some((link) => link.status !== 'completed')
          ? 5000
          : false;
      },
    }
  );

  const linkStatusMap = useMemo(() => {
    if (!sourceLinksStatusQuery.data?.data) return new Map<string, WebSourceLinkStat>();

    return new Map(sourceLinksStatusQuery.data.data.map((stat) => [stat.url, stat]));
  }, [sourceLinksStatusQuery.data]);

  const sourceDocumentQuery = useQuery(
    getWebsiteSourceDocumentQueryKey([{ url: selectedLink?.url ?? '', sourceId: source.id }]),
    () => getWebsiteSourceDocument({ url: selectedLink?.url ?? '', sourceId: source.id }),
    {
      enabled: !!selectedLink?.url,
    }
  );

  const deleteMutation = useMutation(
    () =>
      deleteSource({
        type: source.type,
        sourceId: source.id,
        projectId: source.projectId,
        workspaceId: source.workspaceId,
      }),
    {
      onSuccess: () => {
        closeDeleteConfirm();
        onClose();

        queryClient.invalidateQueries(getProjectSourcesQueryKey([source.projectId, 'website']));

        showNotification({
          title: 'Source deleted',
          message: 'Source has been deleted successfully',
          color: 'green',
        });
      },
      onError: () => {
        showNotification({
          title: 'Something went wrong',
          message: 'Failed to delete source. Please try again.',
          color: 'red',
        });
      },
    }
  );

  const deleteSelectedLinksMutation = useMutation(updateWebsiteSource, {
    onSuccess: (data) => {
      queryClient.invalidateQueries(getProjectSourcesQueryKey([source.projectId, 'website']));
      queryClient.invalidateQueries(getWebsiteSourceLinksStatusQueryKey([source.id]));

      const removedCount = data?.data?.removedLinksCount ?? 0;

      showNotification({
        color: 'green',
        title: 'Links removed',
        message: `Removed ${removedCount} link${removedCount === 1 ? '' : 's'} from source.`,
      });

      setLinkEditState({ type: 'viewing' });
      closeDeleteLinksConfirm();
      onClose();
    },
    onError: (error) => {
      console.error(error);

      showNotification({
        color: 'red',
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to remove links',
      });
    },
  });

  const updateDetailsMutation = useMutation(updateWebsiteSource, {
    onSuccess: () => {
      queryClient.invalidateQueries(getProjectSourcesQueryKey([source.projectId, 'website']));

      showNotification({
        color: 'green',
        title: 'Details updated',
        message: 'Source details have been updated successfully.',
      });

      closeEditDetails();
      onClose();
    },
    onError: (error) => {
      console.error(error);

      showNotification({
        color: 'red',
        title: 'Error',
        message: error instanceof Error ? error.message : 'Failed to update source details',
      });
    },
  });

  const handleDeleteSource = () => {
    deleteMutation.mutate();
  };

  const handleEditLinks = () => {
    setLinkEditState({ type: 'editing', selectedUrls: new Set() });
  };

  const handleCancelEdit = () => {
    setLinkEditState({ type: 'viewing' });
  };

  const handleToggleLinkSelection = (url: string) => {
    if (linkEditState.type !== 'editing') return;

    const newSelectedUrls = new Set(linkEditState.selectedUrls);
    if (newSelectedUrls.has(url)) {
      newSelectedUrls.delete(url);
    } else {
      newSelectedUrls.add(url);
    }

    setLinkEditState({ type: 'editing', selectedUrls: newSelectedUrls });
  };

  const handleDeleteSelectedLinks = () => {
    if (linkEditState.type !== 'editing' || linkEditState.selectedUrls.size === 0) return;

    deleteSelectedLinksMutation.mutate({
      sourceId: source.id,
      projectId: source.projectId,
      workspaceId: source.workspaceId,
      data: {
        removeLinks: Array.from(linkEditState.selectedUrls).map((url) => ({ url })),
      },
    });
  };

  const handleEditDetails = () => {
    editDetailsForm.setValues({
      title: source.data.title,
      description: source.data.description || '',
    });

    editDetailsForm.clearErrors();
    openEditDetails();
  };

  const handleUpdateDetails = () => {
    const { hasErrors } = editDetailsForm.validate();

    if (!hasErrors) {
      updateDetailsMutation.mutate({
        sourceId: source.id,
        projectId: source.projectId,
        workspaceId: source.workspaceId,
        data: {
          title: editDetailsForm.values.title,
          description: editDetailsForm.values.description,
        },
      });
    }
  };

  if (!source || !isWebsiteSource(source)) {
    return null;
  }

  return (
    <Box>
      {source.data.description && (
        <>
          <Text size="sm" fw={500} color="dimmed">
            {source.data.description}
          </Text>
          <Space h="xl" />
        </>
      )}

      <ItemGroup>
        <Item>
          <Item.Content>
            <Item.Title>Status</Item.Title>
          </Item.Content>
          <Item.Side>
            <Item.Value color={getRootStatusColor(source.status)}>
              {source.status === 'processing' ? (
                <TextShimmer>Processing ...</TextShimmer>
              ) : (
                titleCase(source.status)
              )}
            </Item.Value>
          </Item.Side>
        </Item>

        <Item>
          <Item.Content>
            <Item.Title>Created</Item.Title>
          </Item.Content>
          <Item.Side>
            <Item.Value>
              {formatDistance(new Date(source.createdAt), new Date(), { addSuffix: true })}
            </Item.Value>
          </Item.Side>
        </Item>

        <Item>
          <Item.Content>
            <Item.Title>Last updated</Item.Title>
          </Item.Content>
          <Item.Side>
            <Item.Value>
              {formatDistance(new Date(source.updatedAt), new Date(), { addSuffix: true })}
            </Item.Value>
          </Item.Side>
        </Item>
      </ItemGroup>

      <Space h="xl" />

      <ScrollArea.Autosize mah={500} type="hover">
        <MotionStack
          spacing={5}
          initial="hidden"
          animate="visible"
          variants={LIST_VARIANT.parent}
          key={`${source.data.links.length}-${linkStatusMap.size}`}
        >
          <Group align="center">
            <Text mb="xs" size="sm" fw={500} color="dimmed">
              Link{source.data.links.length > 1 ? 's' : ''} &middot; {source.data.links.length}
            </Text>

            {(() => {
              switch (linkEditState.type) {
                case 'viewing':
                  return (
                    <TextButton ml="auto" onClick={handleEditLinks}>
                      Edit
                    </TextButton>
                  );

                case 'editing':
                  return (
                    <Group ml="auto">
                      {linkEditState.selectedUrls.size > 0 && (
                        <TextButton
                          color="red"
                          onClick={openDeleteLinksConfirm}
                          disabled={deleteSelectedLinksMutation.isLoading}
                        >
                          Delete ({linkEditState.selectedUrls.size})
                        </TextButton>
                      )}
                      <TextButton
                        onClick={handleCancelEdit}
                        disabled={deleteSelectedLinksMutation.isLoading}
                      >
                        Cancel
                      </TextButton>
                    </Group>
                  );

                default:
                  return assertNever(linkEditState);
              }
            })()}
          </Group>

          {source.data.links.map((link) => {
            const linkStatus = linkStatusMap.get(link.url);

            return (() => {
              switch (linkEditState.type) {
                case 'viewing':
                  return (
                    <MotionBox variants={LIST_VARIANT.child} key={link.url} w="100%">
                      <Item
                        {...(linkStatus?.status === 'completed' && {
                          onClick: () => setSelectedLink(link),
                        })}
                      >
                        <StatusAvatar url={link.url} status={linkStatusMap.get(link.url)?.status} />

                        <Item.Content>
                          <Item.Title truncate truncateSize={280}>
                            <LinkStatusTitle linkStatus={linkStatus} />
                          </Item.Title>

                          <Item.Description>
                            <Anchor
                              href={link.url}
                              target="_blank"
                              onClick={(e) => {
                                e.stopPropagation();
                              }}
                            >
                              {normaliseUniqueURL(link.url)}
                            </Anchor>
                          </Item.Description>
                        </Item.Content>
                      </Item>
                    </MotionBox>
                  );

                case 'editing':
                  return (
                    <MotionBox variants={LIST_VARIANT.child} key={link.url} w="100%">
                      <Item
                        variant="checkbox"
                        checked={linkEditState.selectedUrls.has(link.url)}
                        onClick={() => handleToggleLinkSelection(link.url)}
                      >
                        <StatusAvatar url={link.url} status={linkStatusMap.get(link.url)?.status} />

                        <Item.Content>
                          <Item.Title truncate truncateSize={280}>
                            <LinkStatusTitle linkStatus={linkStatus} />
                          </Item.Title>

                          <Item.Description>
                            <Anchor
                              href={link.url}
                              target="_blank"
                              onClick={(e) => {
                                e.stopPropagation();
                              }}
                            >
                              {normaliseUniqueURL(link.url)}
                            </Anchor>
                          </Item.Description>
                        </Item.Content>
                      </Item>
                    </MotionBox>
                  );

                default:
                  return assertNever(linkEditState);
              }
            })();
          })}
        </MotionStack>
      </ScrollArea.Autosize>

      <Space h="xl" />

      <ItemGroup title="Quick actions">
        <Item
          onClick={() => {
            if (source.status !== 'processing') {
              openAddLinks();
            } else {
              showNotification({
                color: 'red',
                title: 'Source is processing',
                message: 'Please wait for processing to complete',
              });
            }
          }}
        >
          <Item.Content>
            <Item.Title color={source.status === 'processing' ? 'dimmed' : undefined}>
              Add new link
            </Item.Title>
          </Item.Content>
        </Item>

        <Item onClick={handleEditDetails}>
          <Item.Content>
            <Item.Title color={source.status === 'processing' ? 'dimmed' : undefined}>
              Edit details
            </Item.Title>
          </Item.Content>
        </Item>

        {activeProject && source.status === 'ready' && (
          <Item
            onClick={() => {
              openChat();
            }}
          >
            <Item.Content>
              <Item.Title>Chat with source</Item.Title>
            </Item.Content>
          </Item>
        )}

        <Item
          onClick={() => {
            if (source.status !== 'processing') {
              openDeleteConfirm();
            }
          }}
        >
          <Item.Content>
            <Item.Title color={source.status === 'processing' ? 'dimmed' : 'red'}>
              Delete source
            </Item.Title>
          </Item.Content>
        </Item>
      </ItemGroup>

      <Drawer nested opened={!!selectedLink} onClose={() => setSelectedLink(null)}>
        {(() => {
          switch (sourceDocumentQuery.status) {
            case 'idle':
            case 'loading':
              return (
                <>
                  <Skeleton w="100%" h={50} />
                  <Skeleton w="100%" h={50} />
                </>
              );

            case 'error':
              return (
                <ErrorUI
                  label="Failed to fetch source content"
                  retry={() => sourceDocumentQuery.refetch()}
                />
              );

            case 'success':
              if (!sourceDocumentQuery.data.data) {
                return (
                  <Stack>
                    <Text mb="xs" size="sm" fw={500} color="dimmed">
                      This link has not been processed yet.
                    </Text>
                    <Text>Please wait for the processing to complete.</Text>
                  </Stack>
                );
              }

              return (
                <Stack>
                  <Stack spacing={2}>
                    <Text mb="xs" size="sm" fw={500} color="dimmed">
                      Summary
                    </Text>

                    <Text>{sourceDocumentQuery.data.data.summary}</Text>
                  </Stack>

                  <Space h="xs" />

                  <Stack spacing={2}>
                    <Text mb="xs" size="sm" fw={500} color="dimmed">
                      Content
                    </Text>

                    <ScrollArea.Autosize mah={450} type="hover">
                      <TypographyStylesProvider>
                        <Box sx={{ maxWidth: '400px' }}>
                          <ReactMarkdown
                            components={{
                              img: ({ children, src }) => (
                                <Image maw="100%" mx="auto" radius="md" src={src} alt={children} />
                              ),
                            }}
                          >
                            {sourceDocumentQuery.data.data.content}
                          </ReactMarkdown>
                        </Box>
                      </TypographyStylesProvider>
                    </ScrollArea.Autosize>
                  </Stack>
                </Stack>
              );

            default:
              return assertNever(sourceDocumentQuery);
          }
        })()}
      </Drawer>

      <Popup isOpen={isDeleteConfirmOpen} onClose={closeDeleteConfirm}>
        <Popup.Header>Delete Source</Popup.Header>
        <Popup.Description>
          Delete this source? This will permanently remove all associated documents and links. This
          action cannot be undone
        </Popup.Description>

        <Popup.Body mt="xl">
          <Stack>
            <Button color="red" onClick={handleDeleteSource} loading={deleteMutation.isLoading}>
              Confirm delete
            </Button>
          </Stack>
        </Popup.Body>
      </Popup>

      <Popup isOpen={isDeleteLinksConfirmOpen} onClose={closeDeleteLinksConfirm}>
        <Popup.Header>Delete Links</Popup.Header>
        <Popup.Description>
          {linkEditState.type === 'editing' && linkEditState.selectedUrls.size > 0
            ? `Delete ${linkEditState.selectedUrls.size} selected link${
                linkEditState.selectedUrls.size === 1 ? '' : 's'
              }? This will permanently remove the link${
                linkEditState.selectedUrls.size === 1 ? '' : 's'
              } and associated data. This action cannot be undone`
            : 'No links selected for deletion'}
        </Popup.Description>

        <Popup.Body mt="xl">
          <Stack>
            <Button
              color="red"
              onClick={handleDeleteSelectedLinks}
              loading={deleteSelectedLinksMutation.isLoading}
              disabled={linkEditState.type !== 'editing' || linkEditState.selectedUrls.size === 0}
            >
              Confirm delete
            </Button>
          </Stack>
        </Popup.Body>
      </Popup>

      <Popup isOpen={isEditDetailsOpen} onClose={closeEditDetails}>
        <Popup.Header>Edit Source Details</Popup.Header>
        <Popup.Description>
          Update the title and description for this website source
        </Popup.Description>

        <Popup.Body mt="sm">
          <Stack>
            <TextInput
              label="Title"
              placeholder="Enter source title"
              required
              disabled={updateDetailsMutation.isLoading}
              {...editDetailsForm.getInputProps('title')}
            />

            <Textarea
              minRows={2}
              label="Description"
              placeholder="Enter source description (optional)"
              disabled={updateDetailsMutation.isLoading}
              {...editDetailsForm.getInputProps('description')}
            />

            <Button onClick={handleUpdateDetails} loading={updateDetailsMutation.isLoading} mt="xl">
              Update Details
            </Button>
          </Stack>
        </Popup.Body>
      </Popup>

      <AddLinksToWebsiteSource
        source={source}
        isOpen={isAddLinksOpen}
        onClose={closeAddLinks}
        onLinksAdded={() => {
          onClose();
          queryClient.invalidateQueries(getWebsiteSourceLinksStatusQueryKey([source.id]));
        }}
      />

      {activeProject && (
        <SourceChat
          source={source}
          isOpen={isChatOpen}
          onClose={closeChat}
          activeProject={activeProject}
        />
      )}
    </Box>
  );
};
