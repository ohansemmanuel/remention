import { titleCase } from 'title-case';
import { useForm } from '@mantine/form';
import { formatDistance } from 'date-fns';
import { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { useDisclosure } from '@mantine/hooks';
import { IconFileText } from '@tabler/icons-react';
import { showNotification } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  Box,
  Text,
  Space,
  Group,
  Stack,
  Button,
  Skeleton,
  Indicator,
  ScrollArea,
  TypographyStylesProvider,
} from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { Popup } from '@app/ui-lib/components/Popup';
import { LIST_VARIANT } from '@app/constants/motion';
import { assertNever } from '@app/utils/assertNever';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { Textarea } from '@app/ui-lib/components/TextArea';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { MotionBox } from '@app/ui-lib/components/MotionBox';
import { TextInput } from '@app/ui-lib/components/TextInput';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import { MotionStack } from '@app/ui-lib/components/MotionStack';
import { TextShimmer } from '@app/ui-lib/components/TextShimmer';
import { Project } from '@app/domains/Project/Project.types/Project';

import { SourceChat } from '../SourceChat';
import { Source } from '../../Sources.types/Source';
import { deleteSource } from '../../Sources.api/deleteSource';
import { AddBlocksToTextSource } from './AddBlocksToTextSource';
import { isTextSource } from '../../Sources.utils/isTextSource';
import { updateTextSource } from '../../Sources.api/updateTextSource';
import { TextSourceBlockStat } from '../../Sources.types/TextSourceBlockStat';
import { getProjectSourcesQueryKey } from '../../Sources.api/getProjectSources';
import { getTextSourceDocument } from '../../Sources.api/getTextSourceDocument';
import { getTextSourceBlocksStatus } from '../../Sources.api/getTextSourceBlocksStatus';
import { getTextSourceDocumentQueryKey } from '../../Sources.api/getTextSourceDocument';
import { getTextSourceBlocksStatusQueryKey } from '../../Sources.api/getTextSourceBlocksStatus';

type Props = {
  source: Source;
  onClose: () => void;
  activeProject?: Project;
};

type StatusAvatarProps = {
  status?: TextSourceBlockStat['status'];
};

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

const getStatusColor = (status: TextSourceBlockStat['status']) => {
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

const StatusAvatar = ({ status }: StatusAvatarProps) => {
  return (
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
        <IconFileText size={30} />
      </Indicator>
    </Item.Avatar>
  );
};

const BlockStatusTitle = ({
  blockStatus,
  fallback,
}: {
  blockStatus?: TextSourceBlockStat;
  fallback: string;
}) => {
  if (!blockStatus) {
    return <Skeleton height={16} width={100} />;
  }

  switch (blockStatus.status) {
    case 'completed':
      return <Text>{blockStatus.title || fallback}</Text>;

    case 'error':
      return (
        <Text color="red" fw={500}>
          Failed to process block
        </Text>
      );

    default:
      return <Skeleton height={16} width={100} />;
  }
};

export const TextSourceDetails = ({ source, onClose, activeProject }: Props) => {
  const queryClient = useQueryClient();

  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);

  const [isDeleteConfirmOpen, { open: openDeleteConfirm, close: closeDeleteConfirm }] =
    useDisclosure(false);

  const [isAddBlocksOpen, { open: openAddBlocks, close: closeAddBlocks }] = useDisclosure(false);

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

  const blocksStatusQuery = useQuery(
    getTextSourceBlocksStatusQueryKey([source.id]),
    () => getTextSourceBlocksStatus(source.id),
    {
      refetchInterval: (data) => {
        if (!data) return false;

        return data.data
          .filter((block) => block.status !== 'error')
          .some((block) => block.status !== 'completed')
          ? 5000
          : false;
      },
    }
  );

  const blockStatusMap = useMemo(() => {
    if (!blocksStatusQuery.data?.data) return new Map<string, TextSourceBlockStat>();

    return new Map(blocksStatusQuery.data.data.map((stat) => [stat.blockId, stat]));
  }, [blocksStatusQuery.data]);

  const sourceDocumentQuery = useQuery(
    getTextSourceDocumentQueryKey([
      {
        blockId: selectedBlockId ?? '',
        sourceId: source.id,
      },
    ]),
    () =>
      getTextSourceDocument({
        sourceId: source.id,
        blockId: selectedBlockId ?? '',
      }),
    {
      enabled: !!selectedBlockId,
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

        queryClient.invalidateQueries(getProjectSourcesQueryKey([source.projectId, 'text']));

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

  const updateDetailsMutation = useMutation(updateTextSource, {
    onSuccess: () => {
      queryClient.invalidateQueries(getProjectSourcesQueryKey([source.projectId, 'text']));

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

  if (!source || !isTextSource(source)) {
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
          animate="visible"
          initial="hidden"
          variants={LIST_VARIANT.parent}
          key={`${source.data.blocks.length}-${blockStatusMap.size}`}
        >
          <Group align="center">
            <Text mb="xs" size="sm" fw={500} color="dimmed">
              Block{source.data.blocks.length > 1 ? 's' : ''} &middot; {source.data.blocks.length}
            </Text>
          </Group>

          {source.data.blocks.map((block, index) => {
            const blockStatus = blockStatusMap.get(block.id);
            const fallbackTitle = `Text block ${index + 1}`;

            return (
              <MotionBox variants={LIST_VARIANT.child} key={block.id} w="100%">
                <Item
                  onClick={() => {
                    if (blockStatus?.status === 'completed') {
                      setSelectedBlockId(block.id);
                    }
                  }}
                >
                  <StatusAvatar status={blockStatus?.status} />

                  <Item.Content>
                    <Item.Title truncate truncateSize={280}>
                      <BlockStatusTitle blockStatus={blockStatus} fallback={fallbackTitle} />
                    </Item.Title>
                    <Item.Description>
                      <Text size="xs" color="dimmed">
                        {fallbackTitle}
                      </Text>
                    </Item.Description>
                  </Item.Content>
                </Item>
              </MotionBox>
            );
          })}
        </MotionStack>
      </ScrollArea.Autosize>

      <Space h="xl" />

      <ItemGroup title="Quick actions">
        <Item
          onClick={() => {
            if (source.status !== 'processing') {
              openAddBlocks();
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
              Add new block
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

      <Drawer nested opened={!!selectedBlockId} onClose={() => setSelectedBlockId(null)}>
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
                      This block has not been processed yet.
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
                          <ReactMarkdown>{sourceDocumentQuery.data.data.content}</ReactMarkdown>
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
          Delete this source? This will permanently remove all associated documents. This action
          cannot be undone
        </Popup.Description>

        <Popup.Body mt="xl">
          <Stack>
            <Button color="red" onClick={handleDeleteSource} loading={deleteMutation.isLoading}>
              Confirm delete
            </Button>
          </Stack>
        </Popup.Body>
      </Popup>

      <Popup isOpen={isEditDetailsOpen} onClose={closeEditDetails}>
        <Popup.Header>Edit Source Details</Popup.Header>
        <Popup.Description>Update the title and description for this text source</Popup.Description>

        <Popup.Body mt="sm">
          <Stack>
            <TextInput
              required
              label="Title"
              placeholder="Enter source title"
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

      <AddBlocksToTextSource
        source={source}
        isOpen={isAddBlocksOpen}
        onClose={closeAddBlocks}
        onBlocksAdded={() => {
          onClose();
          queryClient.invalidateQueries(getTextSourceBlocksStatusQueryKey([source.id]));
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
