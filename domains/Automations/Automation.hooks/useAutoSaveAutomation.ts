import { useRouter } from 'next/router';
import { useReactFlow } from '@xyflow/react';
import { useDebouncedValue } from '@mantine/hooks';
import { assertNever } from '@app/utils/assertNever';
import { useCallback, useState, useEffect, useRef, useMemo } from 'react';

import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';

import { AutomationId } from '../Automation.types/AutomationId';
import { AutomationFlow } from '../Automation.types/AutomationFlow';
import { createAutomation } from '../Automation.api/createAutomation';
import { updateAutomation } from '../Automation.api/updateAutomation';
import { AutomationCanvasNode } from '../Automation.types/AutomationCanvasNode';

type Params = {
  id?: AutomationId;
  name: string;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
  description: string | null;
  templateAlias?: string | null;
};

type SaveStatus =
  | { type: 'idle' }
  | { type: 'saving' }
  | { type: 'saved' }
  | { type: 'error'; error: string };

type State =
  | {
      variant: 'new';
      id?: null;
      name: string;
      projectId: ProjectId;
      workspaceId: WorkspaceId;
      description: string | null;
      templateAlias?: string | null;
      saveStatus: SaveStatus;
    }
  | {
      variant: 'edit';
      name: string;
      id: AutomationId;
      projectId: ProjectId;
      workspaceId: WorkspaceId;
      description: string | null;
      saveStatus: SaveStatus;
    };

type UpdateField = 'name' | 'description' | null;

type UpdateAutomationParams = {
  name?: string;
  description?: string | null;
  flow?: AutomationFlow;
  automationId: AutomationId;
  projectId: ProjectId;
  workspaceId: WorkspaceId;
};

const getFlow = (reactFlow: ReturnType<typeof useReactFlow>): AutomationFlow => {
  const { nodes = [], edges = [], viewport } = reactFlow.toObject();
  const { x = 0, y = 0, zoom = 1 } = viewport;

  return {
    edges,
    viewport: { x, y, zoom },
    nodes: nodes as unknown as AutomationCanvasNode[],
  };
};

/**
 * Hook to auto-save automation flow changes
 *
 * This hook needs to be used alongside a ReactFlow component where you pass
 * the event handlers to monitor changes:
 *
 * ```jsx
 * const autoSave = useAutoSaveAutomation({...});
 *
 * return (
 *   <ReactFlow
 *     nodes={nodes}
 *     edges={edges}
 *     onNodesChange={() => autoSave.triggerChange()}
 *     onEdgesChange={() => autoSave.triggerChange()}
 *     onViewportChange={() => autoSave.triggerChange()}
 *     // other props
 *   />
 * );
 * ```
 */
export const useAutoSaveAutomation = (params: Params) => {
  const [state, setState] = useState<State>(
    params?.id
      ? {
          variant: 'edit',
          id: params.id,
          name: params.name,
          projectId: params.projectId,
          description: params.description,
          workspaceId: params.workspaceId,
          saveStatus: { type: 'idle' },
        }
      : {
          variant: 'new',
          name: params.name,
          projectId: params.projectId,
          description: params.description,
          workspaceId: params.workspaceId,
          templateAlias: params.templateAlias,
          saveStatus: { type: 'idle' },
        }
  );

  const router = useRouter();
  const reactFlow = useReactFlow();

  // Track when flow changes
  const [flowChangeCounter, setFlowChangeCounter] = useState(0);
  const [debouncedFlowChangeCounter] = useDebouncedValue(flowChangeCounter, 1000);

  // Track single field update
  const updateField = useRef<UpdateField>(null);

  /**
   * Manually trigger a change detection
   */
  const triggerChange = useCallback((field?: UpdateField) => {
    updateField.current = field || null;
    setFlowChangeCounter((prev) => prev + 1);
  }, []);

  /**
   * Handle auto save when debounced flow change counter updates
   */
  useEffect(() => {
    if (debouncedFlowChangeCounter > 0) {
      handleAutoSave();
    }
  }, [debouncedFlowChangeCounter]);

  /**
   * Navigate to the edit path for the given automation ID
   * Do not reload the page
   */
  const navigateToEditPath = useCallback((id: AutomationId) => {
    const currentPath = router.asPath;
    const newPath = currentPath.replace('/new', `/${id}`);

    router.replace(newPath, undefined, { shallow: false });
  }, []);

  /**
   * Handle auto save
   */
  const handleAutoSave = useCallback(async () => {
    setState((prevState) => ({
      ...prevState,
      saveStatus: { type: 'saving' },
    }));

    try {
      switch (state.variant) {
        case 'new':
          if (updateField.current === 'name' || updateField.current === 'description') {
            // When updating name or description in new state, we need to create the automation
            const flow = getFlow(reactFlow);

            const result = await createAutomation({
              flow,
              name: state.name,
              projectId: state.projectId,
              workspaceId: state.workspaceId,
              description: state.description,
              metadata: state.templateAlias ? { template: state.templateAlias } : undefined,
            });

            switch (result.type) {
              case 'success':
                setState((prevState) => ({
                  ...prevState,
                  variant: 'edit',
                  id: result.data.id,
                  saveStatus: { type: 'saved' },
                }));

                navigateToEditPath(result.data.id);
                break;

              case 'unknown_error':
              case 'validation_error':
              case 'workspace_automation_limit_reached':
                setState((prevState) => ({
                  ...prevState,
                  saveStatus: { type: 'error', error: result.message },
                }));
                break;

              default:
                assertNever(result);
            }
          } else {
            // For flow changes in new state
            const flow = getFlow(reactFlow);
            const result = await createAutomation({
              flow,
              name: state.name,
              projectId: state.projectId,
              workspaceId: state.workspaceId,
              description: state.description,
              metadata: state.templateAlias ? { template: state.templateAlias } : undefined,
            });

            switch (result.type) {
              case 'success':
                setState((prevState) => ({
                  ...prevState,
                  variant: 'edit',
                  id: result.data.id,
                  saveStatus: { type: 'saved' },
                }));

                navigateToEditPath(result.data.id);
                break;

              case 'unknown_error':
              case 'validation_error':
              case 'workspace_automation_limit_reached':
                setState((prevState) => ({
                  ...prevState,
                  saveStatus: { type: 'error', error: result.message },
                }));
                break;

              default:
                assertNever(result);
            }
          }

          break;

        case 'edit':
          const updateParams: UpdateAutomationParams = {
            automationId: state.id,
            projectId: state.projectId,
            workspaceId: state.workspaceId,
          };

          // Only include fields that are being updated
          if (updateField.current === 'name') {
            updateParams.name = state.name;
          } else if (updateField.current === 'description') {
            updateParams.description = state.description;
          } else {
            // For flow changes
            updateParams.flow = getFlow(reactFlow);
          }

          const result = await updateAutomation(updateParams);

          switch (result.type) {
            case 'success':
              setState((prevState) => ({
                ...prevState,
                saveStatus: { type: 'saved' },
              }));
              break;

            case 'unknown_error':
            case 'validation_error':
            case 'automation_not_found':
              setState((prevState) => ({
                ...prevState,
                saveStatus: { type: 'error', error: result.message },
              }));
              break;

            default:
              assertNever(result);
          }
          break;

        default:
          assertNever(state);
      }
    } catch (err) {
      setState((prevState) => ({
        ...prevState,
        saveStatus: { type: 'error', error: 'An unexpected error occurred' },
      }));
      console.error('Auto save error:', err);
    } finally {
      // Reset update field
      updateField.current = null;
    }
  }, [state, reactFlow]);

  /**
   * Update the name of the automation
   */
  const updateName = useCallback(
    (name: string) => {
      setState((prevState) => ({
        ...prevState,
        name,
      }));

      triggerChange('name');
    },
    [triggerChange]
  );

  /**
   * Update the description of the automation
   */
  const updateDescription = useCallback(
    (description: string | null) => {
      setState((prevState) => ({
        ...prevState,
        description,
      }));

      triggerChange('description');
    },
    [triggerChange]
  );

  return useMemo(
    () => ({
      state,
      updateName,
      triggerChange,
      updateDescription,
      status: state.saveStatus,
      saveNow: handleAutoSave,
    }),
    [state, updateName, triggerChange, updateDescription, handleAutoSave]
  );
};
