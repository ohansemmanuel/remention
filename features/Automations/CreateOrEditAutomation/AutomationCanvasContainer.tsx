import {
  type Edge,
  type Node,
  type NodeChange,
  type EdgeChange,
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  useReactFlow,
} from '@xyflow/react';
import {
  Box,
  Group,
  Badge,
  Loader,
  Tooltip,
  ActionIcon,
  useMantineTheme,
  getDefaultZIndex,
} from '@mantine/core';
import { useRouter } from 'next/router';
import { showNotification } from '@mantine/notifications';
import { useCallback, useState, useMemo, useRef } from 'react';
import { IconAlertTriangle, IconBolt, IconInfoCircle, IconPlayerPause } from '@tabler/icons-react';

import { URL_PARAMS } from '@app/constants/routes';
import { assertNever } from '@app/utils/assertNever';
import { useApp } from '@app/ui-lib/contexts/AppContext';
import { Project } from '@app/domains/Project/Project.types/Project';
import { EditableTitle } from '@app/ui-lib/components/EditableTitle';
import { AutomationType } from '@app/domains/Automations/Automation.types/AutomationType';
import { AutomationCanvas } from '@app/domains/Automations/Automations.components/AutomationCanvas';
import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';
import { getNewAutomationNodeId } from '@app/domains/Automations/Automation.utils/getNewAutomationNodeId';
import { AutomationCanvasToolbar } from '@app/domains/Automations/Automations.components/AutomationCanvasToolbar';
import { AutomationCanvasActionMsg } from '@app/domains/Automations/Automation.types/AutomationCanvasActionMsg';
import { AutomationWorkflowControls } from '@app/domains/Automations/Automations.components/AutomationWorkflowControls';
import { AutomationWorkflowTimeline } from '@app/domains/Automations/Automations.components/AutomationWorkflowTimeline';
import { useAutoSaveAutomation } from '@app/domains/Automations/Automation.hooks/useAutoSaveAutomation';
import { Automation } from '@app/domains/Automations/Automation.types/Automation';
import { TestRunProvider } from '@app/domains/Automations/Automation.contexts/TestRun';
import { getTemplateByAlias } from '@app/domains/Automations/Automation.utils/getTemplateByAlias';
import { TemplateInfoDrawer } from '@app/domains/Automations/Automations.components/TemplateInfoDrawer';
import { TEMPLATE_INFO } from '@app/domains/Automations/Automation.constants/templateInfo';
import { TEMPLATE_ALIAS } from '@app/domains/Automations/Automation.constants/templateAlias';
import { preventRedditKarmaCoreNodeDelete } from '@app/domains/Automations/Automation.utils/templates/preventRedditKarmaCoreNodeDelete';

type CanvasMessage = AutomationCanvasActionMsg;

export const AutomationCanvasContainer = ({
  activeProject,
  automation,
}: {
  activeProject: Project;
  automation: Automation | null;
}) => {
  const router = useRouter();
  const { workspace } = useApp();
  const theme = useMantineTheme();

  const isNewAutomationRoute = router.query.id === 'new';
  const templateAlias = router.query[URL_PARAMS.automations.templateAlias]?.toString() ?? null;
  const template = useMemo(() => getTemplateByAlias(templateAlias), [templateAlias]);

  const effectiveTemplateAlias = useMemo(() => {
    if (isNewAutomationRoute && templateAlias && template.edges.length > 0) {
      return templateAlias;
    }

    if (automation?.metadata?.template) {
      return automation.metadata.template;
    }

    return null;
  }, [isNewAutomationRoute, templateAlias, automation]);

  const autoSave = useAutoSaveAutomation({
    projectId: activeProject.id,
    workspaceId: workspace.id,
    id: automation?.id ?? undefined,
    name: automation?.name ?? 'Untitled',
    description: automation?.description ?? null,
    templateAlias:
      isNewAutomationRoute && templateAlias && template.nodes.length > 0
        ? templateAlias
        : undefined,
  });

  const flowInitialized = useRef(false);

  const { screenToFlowPosition, fitView } = useReactFlow();

  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);

  const [nodes, setNodes] = useState<Node[]>(() => {
    if (isNewAutomationRoute && templateAlias && template.nodes.length > 0) {
      return template.nodes;
    }

    return automation?.flow.nodes ?? [];
  });

  const [edges, setEdges] = useState<Edge[]>(() => {
    if (isNewAutomationRoute && templateAlias && template.edges.length > 0) {
      return template.edges;
    }

    return automation?.flow.edges ?? [];
  });

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      setNodes((nds) => applyNodeChanges(changes, nds));
      autoSave.triggerChange();
    },
    [autoSave]
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      setEdges((eds) => applyEdgeChanges(changes, eds));
      autoSave.triggerChange();
    },
    [autoSave]
  );

  const onConnect = useCallback((connection) => setEdges((eds) => addEdge(connection, eds)), []);

  const onBeforeDelete = useCallback(async ({ nodes: nodesToDelete }: { nodes: Node[] }) => {
    const isTemplate =
      (isNewAutomationRoute && templateAlias && template.nodes.length) ||
      !!automation?.metadata?.template;

    if (isTemplate) {
      const t = templateAlias || automation?.metadata?.template;

      let result = true;

      if (t === TEMPLATE_ALIAS.REDDIT_KARMA_BUILDER_TEMPLATE_ALIAS) {
        result = preventRedditKarmaCoreNodeDelete(nodesToDelete);
      }

      if (!result) {
        showNotification({
          radius: 'xl',
          icon: <IconAlertTriangle size={16} />,
          title: 'Cannot delete core template nodes',
          message: 'Please modify or add new nodes instead',
        });
      }

      return result;
    }

    return true;
  }, []);

  const addNodeToCenter = useCallback(
    (nodeData: AutomationCanvasNode) => {
      if (!flowInitialized.current) {
        setNodes((prevNodes) => [...prevNodes, nodeData]);
        return;
      }

      const flowEl = document.querySelector('.react-flow') as HTMLDivElement | null;

      if (!flowEl) {
        setNodes((prev) => [...prev, nodeData]);
        return;
      }

      const { left, top, width, height } = flowEl.getBoundingClientRect();

      const centerScreen = { x: left + width / 2, y: top + height / 2 };

      const centerFlow = screenToFlowPosition(centerScreen);

      const centeredNode: AutomationCanvasNode = {
        ...nodeData,
        position: centerFlow,
      };
      setNodes((prev) => [...prev, centeredNode]);
    },
    [screenToFlowPosition]
  );

  const handleMessage = useCallback(
    (msg: CanvasMessage) => {
      switch (msg.type) {
        case 'keyword_mentions_trigger_clicked': {
          const newNode: AutomationCanvasNode = {
            type: 'trigger',
            position: { x: 100, y: 100 },
            data: {
              variant: 'keyword_mentions',
              keyword: null,
              activePlatforms: ['reddit'],
              relevance: ['high', 'medium'],
            },
            id: getNewAutomationNodeId('trigger'),
          };

          addNodeToCenter(newNode);
          break;
        }

        case 'subreddit_trigger_clicked': {
          const newSubredditNode: AutomationCanvasNode = {
            type: 'trigger',
            position: { x: 100, y: 100 },
            data: {
              variant: 'new_subreddit_post',
              subreddit: 'Advice',
            },
            id: getNewAutomationNodeId('trigger'),
          };

          addNodeToCenter(newSubredditNode);
          break;
        }

        case 'prompt_clicked': {
          const newActionNode: AutomationCanvasNode = {
            type: 'action',
            position: { x: 100, y: 100 },
            data: {
              prompt: '',
              temperature: 0.7,
              selectedTone: 'neutral',
              variant: 'generate_or_modify_text',
              systemPrompt: 'You are a helpful social media assistant',
            },
            id: getNewAutomationNodeId('action'),
          };

          addNodeToCenter(newActionNode);
          break;
        }

        case 'guardrail_clicked': {
          const newGuardrailNode: AutomationCanvasNode = {
            type: 'action',
            position: { x: 100, y: 100 },
            data: { variant: 'guardrail', prompt: '' },
            id: getNewAutomationNodeId('action'),
          };

          addNodeToCenter(newGuardrailNode);
          break;
        }

        case 'humaniser_clicked': {
          const newHumaniserNode: AutomationCanvasNode = {
            type: 'action',
            position: { x: 100, y: 100 },
            data: {
              variant: 'humaniser',
              mode: 'manual',
              manualOptions: {
                removeEmojis: true,
                lowercaseAbbreviations: true,
                removeNeedlessPunctuation: true,
              },
            },
            id: getNewAutomationNodeId('action'),
          };

          addNodeToCenter(newHumaniserNode);
          break;
        }

        case 'post_reply_clicked': {
          const newPostReplyNode: AutomationCanvasNode = {
            type: 'action',
            position: { x: 100, y: 100 },
            data: {
              platform: null,
              replyWindow: 30,
              variant: 'post_reply',
              connectedAccountId: null,
              memoryEnabled: false,
              memoryRetentionDays: 7,
            },
            id: getNewAutomationNodeId('action'),
          };

          addNodeToCenter(newPostReplyNode);
          break;
        }

        case 'get_notified_clicked': {
          const newGetNotifiedNode: AutomationCanvasNode = {
            type: 'action',
            position: { x: 100, y: 100 },
            data: {
              platform: null,
              connectedAccountId: null,
              variant: 'get_notified',
            },
            id: getNewAutomationNodeId('action'),
          };

          addNodeToCenter(newGetNotifiedNode);
          break;
        }

        case 'webhook_clicked': {
          const newWebhookNode: AutomationCanvasNode = {
            type: 'action',
            position: { x: 100, y: 100 },
            data: {
              variant: 'webhook',
              url: '',
            },
            id: getNewAutomationNodeId('action'),
          };

          addNodeToCenter(newWebhookNode);
          break;
        }

        case 'condition_clicked':
          break;

        default:
          assertNever(msg);
      }
    },
    [addNodeToCenter]
  );

  const onInit = useCallback(() => {
    flowInitialized.current = true;

    fitView({
      duration: 1000,
      maxZoom: 1,
    });

    /**
     * Display the template info drawer if the template has info
     */
    if (isNewAutomationRoute && templateAlias && TEMPLATE_INFO[templateAlias]) {
      setTemplateDrawerOpen(true);
    }
  }, [fitView, isNewAutomationRoute, templateAlias]);

  const visible = useMemo((): AutomationType[] => {
    if (nodes.length === 0) return ['trigger'] as const;

    const hasTriggerNode = nodes.some((node) => node.type === 'trigger');

    if (!hasTriggerNode) {
      return ['trigger'] as const;
    }

    return ['action'] as const;
  }, [nodes]);

  return (
    <TestRunProvider automationId={automation?.id ?? autoSave.state.id ?? null}>
      <Box
        h="100%"
        pos="relative"
        sx={{
          // Same as AppShell root background
          background: 'rgb(5, 5, 10)',
        }}
      >
        <Box sx={{ position: 'absolute', top: 10, left: 20, zIndex: 1 }}>
          <Group spacing={2} align="center">
            <EditableTitle onSave={autoSave.updateName} initialValue={automation?.name} />

            {(() => {
              switch (automation?.status) {
                case 'LIVE':
                  return (
                    <Tooltip label="Live automation" color="dark.8" position="right">
                      <ActionIcon bg="dark.8" variant="filled" size="sm">
                        <IconBolt size={16} color={theme.colors.gray[6]} />
                      </ActionIcon>
                    </Tooltip>
                  );

                case 'PAUSED':
                  return (
                    <Tooltip label="Paused automation" color="dark.8" position="right">
                      <ActionIcon bg="dark.8" variant="filled" size="sm">
                        <IconPlayerPause size={16} color={theme.colors.gray[6]} />
                      </ActionIcon>
                    </Tooltip>
                  );

                case 'DRAFT':
                default:
                  return null;
              }
            })()}

            {(() => {
              switch (autoSave.status.type) {
                case 'idle':
                  return null;

                case 'saving':
                  return <Loader size={16} />;

                case 'saved':
                  return null;

                case 'error':
                  return (
                    <Tooltip label="Error saving automation">
                      <IconAlertTriangle size={18} color="red" />
                    </Tooltip>
                  );

                default:
                  return assertNever(autoSave.status);
              }
            })()}
          </Group>

          {effectiveTemplateAlias && (
            <Group spacing={4} mt={4}>
              <Badge size="sm" variant="light" color="blue" sx={{ fontWeight: 500 }}>
                Template: {TEMPLATE_INFO[effectiveTemplateAlias].title}
              </Badge>
              <ActionIcon
                size="xs"
                color="blue"
                variant="subtle"
                onClick={() => setTemplateDrawerOpen(true)}
              >
                <IconInfoCircle size={14} />
              </ActionIcon>
            </Group>
          )}
        </Box>

        <Box sx={{ position: 'absolute', top: 10, right: 20, zIndex: 1 }}>
          <AutomationWorkflowControls
            projectId={activeProject.id}
            existingAutomation={automation}
          />
        </Box>

        <AutomationCanvas
          onInit={onInit}
          nodes={nodes}
          edges={edges}
          onConnect={onConnect}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onBeforeDelete={onBeforeDelete}
        />

        <Box
          sx={{
            top: 20,
            left: '50%',
            position: 'absolute',
            transform: 'translateX(-50%)',
            zIndex: getDefaultZIndex('modal'),
          }}
        >
          <AutomationWorkflowTimeline />
        </Box>

        <AutomationCanvasToolbar onMsg={handleMessage} visible={visible} />

        <TemplateInfoDrawer
          automation={automation}
          opened={templateDrawerOpen}
          templateAlias={effectiveTemplateAlias}
          onClose={() => setTemplateDrawerOpen(false)}
        />
      </Box>
    </TestRunProvider>
  );
};
