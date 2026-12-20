import {
  IconX,
  IconCopy,
  IconLink,
  IconCheck,
  IconChecks,
  IconShieldX,
  IconRefresh,
  IconInfoCircle,
  IconPlayerPause,
  IconShieldCheck,
  IconAlertTriangle,
  IconRotateClockwise,
} from '@tabler/icons-react';
import {
  Anchor,
  Box,
  Text,
  Group,
  Stack,
  Loader,
  Tooltip,
  CopyButton,
  HoverCard,
  ActionIcon,
  ScrollArea,
  useMantineTheme,
} from '@mantine/core';
import { Prism } from '@mantine/prism';
import { titleCase } from 'title-case';
import { FadeIn } from '@app/ui-lib/components/FadeIn';
import type { ReactNode } from 'react';

import { assertNever } from '@app/utils/assertNever';
import { TextShimmer } from '@app/ui-lib/components/TextShimmer';
import { useTestRun } from '@app/domains/Automations/Automation.contexts/TestRun';

import { WebhookData } from './WebhookNode/types';
import { GuardrailData } from './GuardrailNode/types';
import { PostReplyData } from './PostReplyNode/types';
import { HumaniserData } from './HumaniserNode/types';
import { GetNotifiedData } from './GetNotifiedNode/types';
import { SubredditTriggerData } from './SubredditTriggerNode/types';
import { GenerateOrModifyTextData } from './GenerateOrModifyTextNode/types';
import { KeywordMentionsTriggerData } from './KeywordMentionsTriggerNode/types';

type RunStateData =
  | GuardrailData
  | WebhookData
  | PostReplyData
  | HumaniserData
  | GetNotifiedData
  | SubredditTriggerData
  | GenerateOrModifyTextData
  | KeywordMentionsTriggerData;

type RunStateProps = {
  nodeId: string;
  data: RunStateData;
};

const CopyableOutput = ({
  value,
  height = 150,
  mt = 'xs',
  children,
}: {
  value: string;
  height?: number;
  mt?: number | string;
  children: ReactNode;
}) => {
  const theme = useMantineTheme();

  return (
    <Box mt={mt} sx={{ position: 'relative' }}>
      <ScrollArea h={height} type="auto" pr="md" mt="xs">
        {children}
      </ScrollArea>

      <CopyButton value={value} timeout={1500}>
        {({ copied, copy }) => (
          <Tooltip
            withArrow
            color="dark.6"
            position="left"
            label={copied ? 'Copied' : 'Copy output'}
          >
            <ActionIcon
              ml="auto"
              size="xl"
              color="gray"
              onClick={copy}
              sx={{
                zIndex: 1,
                backgroundColor: theme.colors.dark[7],
              }}
            >
              {copied ? (
                <IconCheck size={20} />
              ) : (
                <IconCopy size={20} color={theme.colors.pink[6]} />
              )}
            </ActionIcon>
          </Tooltip>
        )}
      </CopyButton>
    </Box>
  );
};

export const RunState = ({ data, nodeId }: RunStateProps) => {
  const theme = useMantineTheme();
  const { reprocessNode, reprocessNodeAndDependents } = useTestRun();

  switch (data.runState?.status) {
    case undefined:
      return <Box h={18} />;

    case 'loading':
      return (
        <FadeIn key={data.runState.status}>
          <Group position="center" spacing={4}>
            <Loader variant="dots" color="gray.6" size="sm" />
            <TextShimmer>Processing...</TextShimmer>
          </Group>
        </FadeIn>
      );

    case 'error':
      return (
        <FadeIn key={data.runState.status}>
          <Stack align="center" spacing={2}>
            <Group position="center" spacing={4}>
              <IconX size={16} color="red" />
              <Text size="sm" color="dimmed">
                Error processing node
              </Text>

              <Tooltip
                maw={300}
                multiline
                color="dark.7"
                label={data.runState.msg ?? 'Something went wrong'}
              >
                <IconInfoCircle size={16} color={theme.colors.gray[7]} />
              </Tooltip>
            </Group>

            <Tooltip label="Retry" position="top" color="dark.9">
              <ActionIcon size="md" variant="subtle" onClick={() => reprocessNode(nodeId)}>
                <IconRotateClockwise size={16} color={theme.colors.gray[6]} />
              </ActionIcon>
            </Tooltip>
          </Stack>
        </FadeIn>
      );

    case 'success': {
      const { output } = data.runState;

      return (
        <FadeIn key={data.runState.status}>
          <Group position="center" spacing={4}>
            <IconChecks size={16} color={theme.colors.gray[6]} />
            <Text size="sm" color="dimmed">
              Completed
            </Text>

            <Text size="sm" color="dimmed" mx={4}>
              ·
            </Text>

            <Tooltip label="Reprocess this block" position="top" color="dark.9">
              <ActionIcon size="md" variant="subtle" onClick={() => reprocessNode(nodeId)}>
                <IconRotateClockwise size={16} color={theme.colors.gray[6]} />
              </ActionIcon>
            </Tooltip>

            <Text size="sm" color="dimmed" mx={4}>
              ·
            </Text>

            <Tooltip
              position="top"
              color="dark.9"
              multiline
              maw={200}
              label="Reprocess this block and all connected blocks"
            >
              <ActionIcon
                size="md"
                variant="subtle"
                onClick={() => reprocessNodeAndDependents(nodeId)}
              >
                <IconRefresh size={16} color={theme.colors.gray[6]} />
              </ActionIcon>
            </Tooltip>

            <Text size="sm" color="dimmed" mx={4}>
              ·
            </Text>

            <HoverCard width={400} shadow="md" classNames={{ dropdown: 'nowheel nodrag' }}>
              <HoverCard.Target>
                <Group spacing={2}>
                  <Text size="sm" color="gray.6">
                    Output
                  </Text>
                </Group>
              </HoverCard.Target>

              <HoverCard.Dropdown
                sx={(theme) => ({
                  boxShadow: theme.shadows.xs,
                  background: theme.colors.dark[9],
                  border: `1px solid ${theme.colors.gray[9]}`,
                })}
              >
                {(() => {
                  switch (output.type) {
                    case 'trigger': {
                      const data = output.output;
                      return (
                        <Stack maw={400} spacing={2}>
                          <Text
                            color="dimmed"
                            sx={{
                              fontWeight: 500,
                            }}
                          >
                            {data.title}
                          </Text>

                          <CopyableOutput value={data.text}>
                            <Text>{data.text}</Text>
                          </CopyableOutput>

                          <Group spacing={2} mt="xs">
                            <IconLink size={20} color={theme.colors.blue[6]} />
                            <Anchor href={data.url} target="_blank" color="blue.6">
                              View on {titleCase(data.platform)}
                            </Anchor>
                          </Group>
                        </Stack>
                      );
                    }

                    case 'generate_or_modify_text': {
                      const data = output.output;

                      return (
                        <CopyableOutput value={data}>
                          <Text>{data}</Text>
                        </CopyableOutput>
                      );
                    }

                    case 'guardrail': {
                      const data = output.output;

                      if (!data) {
                        return (
                          <Group spacing={2} noWrap align="start">
                            <ActionIcon variant="subtle" size="xl">
                              <IconShieldX size={50} color="red" strokeWidth={1} />
                            </ActionIcon>

                            <Stack spacing={1}>
                              <Text color="red.5">Workflow stopped</Text>

                              {output.reason && (
                                <Text size="sm" color="dimmed">
                                  <strong>Reason:</strong> {output.reason}
                                </Text>
                              )}
                            </Stack>
                          </Group>
                        );
                      }

                      return (
                        <Group spacing={2} noWrap align="start">
                          <ActionIcon variant="subtle" size="xl">
                            <IconShieldCheck
                              size={50}
                              strokeWidth={1}
                              color={theme.colors.green[6]}
                            />
                          </ActionIcon>

                          <Stack spacing={1}>
                            <Text color="green.5">Workflow passed</Text>

                            {output.reason && (
                              <Text size="sm" color="dimmed">
                                <strong>Reason:</strong> {output.reason}
                              </Text>
                            )}
                          </Stack>
                        </Group>
                      );
                    }

                    case 'post_reply': {
                      const data = output.output;
                      return (
                        <Stack>
                          <CopyableOutput value={data}>
                            <Text>{data}</Text>
                          </CopyableOutput>

                          <Group position="left" spacing={2}>
                            <IconAlertTriangle size={16} color={theme.colors.yellow[7]} />
                            <Text align="center" color="yellow">
                              Test - not posted
                            </Text>
                          </Group>
                        </Stack>
                      );
                    }

                    case 'humaniser': {
                      const data = output.output;

                      return (
                        <Stack>
                          <CopyableOutput value={data}>
                            <Text>{data}</Text>
                          </CopyableOutput>
                        </Stack>
                      );
                    }

                    case 'get_notified': {
                      const data = output.output;
                      return (
                        <Stack>
                          <CopyableOutput value={data}>
                            <Text>{data}</Text>
                          </CopyableOutput>

                          <Group position="left" spacing={2}>
                            <IconAlertTriangle size={16} color={theme.colors.yellow[7]} />
                            <Text align="center" color="yellow">
                              Test - not posted
                            </Text>
                          </Group>
                        </Stack>
                      );
                    }

                    case 'webhook': {
                      const webhookData = output.output;
                      const webhookResponse = webhookData.meta.webhookResponse;

                      return (
                        <Stack>
                          <Text size="sm" color="dimmed" fw={500}>
                            Data sent to your webhook:
                          </Text>

                          <ScrollArea h={300} type="auto" pr="md" mt="xs">
                            <Prism color="gray.6" bg="dark.9" language="json">
                              {JSON.stringify(
                                {
                                  data: webhookData.data,
                                  meta: {
                                    ...webhookData.meta,
                                    webhookResponse: undefined,
                                  },
                                },
                                null,
                                2
                              )}
                            </Prism>
                          </ScrollArea>

                          {webhookResponse && (
                            <Group position="left" spacing={2}>
                              {webhookResponse.success ? (
                                <>
                                  <IconChecks size={16} color={theme.colors.green[6]} />
                                  <Text color="green" size="sm">
                                    Webhook sent successfully (Status: {webhookResponse.statusCode})
                                  </Text>
                                </>
                              ) : (
                                <>
                                  <IconAlertTriangle size={16} color={theme.colors.red[6]} />
                                  <Text color="red" size="sm">
                                    Webhook failed: {webhookResponse.message}
                                  </Text>
                                </>
                              )}
                            </Group>
                          )}
                        </Stack>
                      );
                    }

                    default:
                      return assertNever(output);
                  }
                })()}
              </HoverCard.Dropdown>
            </HoverCard>
          </Group>
        </FadeIn>
      );
    }

    case 'paused':
      return (
        <FadeIn key={data.runState.status}>
          <Group position="center" spacing={4}>
            <IconPlayerPause size={16} />
            <Text size="sm" color="dimmed">
              Paused
            </Text>
          </Group>
        </FadeIn>
      );

    default:
      return assertNever(data.runState);
  }
};
