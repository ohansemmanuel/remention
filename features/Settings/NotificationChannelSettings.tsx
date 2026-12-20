import { useQueryClient } from 'react-query';
import { useDisclosure } from '@mantine/hooks';
import React, { useState, useEffect } from 'react';
import { showNotification } from '@mantine/notifications';
import { Text, Title, Stack, Button, Space } from '@mantine/core';
import { IconPlus, IconBell, IconBellOff, IconTrash } from '@tabler/icons-react';

import { Item } from '@app/ui-lib/components/Item';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { Select } from '@app/ui-lib/components/Select';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { SUPPORTED_MESSAGING_INTEGRATIONS } from '@app/domains/Social/constants';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import { useProjectKeywords } from '@app/domains/Keyword/Keyword.hooks/useProjectKeywords';
import { IntegrationAvatar } from '@app/domains/Integration/Integration.components/IntegrationAvatar';
import { ConnectedIntegration } from '@app/domains/Integration/Integration.types/ConnectedIntegration';
import { useProjectConnectedProviders } from '@app/domains/Social/Social.hooks/useProjectConnectedProviders';
import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';

import { NotificationSetting } from '@app/domains/Notification/Notification.types/NotificationSetting';
import { useNotificationSettings } from '@app/domains/Notification/Notification.hooks/useNotificationSettings';
import { getNotificationSettingsQueryKey } from '@app/domains/Notification/Notification.api/getNotificationSettings';
import { createNotificationSetting } from '@app/domains/Notification/Notification.api/createNotificationSetting';
import { updateNotificationSetting } from '@app/domains/Notification/Notification.api/updateNotificationSetting';
import { deleteNotificationSetting } from '@app/domains/Notification/Notification.api/deleteNotificationSetting';

type Props = {
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

export const NotificationChannelSettings = ({ projectId, workspaceId }: Props) => {
  const queryClient = useQueryClient();
  const [addDrawerOpened, { open: openAddDrawer, close: closeAddDrawer }] = useDisclosure(false);
  const [editDrawerOpened, { open: openEditDrawer, close: closeEditDrawer }] = useDisclosure(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Selected setting for editing
  const [selectedSetting, setSelectedSetting] = useState<NotificationSetting | null>(null);

  // Add form state
  const [addPlatform, setAddPlatform] = useState<SupportedMessagingIntegrationProvider | null>(
    null
  );
  const [addChannel, setAddChannel] = useState<string | null>(null);
  const [addKeyword, setAddKeyword] = useState<string | null>(null);
  const [addRelevance, setAddRelevance] = useState<string[]>(['high', 'medium']);

  // Edit form state
  const [editEnabled, setEditEnabled] = useState(true);
  const [editKeyword, setEditKeyword] = useState<string | null>(null);
  const [editRelevance, setEditRelevance] = useState<string[]>([]);
  const [editChannel, setEditChannel] = useState<string | null>(null);

  const { data: settings, isLoading: isLoadingSettings } = useNotificationSettings(projectId);
  const { data: connectedProvidersData, isLoading: isLoadingProviders } =
    useProjectConnectedProviders(projectId);
  const { data: keywords } = useProjectKeywords({ id: projectId } as any);

  const connectedIntegrations: ConnectedIntegration[] = connectedProvidersData?.data?.[1] ?? [];
  const messagingIntegrations = connectedIntegrations.filter((i) =>
    (SUPPORTED_MESSAGING_INTEGRATIONS as readonly string[]).includes(i.platform)
  );

  const addChannelsForPlatform = messagingIntegrations.filter((i) => i.platform === addPlatform);

  const editChannelsForPlatform = selectedSetting
    ? messagingIntegrations.filter((i) => i.platform === selectedSetting.platform)
    : [];

  const availablePlatforms = [
    ...new Set(messagingIntegrations.map((i) => i.platform)),
  ] as SupportedMessagingIntegrationProvider[];

  const invalidateSettings = () =>
    queryClient.invalidateQueries({
      queryKey: getNotificationSettingsQueryKey([projectId]),
    });

  // Sync edit form when a setting is selected
  useEffect(() => {
    if (selectedSetting) {
      setEditEnabled(selectedSetting.enabled);
      setEditKeyword(selectedSetting.keywordId);
      setEditRelevance([...selectedSetting.relevance]);
      setEditChannel(selectedSetting.platformUserId);
    }
  }, [selectedSetting]);

  const handleOpenEdit = (setting: NotificationSetting) => {
    setSelectedSetting(setting);
    openEditDrawer();
  };

  const handleCloseEdit = () => {
    closeEditDrawer();
    setSelectedSetting(null);
  };

  const handleEditSave = async () => {
    if (!selectedSetting || !editKeyword || editRelevance.length === 0) return;

    try {
      setIsSaving(true);
      await updateNotificationSetting({
        projectId,
        settingId: selectedSetting.id,
        data: {
          enabled: editEnabled,
          keywordId: editKeyword as KeywordId | 'all',
          relevance: editRelevance as ('high' | 'medium' | 'low')[],
          platformUserId: editChannel ?? undefined,
        },
      });
      await invalidateSettings();
      handleCloseEdit();
      showNotification({
        color: 'green',
        title: 'Updated',
        message: 'Notification setting updated',
      });
    } catch {
      showNotification({
        color: 'red',
        title: 'Error',
        message: 'Failed to update notification setting',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedSetting) return;

    try {
      setIsDeleting(true);
      await deleteNotificationSetting({
        projectId,
        settingId: selectedSetting.id,
      });
      await invalidateSettings();
      handleCloseEdit();
      showNotification({
        color: 'green',
        title: 'Deleted',
        message: 'Notification setting removed',
      });
    } catch {
      showNotification({
        color: 'red',
        title: 'Error',
        message: 'Failed to delete notification setting',
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const resetAddForm = () => {
    setAddPlatform(null);
    setAddChannel(null);
    setAddKeyword(null);
    setAddRelevance(['high', 'medium']);
  };

  const handleCloseAdd = () => {
    closeAddDrawer();
    resetAddForm();
  };

  const handleAddSave = async () => {
    if (!addPlatform || !addChannel || !addKeyword || addRelevance.length === 0) {
      showNotification({
        color: 'red',
        title: 'Missing fields',
        message: 'Please fill in all fields',
      });
      return;
    }

    try {
      setIsSaving(true);
      await createNotificationSetting({
        projectId,
        workspaceId,
        platform: addPlatform,
        platformUserId: addChannel,
        keywordId: addKeyword as KeywordId | 'all',
        relevance: addRelevance as ('high' | 'medium' | 'low')[],
      });
      await invalidateSettings();
      handleCloseAdd();
      showNotification({
        color: 'green',
        title: 'Saved',
        message: 'Notification setting created',
      });
    } catch {
      showNotification({
        color: 'red',
        title: 'Error',
        message: 'Failed to create notification setting',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const getKeywordLabel = (keywordId: KeywordId | 'all') => {
    if (keywordId === 'all') return 'All keywords';
    const keyword = keywords?.find((k) => k.id === keywordId);
    return keyword?.value ?? keywordId;
  };

  const getChannelName = (
    platformUserId: string,
    platform: SupportedMessagingIntegrationProvider
  ) => {
    const integration = messagingIntegrations.find(
      (i) => i.platformUserId === platformUserId && i.platform === platform
    );
    return integration?.platformUserName ?? platformUserId;
  };

  const keywordSelectData = [
    { value: 'all', label: 'All keywords' },
    ...(keywords?.map((k) => ({ value: k.id, label: k.value })) ?? []),
  ];

  const hasMessagingIntegrations = messagingIntegrations.length > 0;

  return (
    <>
      <Title order={3} size="h6" opacity={0.9}>
        Notification Channels
      </Title>

      {isLoadingSettings || isLoadingProviders ? (
        <ItemGroup>
          <Item.Loading />
          <Item.Loading />
        </ItemGroup>
      ) : !hasMessagingIntegrations ? (
        <Text size="sm" color="dimmed" mt={4}>
          No Slack or Discord integrations connected. Connect one in the Integrations tab to set up
          notifications.
        </Text>
      ) : (
        <>
          {settings && settings.length > 0 && (
            <ItemGroup>
              {settings.map((setting) => (
                <Item key={setting.id} onClick={() => handleOpenEdit(setting)} actionLabel="Edit">
                  <Item.Avatar>
                    <IntegrationAvatar integration={setting.platform} size="sm" />
                  </Item.Avatar>
                  <Item.Content>
                    <Item.Title>
                      {getChannelName(setting.platformUserId, setting.platform)}
                    </Item.Title>
                    <Item.Description>
                      Keyword: {getKeywordLabel(setting.keywordId)} | Relevance:{' '}
                      {setting.relevance.join(', ')}
                      {!setting.enabled && ' (disabled)'}
                    </Item.Description>
                  </Item.Content>
                </Item>
              ))}
            </ItemGroup>
          )}

          <ItemGroup>
            <Item onClick={openAddDrawer} actionLabel="Add">
              <Item.Avatar>
                <IconPlus size={20} />
              </Item.Avatar>
              <Item.Content>
                <Item.Title>Add notification channel</Item.Title>
                <Item.Description>
                  Get notified on Slack or Discord when new mentions are found
                </Item.Description>
              </Item.Content>
            </Item>
          </ItemGroup>
        </>
      )}

      {/* Add Drawer */}
      <Drawer opened={addDrawerOpened} onClose={handleCloseAdd} title="Add Notification Channel">
        <Stack h="100%" spacing="xl">
          <Stack spacing="xs">
            <Text size="sm" fw={500} color="dimmed">
              Platform
            </Text>
            <Select
              placeholder="Select platform"
              value={addPlatform}
              onChange={(value) => {
                setAddPlatform(value as SupportedMessagingIntegrationProvider | null);
                setAddChannel(null);
              }}
              data={availablePlatforms.map((p) => ({
                value: p,
                label: p.charAt(0).toUpperCase() + p.slice(1),
              }))}
            />
          </Stack>

          {addPlatform && (
            <Stack spacing="xs">
              <Text size="sm" fw={500} color="dimmed">
                Channel
              </Text>
              <Select
                placeholder="Select channel"
                value={addChannel}
                onChange={setAddChannel}
                data={addChannelsForPlatform.map((i) => ({
                  value: i.platformUserId,
                  label: i.platformUserName,
                }))}
              />
            </Stack>
          )}

          <Stack spacing="xs">
            <Text size="sm" fw={500} color="dimmed">
              Keyword
            </Text>
            <Select
              placeholder="Select keyword"
              value={addKeyword}
              onChange={setAddKeyword}
              data={keywordSelectData}
            />
          </Stack>

          <ItemGroup title="Relevance levels">
            {(['high', 'medium', 'low'] as const).map((level) => (
              <Item
                key={level}
                variant="switch"
                checked={addRelevance.includes(level)}
                onClick={() =>
                  setAddRelevance((prev) =>
                    prev.includes(level) ? prev.filter((r) => r !== level) : [...prev, level]
                  )
                }
              >
                <Item.Content>
                  <Item.Title>{level.charAt(0).toUpperCase() + level.slice(1)}</Item.Title>
                </Item.Content>
              </Item>
            ))}
          </ItemGroup>

          <Stack spacing="sm" mt="auto">
            <Button onClick={handleAddSave} loading={isSaving}>
              Save
            </Button>
            <Button variant="subtle" onClick={handleCloseAdd}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      </Drawer>

      {/* Edit Drawer */}
      <Drawer opened={editDrawerOpened} onClose={handleCloseEdit} title="Edit Notification Channel">
        {selectedSetting && (
          <Stack h="100%" spacing="xl">
            <ItemGroup>
              <Item>
                <Item.Avatar>
                  <IntegrationAvatar integration={selectedSetting.platform} size="sm" />
                </Item.Avatar>
                <Item.Content>
                  <Item.Title>
                    {selectedSetting.platform.charAt(0).toUpperCase() +
                      selectedSetting.platform.slice(1)}
                  </Item.Title>
                  <Item.Description>
                    {getChannelName(selectedSetting.platformUserId, selectedSetting.platform)}
                  </Item.Description>
                </Item.Content>
              </Item>
            </ItemGroup>

            <ItemGroup>
              <Item
                variant="switch"
                checked={editEnabled}
                onClick={() => setEditEnabled(!editEnabled)}
              >
                <Item.Avatar>
                  {editEnabled ? <IconBell size={24} /> : <IconBellOff size={24} />}
                </Item.Avatar>
                <Item.Content>
                  <Item.Title>Enabled</Item.Title>
                  <Item.Description>
                    {editEnabled ? 'Notifications are active' : 'Notifications are paused'}
                  </Item.Description>
                </Item.Content>
              </Item>
            </ItemGroup>

            {editChannelsForPlatform.length > 1 && (
              <Stack spacing="xs">
                <Text size="sm" fw={500} color="dimmed">
                  Channel
                </Text>
                <Select
                  value={editChannel}
                  onChange={setEditChannel}
                  data={editChannelsForPlatform.map((i) => ({
                    value: i.platformUserId,
                    label: i.platformUserName,
                  }))}
                />
              </Stack>
            )}

            <Stack spacing="xs">
              <Text size="sm" fw={500} color="dimmed">
                Keyword
              </Text>
              <Select value={editKeyword} onChange={setEditKeyword} data={keywordSelectData} />
            </Stack>

            <ItemGroup title="Relevance levels">
              {(['high', 'medium', 'low'] as const).map((level) => (
                <Item
                  key={level}
                  variant="switch"
                  checked={editRelevance.includes(level)}
                  onClick={() =>
                    setEditRelevance((prev) =>
                      prev.includes(level) ? prev.filter((r) => r !== level) : [...prev, level]
                    )
                  }
                >
                  <Item.Content>
                    <Item.Title>{level.charAt(0).toUpperCase() + level.slice(1)}</Item.Title>
                  </Item.Content>
                </Item>
              ))}
            </ItemGroup>

            <ItemGroup title="Quick actions">
              <TranslucentButton
                color="red"
                leftIcon={<IconTrash size={16} />}
                onClick={handleDelete}
                loading={isDeleting}
              >
                Delete this notification
              </TranslucentButton>
            </ItemGroup>

            <Space h="xl" />

            <Stack spacing="sm" mt="auto">
              <Button onClick={handleEditSave} loading={isSaving}>
                Save Changes
              </Button>
            </Stack>
          </Stack>
        )}
      </Drawer>
    </>
  );
};
