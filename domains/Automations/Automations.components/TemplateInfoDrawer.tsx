import { useRouter } from 'next/router';
import React, { useState } from 'react';
import { useMutation } from 'react-query';
import { useDisclosure } from '@mantine/hooks';
import { IconLinkOff } from '@tabler/icons-react';
import { showNotification } from '@mantine/notifications';
import { Stack, Text, Title, List, Image, Box, Group, Space, Button } from '@mantine/core';

import { Item } from '@app/ui-lib/components/Item';
import { assertNever } from '@app/utils/assertNever';
import { Popup } from '@app/ui-lib/components/Popup';
import { Drawer } from '@app/ui-lib/components/Drawer';
import { ItemGroup } from '@app/ui-lib/components/ItemGroup';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import {
  TEMPLATE_INFO,
  ContentItem,
  QuickActionContent,
} from '../Automation.constants/templateInfo';
import { Automation } from '../Automation.types/Automation';
import { AutomationId } from '../Automation.types/AutomationId';
import { unlinkAutomationTemplate } from '../Automation.api/unlinkAutomationTemplate';

import { BusinessOnlyTemplateBadge } from './BusinessOnlyTemplateBadge';

type TemplateInfoDrawerProps = {
  templateAlias: string | null;
  opened: boolean;
  onClose: () => void;
  automation?: Automation | null;
};

export const TemplateInfoDrawer = ({
  templateAlias,
  opened,
  onClose,
  automation,
}: TemplateInfoDrawerProps) => {
  const router = useRouter();

  const [activeQuickAction, setActiveQuickAction] = useState<
    QuickActionContent['actions'][number] | null
  >(null);

  const [quickActionOpened, quickActionHandlers] = useDisclosure(false);

  const unlinkTemplateMutation = useMutation(
    ({
      automationId,
      projectId,
      workspaceId,
    }: {
      automationId: AutomationId;
      projectId: ProjectId;
      workspaceId: WorkspaceId;
    }) =>
      unlinkAutomationTemplate({
        automationId,
        projectId,
        workspaceId,
      }),
    {
      onSuccess: () => {
        if (automation?.projectId) {
          router.reload();
        }

        showNotification({
          color: 'green',
          title: 'Template unlinked',
          message: 'Your automation is now converted to a regular automation',
        });

        quickActionHandlers.close();
        onClose();
      },
      onError: (error) => {
        let errorMsg = error instanceof Error ? error.message : 'An unknown error occurred';

        showNotification({
          title: 'Something went wrong',
          message: errorMsg,
          color: 'red',
        });
      },
    }
  );

  if (!templateAlias || !TEMPLATE_INFO[templateAlias]) {
    return null;
  }

  const templateInfo = TEMPLATE_INFO[templateAlias];

  const handleQuickAction = (action: QuickActionContent['actions'][number]) => {
    if (!automation) {
      console.error('Missing automation data for quick action');
      return;
    }

    switch (action.type) {
      case 'unlink_template':
        unlinkTemplateMutation.mutate({
          automationId: automation.id,
          projectId: automation.projectId,
          workspaceId: automation.workspaceId,
        });
        break;

      default:
        return assertNever(action.type);
    }
  };

  const renderContentItem = (item: ContentItem, index: number) => {
    switch (item.type) {
      case 'text':
        return (
          <Text key={index} size="sm">
            {item.value}
          </Text>
        );

      case 'header':
        return (
          <Title key={index} order={4} mt="lg" size="sm">
            {item.value}
          </Title>
        );

      case 'list':
        return (
          <List key={index} spacing={3} size="sm">
            {item.items.map((listItem, listItemIndex) => (
              <List.Item key={listItemIndex}>{listItem}</List.Item>
            ))}
          </List>
        );

      case 'image':
        return (
          <Box key={index}>
            <Image src={item.src} alt={item.alt} caption={item.alt} radius="md" withPlaceholder />
          </Box>
        );

      case 'quick_actions':
        return (
          <Stack py={50}>
            <ItemGroup title="Quick actions">
              {item.actions.map((action, actionIndex) => (
                <Item
                  key={actionIndex}
                  onClick={() => {
                    if (!automation) {
                      showNotification({
                        title: 'Please save your automation first',
                        message:
                          'You need to save your automation before you can perform this action.',
                        color: 'red',
                      });

                      return;
                    }

                    setActiveQuickAction(action);
                    quickActionHandlers.open();
                  }}
                  actionLabel={action.cta}
                >
                  <Text color={action.type === 'unlink_template' ? 'red' : 'gray.4'}>
                    {action.title}
                  </Text>
                </Item>
              ))}
            </ItemGroup>
          </Stack>
        );

      default:
        return assertNever(item);
    }
  };

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      title={
        <Group spacing="xs">
          {templateInfo.businessOnly && <BusinessOnlyTemplateBadge />}
          {templateInfo.title}
        </Group>
      }
    >
      <Stack spacing="md" maw="100%" pb={50}>
        {templateInfo.content.map(renderContentItem)}
      </Stack>

      <Popup
        isOpen={quickActionOpened}
        onClose={quickActionHandlers.close}
        title={activeQuickAction?.title}
      >
        <Popup.Header>{activeQuickAction?.title ?? 'Quick action'}</Popup.Header>
        <Popup.Body>
          <Text>{activeQuickAction?.description}</Text>

          <Space h="xl" />
          <Space h="xl" />

          <Button
            fullWidth
            loading={unlinkTemplateMutation.isLoading}
            onClick={() => {
              if (activeQuickAction) {
                handleQuickAction(activeQuickAction);
              }
            }}
            leftIcon={<IconLinkOff size={20} />}
          >
            {activeQuickAction?.cta}
          </Button>
        </Popup.Body>
      </Popup>
    </Drawer>
  );
};
