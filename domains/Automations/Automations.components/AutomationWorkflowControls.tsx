import {
  IconBolt,
  IconPower,
  IconPlayerStop,
  IconPlayerPlay,
  IconPlayerPause,
} from '@tabler/icons-react';
import React from 'react';
import { useRouter } from 'next/router';
import { showNotification } from '@mantine/notifications';
import { ActionIcon, Center, Divider, Group, Stack, Tooltip, useMantineTheme } from '@mantine/core';

import { ROUTES } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { useTestRun } from '@app/domains/Automations/Automation.contexts/TestRun';

import { PublishAutomationPopups } from './PublishAutomationPopups';
import { PauseAutomationPopup } from './PauseAutomationPopup';
import { usePublishAutomation } from '../Automation.hooks/usePublishAutomation';
import { usePauseAutomation } from '../Automation.hooks/usePauseAutomation';

type Props = {
  projectId: ProjectId;
  existingAutomation: Automation | null;
};

export const AutomationWorkflowControls = ({ projectId, existingAutomation }: Props) => {
  const app = useApp();
  const router = useRouter();
  const theme = useMantineTheme();

  const { state, resumeWorkflowRun, pauseWorkflowRun, stopWorkflowRun, startWorkflowRun } =
    useTestRun();

  const {
    publishState,
    setPublishState,
    mutation: publishMutation,
  } = usePublishAutomation({
    projectId,
    automation: existingAutomation,
    onSuccess: () => {
      if (app.currentProject) {
        const path = ROUTES.automations
          .replace(':workspace', app.workspace.slug)
          .replace(':project', app.currentProject.slug);

        router.push(path);
      }
    },
  });

  const {
    pauseState,
    setPauseState,
    mutation: pauseHookMutation,
  } = usePauseAutomation({
    projectId,
    automation: existingAutomation,
    onSuccess: () => {
      if (app.currentProject) {
        const path = ROUTES.automations
          .replace(':workspace', app.workspace.slug)
          .replace(':project', app.currentProject.slug);

        router.push(path);
      }
    },
  });

  return (
    <>
      <Stack align="end" spacing="sm">
        {(() => {
          switch (state.type) {
            case 'paused':
              return (
                <FadeIn key="paused">
                  <Center
                    px="md"
                    bg={theme.fn.rgba(theme.colors.pink[6], 0.05)}
                    sx={(t) => ({
                      borderRadius: t.radius.lg,
                      ':hover': {
                        backgroundColor: t.fn.rgba(theme.colors.pink[6], 0.1),
                      },
                    })}
                  >
                    <Group spacing={2}>
                      <Tooltip label="Resume workflow" color="dark.6" position="bottom">
                        <ActionIcon
                          color="dark"
                          size="lg"
                          variant="outline"
                          onClick={resumeWorkflowRun}
                          sx={{
                            border: 0,
                          }}
                        >
                          <IconPlayerPlay
                            size={20}
                            opacity={0.75}
                            color={theme.colors.pink[6]}
                            fill={theme.colors.pink[6]}
                          />
                        </ActionIcon>
                      </Tooltip>

                      <Divider
                        orientation="vertical"
                        sx={{
                          borderColor: theme.fn.rgba(theme.colors.pink[6], 0.09),
                        }}
                      />

                      <Tooltip label="Stop workflow" color="dark.6" position="bottom">
                        <ActionIcon
                          color="dark"
                          size="lg"
                          variant="outline"
                          onClick={stopWorkflowRun}
                          sx={{
                            border: 0,
                          }}
                        >
                          <IconPlayerStop
                            size={20}
                            opacity={0.75}
                            color={theme.colors.pink[6]}
                            fill={theme.colors.pink[6]}
                          />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Center>
                </FadeIn>
              );

            case 'running':
              return (
                <FadeIn key="running">
                  <Center
                    px="md"
                    bg={theme.fn.rgba(theme.colors.pink[6], 0.05)}
                    sx={(t) => ({
                      borderRadius: t.radius.lg,
                      ':hover': {
                        backgroundColor: t.fn.rgba(theme.colors.pink[6], 0.1),
                      },
                    })}
                  >
                    <Group spacing={2}>
                      <Tooltip label="Pause workflow" color="dark.6" position="bottom">
                        <ActionIcon
                          color="dark"
                          size="lg"
                          variant="outline"
                          onClick={pauseWorkflowRun}
                          sx={{
                            border: 0,
                          }}
                        >
                          <IconPlayerPause
                            size={20}
                            opacity={0.75}
                            color={theme.colors.pink[6]}
                            fill={theme.colors.pink[6]}
                          />
                        </ActionIcon>
                      </Tooltip>

                      <Divider
                        orientation="vertical"
                        sx={{
                          borderColor: theme.fn.rgba(theme.colors.pink[6], 0.09),
                        }}
                      />

                      <Tooltip label="Stop workflow" color="dark.6" position="bottom">
                        <ActionIcon
                          color="dark"
                          size="lg"
                          variant="outline"
                          onClick={stopWorkflowRun}
                          sx={{
                            border: 0,
                          }}
                        >
                          <IconPlayerStop
                            size={20}
                            opacity={0.75}
                            color={theme.colors.pink[6]}
                            fill={theme.colors.pink[6]}
                          />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Center>
                </FadeIn>
              );

            case 'idle':
              return (
                <FadeIn key="idle">
                  <Group spacing={2}>
                    {existingAutomation && existingAutomation.status !== 'LIVE' && (
                      <Center
                        px="md"
                        bg={theme.fn.rgba(theme.colors.blue[6], 0.05)}
                        sx={(t) => ({
                          borderRadius: t.radius.lg,
                          ':hover': {
                            backgroundColor: t.fn.rgba(theme.colors.blue[6], 0.1),
                          },
                        })}
                      >
                        <Tooltip label="Publish automation" color="dark.6" position="bottom">
                          <ActionIcon
                            size="lg"
                            color="dark"
                            variant="outline"
                            loading={publishMutation.isLoading}
                            onClick={() => setPublishState({ type: 'confirm_publish' })}
                            sx={{
                              border: 0,
                            }}
                          >
                            <IconBolt
                              size={20}
                              opacity={0.75}
                              color={theme.colors.blue[6]}
                              fill={theme.colors.blue[6]}
                            />
                          </ActionIcon>
                        </Tooltip>
                      </Center>
                    )}

                    {existingAutomation && existingAutomation.status === 'LIVE' && (
                      <Center
                        px="md"
                        bg={theme.fn.rgba(theme.colors.orange[6], 0.05)}
                        sx={(t) => ({
                          borderRadius: t.radius.lg,
                          ':hover': {
                            backgroundColor: t.fn.rgba(theme.colors.orange[6], 0.1),
                          },
                        })}
                      >
                        <Tooltip label="Pause live automation" color="dark.6" position="bottom">
                          <ActionIcon
                            size="lg"
                            color="dark"
                            variant="outline"
                            loading={pauseHookMutation.isLoading}
                            onClick={() => {
                              setPauseState({ type: 'confirm_pause' });
                            }}
                            sx={{
                              border: 0,
                            }}
                          >
                            <IconPower size={20} opacity={0.75} color={theme.colors.orange[6]} />
                          </ActionIcon>
                        </Tooltip>
                      </Center>
                    )}

                    <Center
                      px="md"
                      bg={theme.fn.rgba(theme.colors.pink[6], 0.05)}
                      sx={(t) => ({
                        borderRadius: t.radius.lg,
                        ':hover': {
                          backgroundColor: t.fn.rgba(theme.colors.pink[6], 0.1),
                        },
                      })}
                    >
                      <Tooltip label="Test run workflow" color="dark.6" position="bottom">
                        <ActionIcon
                          color="dark"
                          size="lg"
                          variant="outline"
                          onClick={async () => {
                            const result = await startWorkflowRun();

                            switch (result.status) {
                              case 'paused':
                              case 'aborted':
                              case 'success':
                                break;

                              case 'error':
                                showNotification({
                                  color: 'red',
                                  title: 'Could not start workflow',
                                  message: result.errors.map((e) => e.msg).join(', '),
                                });
                                break;

                              default:
                                assertNever(result);
                            }
                          }}
                          sx={{
                            border: 0,
                          }}
                        >
                          <IconPlayerPlay
                            size={20}
                            opacity={0.75}
                            color={theme.colors.pink[6]}
                            fill={theme.colors.pink[6]}
                          />
                        </ActionIcon>
                      </Tooltip>
                    </Center>
                  </Group>
                </FadeIn>
              );

            default:
              return assertNever(state);
          }
        })()}
      </Stack>

      <PublishAutomationPopups
        publishState={publishState}
        mutation={publishMutation}
        automation={existingAutomation}
        setPublishState={setPublishState}
      />

      <PauseAutomationPopup
        pauseState={pauseState}
        mutation={pauseHookMutation}
        automation={existingAutomation}
        setPauseState={setPauseState}
      />
    </>
  );
};
