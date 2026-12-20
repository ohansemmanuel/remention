import Link from 'next/link';
import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { Plus } from 'tabler-icons-react';
import { useDisclosure } from '@mantine/hooks';
import { showNotification } from '@mantine/notifications';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { Box, Center, Group, Space, Stack, Text, Title, Button } from '@mantine/core';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { LIST_VARIANT } from '@app/constants/motion';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { Popup } from '@app/ui-lib/components/Popup';
import { Error as ErrorUI } from '@app/ui-lib/components/Error';
import {
  getProjectAutomations,
  getProjectAutomationsQueryKey,
} from '@app/domains/Automations/Automation.api/getProjectAutomations';
import { MotionGroup } from '@app/ui-lib/components/MotionGroup';
import { Project } from '@app/domains/Project/Project.types/Project';
import { RiveEmptyState } from '@app/ui-lib/components/Rive/RiveEmptyState';
import { Workspace } from '@app/domains/Workspace/Workspace.types/Workspace';
import { TranslucentButton } from '@app/ui-lib/components/TranslucentButton';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { deleteAutomation } from '@app/domains/Automations/Automation.api/deleteAutomation';
import { AutomationCard } from '@app/domains/Automations/Automations.components/AutomationCard';
import { usePublishAutomation } from '@app/domains/Automations/Automation.hooks/usePublishAutomation';
import { PublishAutomationPopups } from '@app/domains/Automations/Automations.components/PublishAutomationPopups';
import { usePauseAutomation } from '@app/domains/Automations/Automation.hooks/usePauseAutomation';
import { PauseAutomationPopup } from '@app/domains/Automations/Automations.components/PauseAutomationPopup';

const EmptyAutomations = ({ label }: { label: string }) => (
  <Center mt="xl">
    <Stack align="center">
      <Box h={130} w={200}>
        <RiveEmptyState animation="list_details" />
      </Box>
      <Text color="dimmed" size="sm">
        {label}
      </Text>
    </Stack>
  </Center>
);

type Props = {
  workspace: Workspace;
  project: Project;
};

export const RecentAutomationsDataLoader = ({ workspace, project }: Props) => {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [automationToDelete, setAutomationToDelete] = useState<Automation | null>(null);
  const [automationToPublish, setAutomationToPublish] = useState<Automation | null>(null);
  const [automationToPause, setAutomationToPause] = useState<Automation | null>(null);
  const [automationToDuplicate, setAutomationToDuplicate] = useState<AutomationId | null>(null);

  const [isDeleteConfirmOpen, { open: openDeleteConfirm, close: closeDeleteConfirm }] =
    useDisclosure(false);

  const {
    publishState,
    setPublishState,
    mutation: publishMutation,
  } = usePublishAutomation({
    projectId: project.id,
    automation: automationToPublish,
    onSuccess: () => {
      setAutomationToPublish(null);
    },
  });

  const {
    pauseState,
    setPauseState,
    mutation: pauseHookMutation,
  } = usePauseAutomation({
    projectId: project.id,
    automation: automationToPause,
    onSuccess: () => {
      setAutomationToPause(null);
    },
  });

  const query = useQuery(getProjectAutomationsQueryKey([{ projectId: project.id }]), () =>
    getProjectAutomations({ projectId: project.id })
  );

  const deleteMutation = useMutation(
    (automationId: AutomationId) => deleteAutomation(automationId),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(getProjectAutomationsQueryKey([{ projectId: project.id }]));
        closeDeleteConfirmationPopup();

        showNotification({
          title: 'Deleted',
          message: 'Your automation is now deleted',
          color: 'green',
        });
      },
      onError: (error) => {
        showNotification({
          title: 'Something went wrong',
          message: error instanceof Error ? error.message : 'An unknown error occurred',
          color: 'red',
        });
      },
    }
  );

  const handleConfirmDelete = () => {
    if (automationToDelete) {
      deleteMutation.mutate(automationToDelete.id);
    }
  };

  const handleRequestDelete = (automationId: AutomationId) => {
    const automation = query.data?.find((a) => a.id === automationId);
    if (automation) {
      setAutomationToDelete(automation);
      openDeleteConfirm();
    }
  };

  const handleRequestPublish = (automationId: AutomationId) => {
    const automation = query.data?.find((a) => a.id === automationId);

    if (automation) {
      setAutomationToPublish(automation);
      setPublishState({ type: 'confirm_publish' });
    }
  };

  const handleRequestPause = (automationId: AutomationId) => {
    const automation = query.data?.find((a) => a.id === automationId);
    if (automation) {
      setAutomationToPause(automation);
      setPauseState({ type: 'confirm_pause' });
    }
  };

  const handleRequestDuplicate = (automationId: AutomationId) => {
    const path = ROUTES.duplicateAutomation.replace(':automationId', automationId.toString());
    setAutomationToDuplicate(automationId);
    router.push(path).catch(() => {
      setAutomationToDuplicate(null);
    });
  };

  const closeDeleteConfirmationPopup = () => {
    closeDeleteConfirm();
    setAutomationToDelete(null);
  };

  const goToNewAutomation = () => {
    const path = ROUTES.newAutomation
      .replace(':workspace', workspace.slug)
      .replace(':project', project.slug);
    router.push(path);
  };

  const getMutationState = (
    automation: Automation
  ): 'idle' | 'deleting' | 'publishing' | 'pausing' | 'duplicating' => {
    if (automationToDuplicate === automation.id) {
      return 'duplicating';
    }

    if (automationToDelete?.id === automation.id && deleteMutation.isLoading) {
      return 'deleting';
    }

    if (automationToPublish?.id === automation.id && publishMutation.isLoading) {
      return 'publishing';
    }

    if (automationToPause?.id === automation.id && pauseHookMutation.isLoading) {
      return 'pausing';
    }

    return 'idle';
  };

  const renderContent = () => {
    switch (query.status) {
      case 'idle':
      case 'loading':
        return (
          <Group spacing="sm">
            <AutomationCard.Loading />
            <AutomationCard.Loading />
          </Group>
        );

      case 'error':
        return (
          <Center mt="xl">
            <ErrorUI.Small label="Failed to fetch automations" retry={query.refetch} />
          </Center>
        );

      case 'success':
        if (query.data.length === 0) {
          return <EmptyAutomations label="No recent automations" />;
        }

        return (
          <MotionGroup
            spacing="sm"
            initial="hidden"
            animate="visible"
            variants={LIST_VARIANT.parent}
          >
            {query.data.map((automation: Automation, index: number) => {
              const editPath = ROUTES.editAutomation
                .replace(':workspace', workspace.slug)
                .replace(':project', project.slug)
                .replace(':automationId', automation.id.toString());

              return (
                <Link href={editPath} passHref legacyBehavior key={automation.id}>
                  <a style={{ textDecoration: 'none' }}>
                    <AutomationCard
                      index={index}
                      id={automation.id}
                      variant="user_defined"
                      title={automation.name}
                      status={automation.status}
                      onPause={handleRequestPause}
                      onDelete={handleRequestDelete}
                      onPublish={handleRequestPublish}
                      onDuplicate={handleRequestDuplicate}
                      mutationState={getMutationState(automation)}
                      imageUrl={automation.metadata?.previewImages?.['1200x630']?.url}
                    />
                  </a>
                </Link>
              );
            })}
          </MotionGroup>
        );
      default:
        assertNever(query);
    }
  };

  return (
    <Stack>
      <Group align="start">
        <Stack spacing="xs">
          <Title order={2} size="lg">
            Recents
          </Title>
          <Text size="sm" color="dimmed">
            Your recent automations
          </Text>
        </Stack>

        <TranslucentButton
          ml="auto"
          size="sm"
          leftIcon={<Plus size={18} />}
          onClick={goToNewAutomation}
        >
          New automation
        </TranslucentButton>
      </Group>

      <Space h="sm" />

      <FadeIn key={query.status}>{renderContent()}</FadeIn>

      <Popup isOpen={isDeleteConfirmOpen} onClose={closeDeleteConfirmationPopup}>
        <Popup.Header>Delete Automation</Popup.Header>
        <Popup.Body>
          <Stack spacing="md">
            <Popup.Description>
              Are you sure you want to delete "{automationToDelete?.name}"? This action cannot be
              undone
            </Popup.Description>
            <Stack mt="xl">
              <Button color="red" onClick={handleConfirmDelete} loading={deleteMutation.isLoading}>
                Confirm delete
              </Button>
            </Stack>
          </Stack>
        </Popup.Body>
      </Popup>

      <PublishAutomationPopups
        publishState={publishState}
        mutation={publishMutation}
        automation={automationToPublish}
        setPublishState={setPublishState}
      />

      <PauseAutomationPopup
        pauseState={pauseState}
        mutation={pauseHookMutation}
        automation={automationToPause}
        setPauseState={setPauseState}
      />
    </Stack>
  );
};
