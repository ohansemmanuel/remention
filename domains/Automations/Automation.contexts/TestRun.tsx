import pAll from 'p-all';
import { PropsWithChildren, useContext } from 'react';
import { Edge, useReactFlow } from '@xyflow/react';
import { createContext, useCallback, useEffect, useRef, useState } from 'react';

import { assertNever } from '@app/utils/assertNever';
import { AutomationId } from '@app/domains/Automations/Automation.types/AutomationId';
import { clientNodeProcessor } from '@app/domains/Automations/Automation.api/clientNodeProcessor';

import { Timeline, TimelineEntry } from '../Automation.types/Timeline';
import { EdgeRunState } from '../Automation.types/AutomationCanvasEdge';
import { validateWorkflow } from '../Automation.utils/validateWorkflow';
import { getOutgoingEdges } from '../Automation.utils/getOutgoingEdges';
import { ProcessedNodeOutputs } from '../Automation.types/ProcessedNodeOutputs';
import { WorkflowProcessingPlan } from '../Automation.utils/getWorkflowProcessingPlan';
import { getWorkflowProcessingPlan } from '../Automation.utils/getWorkflowProcessingPlan';
import { AutomationCanvasNode, NodeRunState } from '../Automation.types/AutomationCanvasNode';
import { KeywordMentionTriggerData, WorkflowValidationErrors } from '../Automation.types/Workflow';

const isAbortError = (error: unknown): error is DOMException => {
  return error instanceof DOMException && error.name === 'AbortError';
};

export type WorkflowState =
  | { type: 'idle' }
  | { type: 'paused' }
  | { type: 'running'; progress: number };

const MAX_CONCURRENT_OPERATIONS = 3;

export type TestRunContext = {
  state: WorkflowState;
  timeline: Timeline;
  stopWorkflowRun: () => {
    readonly status: 'stopped';
  };
  startWorkflowRun: () => Promise<
    | {
        status: 'aborted' | 'paused' | 'success';
      }
    | {
        status: 'error';
        errors:
          | WorkflowValidationErrors[]
          | Omit<
              Extract<
                NodeRunState,
                {
                  status: 'error';
                }
              >,
              'status'
            >[];
      }
  >;
  pauseWorkflowRun: () =>
    | {
        readonly status: 'not_running';
      }
    | {
        readonly status: 'paused';
      };
  resumeWorkflowRun: () => Promise<
    | {
        status: 'success';
      }
    | {
        status: 'aborted';
      }
    | {
        status: 'error';
        msg: string;
        type: 'invalid_state' | 'resume_failed';
      }
  >;
  reprocessNode: (nodeId: string) => Promise<void>;
  reprocessNodeAndDependents: (nodeId: string) => Promise<{
    status: 'success' | 'aborted' | 'error' | 'guardrail_blocked';
    msg?: string;
  }>;
};

export const TestRunContext = createContext<TestRunContext>({
  timeline: [],
  state: { type: 'idle' },
  reprocessNode: () => Promise.resolve(),
  reprocessNodeAndDependents: () => Promise.resolve({ status: 'success' }),
  stopWorkflowRun: () => ({ status: 'stopped' }),
  pauseWorkflowRun: () => ({ status: 'not_running' }),
  startWorkflowRun: () => Promise.resolve({ status: 'success' }),
  resumeWorkflowRun: () => Promise.resolve({ status: 'success' }),
});

export const useTestRun = () => {
  const context = useContext(TestRunContext);

  if (!context) {
    throw new Error('useTestRun must be used within a TestRunProvider');
  }
  return context;
};

export const TestRunProvider = ({
  children,
  automationId,
}: PropsWithChildren<{ automationId: AutomationId | null }>) => {
  const { getNodes, getEdges, setNodes, setEdges } = useReactFlow();

  const [timeline, setTimeline] = useState<Timeline>([]);
  const [state, setState] = useState<WorkflowState>({ type: 'idle' });

  const justMounted = useRef(true);
  const processedNodes = useRef<number>(0);
  const pausedNodeIds = useRef<string[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const triggerData = useRef<KeywordMentionTriggerData | null>(null);
  const nodeOutputsRef = useRef<Map<string, ProcessedNodeOutputs>>(new Map());

  /**
   * A safe setState function that respects the pause state
   * and other state transitions
   */
  const safeSetState = useCallback(
    (newStateOrFn: WorkflowState | ((prev: WorkflowState) => WorkflowState)) => {
      setState((prevState) => {
        if (prevState.type === 'paused') {
          // When paused, only allow transitions to paused or running states
          const nextState =
            typeof newStateOrFn === 'function' ? newStateOrFn(prevState) : newStateOrFn;

          return nextState.type === 'paused' || nextState.type === 'running'
            ? nextState
            : prevState;
        }

        // Normal state transition - no restrictions
        return typeof newStateOrFn === 'function' ? newStateOrFn(prevState) : newStateOrFn;
      });
    },
    []
  );

  /**
   * Add an entry to the workflow run timeline
   */
  const addTimelineEntry = useCallback(
    (entry: TimelineEntry) => {
      setTimeline((currentTimeline) => [...currentTimeline, entry]);
    },
    [setTimeline]
  );

  /**
   * Create a new abort controller or reset it
   */
  const resetAbortController = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    abortControllerRef.current = new AbortController();
    return abortControllerRef.current.signal;
  }, []);

  /**
   * Update the workflow run state of a node
   */
  const updateNodeState = useCallback(
    (nodeId: string, runState: NodeRunState | undefined) => {
      setNodes((nodes) =>
        nodes.map((node) =>
          node.id === nodeId
            ? {
                ...node,
                data: {
                  ...node.data,
                  runState: runState,
                },
              }
            : node
        )
      );
    },
    [setNodes]
  );

  /**
   * Update the workflow run state of an edge
   */
  const updateEdgeState = useCallback(
    (edgeId: string, runState: EdgeRunState | undefined) => {
      setEdges((edges) =>
        edges.map((edge) =>
          edge.id === edgeId
            ? {
                ...edge,
                data: {
                  ...edge.data,
                  runState: runState,
                },
              }
            : edge
        )
      );
    },
    [setEdges]
  );

  /**
   * Get all outgoing edges from a node
   */
  const handleGetOutgoingEdges = useCallback(
    (nodeId: string): Edge[] => {
      return getOutgoingEdges({ edges: getEdges(), nodeId });
    },
    [getEdges]
  );

  /**
   * Updates progress percentage of workflow run
   */
  const updateProgress = useCallback(() => {
    const totalNodes = getNodes().length;

    if (totalNodes === 0) {
      return;
    }

    const updatedProcessedNodes = processedNodes.current + 1;
    processedNodes.current = updatedProcessedNodes;

    safeSetState((currentState) =>
      currentState.type === 'running'
        ? {
            ...currentState,
            progress: Math.min(Math.round((updatedProcessedNodes / totalNodes) * 100), 100),
          }
        : currentState
    );
  }, [getNodes, safeSetState]);

  /**
   * Update node and edge states for pause functionality
   */
  const updateNodeAndEdgeForPause = useCallback(
    (nodeId: string, isPaused: boolean) => {
      const nodeState: NodeRunState = isPaused ? { status: 'paused' } : { status: 'loading' };

      setNodes((nodes) =>
        nodes.map((node) =>
          node.id === nodeId
            ? {
                ...node,
                data: {
                  ...node.data,
                  runState: nodeState,
                },
              }
            : node
        )
      );

      // Also update the edge states
      const outgoingEdges = handleGetOutgoingEdges(nodeId);
      const edgeState: EdgeRunState = isPaused ? { status: 'paused' } : { status: 'loading' };

      setEdges((edges) =>
        edges.map((edge) => {
          if (outgoingEdges.some((e) => e.id === edge.id)) {
            return {
              ...edge,
              data: {
                ...edge.data,
                runState: edgeState,
              },
            };
          }

          return edge;
        })
      );
    },
    [setNodes, setEdges, handleGetOutgoingEdges]
  );

  /**
   * Update loading nodes and edges to paused state
   */
  const updateRunStatesToPaused = useCallback(() => {
    const nodes = getNodes() as AutomationCanvasNode[];
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));

    // Capture IDs of nodes that were in loading state
    let loadingNodeIds: string[] = [];

    nodes.forEach((node) => {
      if (node.data.runState?.status === 'loading') {
        loadingNodeIds.push(node.id);
      }
    });

    // If no nodes are in loading state, determine the next set based on the plan
    if (loadingNodeIds.length === 0) {
      const plan = getWorkflowProcessingPlan({ nodes: nodes, edges: getEdges() });
      const processedNodeIds = new Set<string>();
      let lowestUnprocessedLevel = Infinity;

      // Find all processed nodes and the lowest level containing an unprocessed node
      Object.values(plan.nodeDetails).forEach((details) => {
        const node = nodeMap.get(details.nodeId);
        const status = node?.data.runState?.status;

        if (status === 'success' || status === 'error') {
          processedNodeIds.add(details.nodeId);
        } else if (status !== 'paused') {
          // Check if the node is *not* already paused
          lowestUnprocessedLevel = Math.min(lowestUnprocessedLevel, details.level);
        }
      });

      // If all levels are processed or paused, do nothing
      if (lowestUnprocessedLevel === Infinity) {
        // Potentially find nodes already paused if the logic needs to re-pause them
        loadingNodeIds = nodes
          .filter((node) => node.data.runState?.status === 'paused')
          .map((node) => node.id);
      } else {
        // Find nodes at the lowest unprocessed level
        loadingNodeIds = plan.processingOrder[lowestUnprocessedLevel] || [];
      }
    }

    // Store the paused node IDs for resuming later
    pausedNodeIds.current = loadingNodeIds;

    // Update each loading node and its edges to paused state
    loadingNodeIds.forEach((nodeId) => {
      updateNodeAndEdgeForPause(nodeId, true);
    });

    console.log('Paused nodes:', pausedNodeIds.current);
  }, [getNodes, getEdges, updateNodeAndEdgeForPause]);

  /**
   * Reset the workflow run when the component mounts
   * e.g., removes previous run states - do not reset for "new" automation as this will autosave empty nodes
   */
  useEffect(() => {
    if (automationId) {
      resetWorkflowRun();
    }
  }, []);

  useEffect(
    function handleStateTransitions() {
      if (justMounted.current) {
        justMounted.current = false;
        return;
      }

      switch (state.type) {
        case 'idle':
          break;

        case 'paused':
          updateRunStatesToPaused();
          break;

        case 'running':
          break;

        default:
          return assertNever(state);
      }
    },
    [state, updateRunStatesToPaused]
  );

  /**
   * Processes a single node (and updates node + outgoing edge states )
   */
  const processNode = useCallback(
    async (
      node: AutomationCanvasNode,
      inputs: Record<string, ProcessedNodeOutputs>
    ): Promise<
      | { status: 'aborted' }
      | { status: 'error'; msg: string }
      | { status: 'success'; output: ProcessedNodeOutputs }
      | { status: 'guardrail_blocked'; output: ProcessedNodeOutputs }
    > => {
      updateNodeState(node.id, { status: 'loading' });

      addTimelineEntry({
        nodeId: node.id,
        action: 'node_processing_start',
        timestamp: Date.now(),
      });

      const signal = abortControllerRef.current?.signal;

      try {
        if (signal?.aborted) {
          return { status: 'aborted' } as const;
        }

        try {
          const inputsArray = Object.values(inputs);

          if (!automationId) {
            throw new Error('Automation ID is required');
          }

          if (!triggerData.current && node.type !== 'trigger') {
            throw new Error('Internal error: trigger data ref not set');
          }

          const output = await clientNodeProcessor({
            node,
            automationId,
            inputs: inputsArray,
            abortSignal: signal,
            triggerData: triggerData.current,
          });

          const isGuardrailBlocked = output.type === 'guardrail' && output.output === null;

          if (isGuardrailBlocked) {
            updateNodeState(node.id, { status: 'success', output });

            updateProgress();

            addTimelineEntry({
              nodeId: node.id,
              timestamp: Date.now(),
              action: 'node_processing_complete',
              msg: 'Guardrail activated - content blocked',
            });

            const outgoingEdges = handleGetOutgoingEdges(node.id);
            for (const edge of outgoingEdges) {
              updateEdgeState(edge.id, { status: 'blocked', blocked: 'Guardrail blocked content' });
            }

            nodeOutputsRef.current.set(node.id, output);
            return { status: 'guardrail_blocked', output };
          }

          // Update node state with success
          updateNodeState(node.id, { status: 'success', output });

          /**
           * Set the trigger URL for client test run processing
           */
          if (node.type === 'trigger') {
            if (output.type === 'trigger') {
              triggerData.current = output.output;
            }
          }

          updateProgress();

          addTimelineEntry({
            nodeId: node.id,
            timestamp: Date.now(),
            action: 'node_processing_complete',
          });

          // Update states of outgoing edges for visualization
          const outgoingEdges = handleGetOutgoingEdges(node.id);
          for (const edge of outgoingEdges) {
            updateEdgeState(edge.id, { status: 'success' });
          }

          nodeOutputsRef.current.set(node.id, output);
          return { status: 'success', output };
        } catch (potentialAbortError) {
          if (isAbortError(potentialAbortError)) {
            return { status: 'aborted' } as const;
          }

          const notAbortError = potentialAbortError;
          throw notAbortError;
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown processing error';

        const errorState: NodeRunState = {
          status: 'error',
          type: 'processing_failed',
          msg: errorMsg,
        };

        updateNodeState(node.id, errorState);

        /**
         * Update progress even if the node processing failed
         * This is to ensure the progress bar is updated
         */
        updateProgress();

        addTimelineEntry({
          nodeId: node.id,
          msg: errorMsg,
          timestamp: Date.now(),
          action: 'node_processing_failed',
        });

        // Update outgoing edges to indicate failure propagation
        const outgoingEdges = handleGetOutgoingEdges(node.id);
        for (const edge of outgoingEdges) {
          updateEdgeState(edge.id, { status: 'error', error: errorMsg });
        }

        return {
          status: 'error',
          msg: errorMsg,
        } as const;
      }
    },
    [
      automationId,
      updateProgress,
      updateNodeState,
      updateEdgeState,
      addTimelineEntry,
      handleGetOutgoingEdges,
    ]
  );

  /**
   * Resets the workflow run state
   */
  const resetWorkflowRun = useCallback(
    (params?: { omit?: ('timeline' | 'state')[] }) => {
      if (!params?.omit?.includes('timeline')) {
        setTimeline([]);
      }

      if (!params?.omit?.includes('state')) {
        setState({ type: 'idle' });
      }

      nodeOutputsRef.current = new Map();
      processedNodes.current = 0;

      // Reset all nodes and edges runState
      setNodes((nodes) =>
        nodes.map((node) => ({
          ...node,
          data: {
            ...node.data,
            runState: undefined,
          },
        }))
      );

      setEdges((edges) =>
        edges.map((edge) => ({
          ...edge,
          data: {
            ...edge.data,
            runState: undefined,
          },
        }))
      );
    },
    [setEdges, setNodes, safeSetState]
  );

  /**
   * Processes a single level of the workflow plan.
   * Returns the status of the level processing.
   */
  const processWorkflowLevel = useCallback(
    async ({
      nodeMap,
      plan,
      nodeOutputs,
      abortSignal,
      filterNodes,
      levelNodeIds,
    }: {
      levelNodeIds: string[];
      plan: WorkflowProcessingPlan;
      abortSignal: AbortSignal | null;
      nodeOutputs: Map<string, ProcessedNodeOutputs>; // Id -> Output
      nodeMap: Map<string, AutomationCanvasNode>; // Id -> Node
      filterNodes: (nodeId: string) => boolean;
    }): Promise<'success' | 'error' | 'aborted' | 'guardrail_blocked'> => {
      const nodesToProcess = levelNodeIds.filter(filterNodes);

      const tasks = nodesToProcess.map((nodeId) => async () => {
        if (abortSignal?.aborted) {
          return { status: 'aborted' } as const;
        }

        const nodeToProcess = nodeMap.get(nodeId);

        /**
         * Should not happen, but just in case - be explicit about the error
         */
        if (!nodeToProcess) {
          console.error(`Node ${nodeId} not found in nodeMap`);
          return { status: 'error', msg: `Node ${nodeId} definition missing` } as const;
        }

        const nodeDetails = plan.nodeDetails[nodeId];

        const gatheredInputs: Record<string, ProcessedNodeOutputs> = {};
        let allInputsFound = true;

        if (nodeDetails && nodeDetails.inputsFrom.length > 0) {
          for (const inputId of nodeDetails.inputsFrom) {
            const inputData = nodeOutputs.get(inputId);

            if (inputData !== undefined && inputData !== null) {
              gatheredInputs[inputId] = inputData;
            } else {
              console.error(
                `Critical Error: Input from node ${inputId} is missing or null/undefined for node ${nodeId}. Cannot proceed.`
              );
              allInputsFound = false;
              break; // Stop checking inputs for this node if one is missing
            }
          }
        } else {
          // Node has no defined inputs, proceed
          allInputsFound = true;
        }

        // Only process node if all required inputs were found
        if (!allInputsFound) {
          throw new Error(`Missing inputs for node ${nodeId}`);
        }

        const result = await processNode(nodeToProcess, gatheredInputs);

        switch (result.status) {
          case 'success':
            nodeOutputs.set(nodeId, result.output);
            break;

          case 'error':
            break;

          case 'aborted':
            break;

          case 'guardrail_blocked':
            nodeOutputs.set(nodeId, result.output);
            break;

          default:
            assertNever(result);
        }
        return result;
      });

      try {
        const levelResults = await pAll(tasks, {
          concurrency: MAX_CONCURRENT_OPERATIONS,
          stopOnError: false,
        });

        if (levelResults.some((r) => r.status === 'aborted') || abortSignal?.aborted) {
          return 'aborted';
        }

        if (levelResults.some((r) => r.status === 'guardrail_blocked')) {
          return 'guardrail_blocked';
        }

        return 'success';
      } catch (error) {
        if (error instanceof AggregateError) {
          const errors = error.errors;

          if (errors.some((e) => e.status === 'aborted') || abortSignal?.aborted) {
            return 'aborted';
          }

          console.error(
            `Error during level processing (likely missing inputs or task error):`,
            error
          );

          return 'error';
        }

        return 'error';
      }
    },
    [processNode]
  );

  /**
   * Starts the workflow test run
   */
  const startWorkflowRun = useCallback(async (): Promise<
    | {
        status: 'aborted' | 'paused' | 'success';
      }
    | {
        status: 'error';
        errors:
          | WorkflowValidationErrors[]
          | Omit<Extract<NodeRunState, { status: 'error' }>, 'status'>[];
      }
  > => {
    const signal = resetAbortController();
    resetWorkflowRun();

    addTimelineEntry({
      timestamp: Date.now(),
      action: 'workflow_started',
      msg: 'Workflow started',
    });

    safeSetState({ type: 'running', progress: 0 });

    const nodes = getNodes();
    const edges = getEdges();
    const nodeMap = new Map(nodes.map((n) => [n.id, n as AutomationCanvasNode]));

    const validationErrors = validateWorkflow({ nodes, edges });
    const blockingErrors = validationErrors.filter((issue) => issue.severity === 'error');

    if (blockingErrors.length > 0) {
      safeSetState({ type: 'idle' });

      addTimelineEntry({
        timestamp: Date.now(),
        action: 'workflow_failed',
        msg: 'Invalid workflow structure. Please check your workflow and try again.',
      });

      blockingErrors.forEach((error) => {
        if (error.type === 'invalid_node_input') {
          updateNodeState(error.nodeId, {
            status: 'error',
            type: 'invalid_node_input',
            msg: error.msg,
          });
        }

        if (error.type === 'post_reply_platform_mismatch') {
          error.edgeIds.forEach((edgeId) =>
            updateEdgeState(edgeId, { status: 'error', error: error.msg })
          );
        }
      });

      return { status: 'error', errors: blockingErrors };
    }

    const plan = getWorkflowProcessingPlan({ nodes, edges });
    const nodeOutputs = new Map<string, ProcessedNodeOutputs>(); // Id -> Output

    let workflowFailed = false;
    let workflowBlocked = false;

    try {
      for (const levelNodeIds of plan.processingOrder) {
        if (signal?.aborted) return { status: 'aborted' };

        if (workflowFailed || workflowBlocked) {
          levelNodeIds.forEach((nodeId) => {
            if (!nodeOutputs.has(nodeId) && !nodeMap.get(nodeId)?.data.runState) {
              updateNodeState(nodeId, undefined); // Mark node as unprocessed/skipped
              const outgoing = handleGetOutgoingEdges(nodeId);
              outgoing.forEach((edge) => updateEdgeState(edge.id, undefined));
            }
          });
          continue; // Skip processing this level
        }

        const levelStatus = await processWorkflowLevel({
          plan,
          nodeMap,
          levelNodeIds,
          nodeOutputs,
          abortSignal: signal,
          filterNodes: () => true, // Filter function: process all nodes for a fresh start
        });

        switch (levelStatus) {
          case 'aborted':
            return { status: 'aborted' };

          case 'error':
            workflowFailed = true;
            break;

          case 'success':
            break;

          case 'guardrail_blocked':
            workflowBlocked = true;
            break;

          default:
            assertNever(levelStatus);
        }
      }

      if (signal?.aborted) {
        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_stopped',
          msg: 'Workflow stopped after level processing',
        });

        return { status: 'aborted' };
      }

      if (workflowBlocked) {
        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_stopped',
          msg: 'Workflow stopped by guardrail - content did not meet filter criteria',
        });

        safeSetState({ type: 'idle' });
        return { status: 'success' };
      }

      if (workflowFailed) {
        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_failed',
          msg: 'Workflow failed due to node error(s)',
        });

        safeSetState({ type: 'idle' });

        const errors = Array.from(nodeMap.values())
          .map((n) => n.data.runState)
          .filter((rs): rs is Extract<NodeRunState, { status: 'error' }> => rs?.status === 'error');

        return { status: 'error', errors: errors.map(({ type, msg }) => ({ type, msg })) };
      }

      addTimelineEntry({
        timestamp: Date.now(),
        action: 'workflow_completed',
        msg: 'Workflow completed successfully',
      });

      safeSetState({ type: 'idle' });
      return { status: 'success' } as const;
    } catch (error) {
      if (isAbortError(error)) {
        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_stopped',
          msg: 'Workflow aborted due to error',
        });
        return { status: 'aborted' };
      }

      console.error('Unexpected error during workflow run:', error);
      safeSetState({ type: 'idle' });
      addTimelineEntry({
        timestamp: Date.now(),
        action: 'workflow_failed',
        msg: error instanceof Error ? error.message : 'Unknown orchestrator error occurred',
      });

      return {
        status: 'error',
        errors: [
          {
            msg: error instanceof Error ? error.message : 'Unknown orchestrator error',
            type: 'processing_failed',
          },
        ],
      };
    }
  }, [
    automationId,
    getNodes,
    getEdges,
    processNode,
    safeSetState,
    updateNodeState,
    updateEdgeState,
    resetWorkflowRun,
    addTimelineEntry,
    resetAbortController,
    handleGetOutgoingEdges,
    processWorkflowLevel,
  ]);

  /**
   * Reprocesses a single node using its previous inputs.
   */
  const reprocessNode = useCallback(
    async (nodeId: string): Promise<void> => {
      const edges = getEdges();
      const nodes = getNodes() as AutomationCanvasNode[];
      const nodeMap = new Map(nodes.map((n) => [n.id, n]));
      const nodeToReprocess = nodeMap.get(nodeId);

      if (!nodeToReprocess) {
        console.error(`Node with ID ${nodeId} not found for reprocessing.`);
        return;
      }

      addTimelineEntry({
        nodeId: nodeId,
        action: 'node_processing_start',
        timestamp: Date.now(),
      });

      const incomingEdges = edges.filter((edge) => edge.target === nodeId);
      const inputNodeIds = incomingEdges.map((edge) => edge.source);

      const inputs: Record<string, ProcessedNodeOutputs> = {};

      for (const inputNodeId of inputNodeIds) {
        const output = nodeOutputsRef.current.get(inputNodeId);

        if (!output) {
          console.error(
            `Missing output for input node ${inputNodeId} when reprocessing ${nodeId}. Cannot reprocess.`
          );

          updateNodeState(nodeId, {
            status: 'error',
            type: 'missing_reprocess_input',
            msg: `Missing input from node ${inputNodeId}`,
          });

          addTimelineEntry({
            nodeId: nodeId,
            action: 'node_processing_failed',
            timestamp: Date.now(),
            msg: `Reprocessing failed: Missing input from node ${inputNodeId}`,
          });
          return;
        }

        inputs[inputNodeId] = output;
      }

      const outgoingEdges = handleGetOutgoingEdges(nodeId);
      for (const edge of outgoingEdges) {
        updateEdgeState(edge.id, undefined);
      }

      const result = await processNode(nodeToReprocess, inputs);

      switch (result.status) {
        case 'success':
          break;

        case 'error':
          break;

        case 'aborted':
          addTimelineEntry({
            nodeId: nodeId,
            action: 'node_processing_failed',
            timestamp: Date.now(),
            msg: `Reprocessing aborted for node ${nodeId}`,
          });
          break;

        case 'guardrail_blocked':
          addTimelineEntry({
            nodeId: nodeId,
            action: 'node_processing_complete',
            timestamp: Date.now(),
            msg: `Guardrail activated - content blocked during reprocessing`,
          });
          break;

        default:
          assertNever(result);
      }
    },
    [
      getNodes,
      getEdges,
      processNode,
      addTimelineEntry,
      updateNodeState,
      updateEdgeState,
      handleGetOutgoingEdges,
    ]
  );

  /**
   * Reprocesses a node and all its dependents (downstream nodes) in the workflow.
   */
  const reprocessNodeAndDependents = useCallback(
    async (
      nodeId: string
    ): Promise<{
      status: 'success' | 'aborted' | 'error' | 'guardrail_blocked';
      msg?: string;
    }> => {
      safeSetState({ type: 'running', progress: 0 });

      const signal = resetAbortController();

      const edges = getEdges();
      const nodes = getNodes() as AutomationCanvasNode[];

      const nodeMap = new Map(nodes.map((n) => [n.id, n]));
      const nodeToReprocess = nodeMap.get(nodeId);

      if (!nodeToReprocess) {
        console.error(`Node with ID ${nodeId} not found for reprocessing.`);

        safeSetState({ type: 'idle' });
        return { status: 'error', msg: `Node with ID ${nodeId} not found` };
      }

      addTimelineEntry({
        timestamp: Date.now(),
        action: 'workflow_started',
        msg: `Reprocessing node ${nodeId} and its dependents`,
      });

      const plan = getWorkflowProcessingPlan({ nodes, edges });

      const startingLevel = plan.nodeDetails[nodeId]?.level;

      if (startingLevel === undefined) {
        console.error(`Node with ID ${nodeId} not found in processing plan.`);
        safeSetState({ type: 'idle' });
        return { status: 'error', msg: `Node with ID ${nodeId} not found in processing plan` };
      }

      // Gather inputs for the node to reprocess
      const incomingEdges = edges.filter((edge) => edge.target === nodeId);
      const inputNodeIds = incomingEdges.map((edge) => edge.source);
      const inputs: Record<string, ProcessedNodeOutputs> = {};

      for (const inputNodeId of inputNodeIds) {
        const output = nodeOutputsRef.current.get(inputNodeId);

        if (!output) {
          console.error(
            `Missing output for input node ${inputNodeId} when reprocessing ${nodeId}. Cannot reprocess.`
          );

          updateNodeState(nodeId, {
            status: 'error',
            type: 'missing_reprocess_input',
            msg: `Missing input from node ${inputNodeId}`,
          });

          addTimelineEntry({
            nodeId: nodeId,
            action: 'node_processing_failed',
            timestamp: Date.now(),
            msg: `Reprocessing failed: Missing input from node ${inputNodeId}`,
          });

          safeSetState({ type: 'idle' });
          return { status: 'error', msg: `Missing input from node ${inputNodeId}` };
        }

        inputs[inputNodeId] = output;
      }

      const nodeOutputs = new Map<string, ProcessedNodeOutputs>();

      // Copy the existing outputs for all nodes before the current level
      Object.entries(plan.nodeDetails).forEach(([id, details]) => {
        if (details.level < startingLevel) {
          const output = nodeOutputsRef.current.get(id);

          if (output) {
            nodeOutputs.set(id, output);
          }
        }
      });

      // Clear the runState of the current node and all downstream nodes
      for (let level = startingLevel; level < plan.processingOrder.length; level++) {
        const levelNodeIds = plan.processingOrder[level];
        levelNodeIds.forEach((id) => {
          const node = nodeMap.get(id);
          if (node) {
            updateNodeState(id, undefined);

            // Clear edge states for outgoing edges
            const outgoingEdges = handleGetOutgoingEdges(id);
            outgoingEdges.forEach((edge) => {
              updateEdgeState(edge.id, undefined);
            });
          }
        });
      }

      // Process the starting node
      addTimelineEntry({
        nodeId: nodeId,
        action: 'node_processing_start',
        timestamp: Date.now(),
      });

      const result = await processNode(nodeToReprocess, inputs);

      // If the starting node processing was not successful, return early
      if (result.status !== 'success') {
        switch (result.status) {
          case 'guardrail_blocked':
            addTimelineEntry({
              timestamp: Date.now(),
              action: 'workflow_stopped',
              msg: `Workflow stopped at node ${nodeId} by guardrail - content did not meet filter criteria`,
            });

            safeSetState({ type: 'idle' });
            return { status: 'guardrail_blocked' };

          case 'aborted':
            addTimelineEntry({
              timestamp: Date.now(),
              action: 'workflow_stopped',
              msg: `Workflow processing aborted at node ${nodeId}`,
            });

            safeSetState({ type: 'idle' });
            return { status: 'aborted' };

          case 'error':
            safeSetState({ type: 'idle' });
            return { status: 'error', msg: result.msg };

          default:
            safeSetState({ type: 'idle' });
            return assertNever(result);
        }
      }

      // First node processed successfully, add to outputs
      nodeOutputs.set(nodeId, result.output);
      nodeOutputsRef.current.set(nodeId, result.output);

      // Now process all subsequent levels, starting from the level after the node's level
      let workflowFailed = false;
      let workflowBlocked = false;

      try {
        for (let level = startingLevel + 1; level < plan.processingOrder.length; level++) {
          if (signal?.aborted) {
            addTimelineEntry({
              timestamp: Date.now(),
              action: 'workflow_stopped',
              msg: 'Workflow processing aborted',
            });

            safeSetState({ type: 'idle' });
            return { status: 'aborted' };
          }

          if (workflowFailed || workflowBlocked) {
            // Skip processing but mark nodes as unprocessed
            const levelNodeIds = plan.processingOrder[level];

            levelNodeIds.forEach((id) => {
              if (!nodeOutputs.has(id) && !nodeMap.get(id)?.data.runState) {
                updateNodeState(id, undefined);
                const outgoing = handleGetOutgoingEdges(id);
                outgoing.forEach((edge) => updateEdgeState(edge.id, undefined));
              }
            });

            continue;
          }

          const levelStatus = await processWorkflowLevel({
            plan,
            nodeMap,
            nodeOutputs,
            abortSignal: signal,
            levelNodeIds: plan.processingOrder[level],
            filterNodes: () => true, // Process all nodes in this level
          });

          switch (levelStatus) {
            case 'aborted':
              addTimelineEntry({
                timestamp: Date.now(),
                action: 'workflow_stopped',
                msg: 'Workflow processing aborted',
              });

              safeSetState({ type: 'idle' });
              return { status: 'aborted' };

            case 'error':
              workflowFailed = true;
              break;

            case 'guardrail_blocked':
              workflowBlocked = true;
              break;

            case 'success':
              break;

            default:
              assertNever(levelStatus);
          }
        }

        if (signal?.aborted) {
          addTimelineEntry({
            timestamp: Date.now(),
            action: 'workflow_stopped',
            msg: 'Workflow processing aborted',
          });

          safeSetState({ type: 'idle' });
          return { status: 'aborted' };
        }

        if (workflowBlocked) {
          addTimelineEntry({
            timestamp: Date.now(),
            action: 'workflow_stopped',
            msg: 'Workflow stopped by guardrail - content did not meet filter criteria',
          });

          safeSetState({ type: 'idle' });
          return { status: 'guardrail_blocked' };
        }

        if (workflowFailed) {
          addTimelineEntry({
            timestamp: Date.now(),
            action: 'workflow_failed',
            msg: 'Workflow failed due to node error(s)',
          });

          safeSetState({ type: 'idle' });
          return { status: 'error', msg: 'Workflow failed due to node error(s)' };
        }

        // Update the global nodeOutputsRef with the new outputs
        for (const [id, output] of nodeOutputs.entries()) {
          nodeOutputsRef.current.set(id, output);
        }

        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_completed',
          msg: `Reprocessing complete from node ${nodeId}`,
        });

        safeSetState({ type: 'idle' });
        return { status: 'success' };
      } catch (error) {
        console.error('Error during reprocessing:', error);
        const errorMsg =
          error instanceof Error ? error.message : 'Unknown error during reprocessing';

        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_failed',
          msg: errorMsg,
        });

        safeSetState({ type: 'idle' });
        return { status: 'error', msg: errorMsg };
      }
    },
    [
      safeSetState,
      resetAbortController,
      getEdges,
      getNodes,
      updateNodeState,
      updateEdgeState,
      addTimelineEntry,
      handleGetOutgoingEdges,
      processNode,
      processWorkflowLevel,
    ]
  );

  /**
   * Resumes a paused workflow test
   * @returns An object indicating the status of the resume operation
   */
  const resumeWorkflowRun = useCallback(async (): Promise<
    | { status: 'success' }
    | { status: 'aborted' }
    | { status: 'error'; msg: string; type: 'invalid_state' | 'resume_failed' }
  > => {
    if (state.type !== 'paused') {
      console.warn('Resume triggered but workflow was not paused');

      return { status: 'error', msg: 'Workflow not paused', type: 'invalid_state' };
    }

    const signal = resetAbortController();

    const edges = getEdges();
    const nodes = getNodes() as AutomationCanvasNode[];
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    const plan = getWorkflowProcessingPlan({ nodes, edges });

    let resumeFromLevel = -1;
    const nodeOutputs = new Map<string, ProcessedNodeOutputs>();

    for (let level = 0; level < plan.processingOrder.length; level++) {
      const levelNodeIds = plan.processingOrder[level];
      let levelHasPausedNode = false;

      for (const nodeId of levelNodeIds) {
        const node = nodeMap.get(nodeId);
        const runState = node?.data.runState;

        if (runState?.status === 'success' && runState.output !== undefined) {
          nodeOutputs.set(nodeId, runState.output as ProcessedNodeOutputs);
        } else if (runState?.status === 'paused' || pausedNodeIds.current.includes(nodeId)) {
          if (resumeFromLevel === -1) {
            resumeFromLevel = level; // Found the first level to resume from
          }
          levelHasPausedNode = true;
          updateNodeAndEdgeForPause(nodeId, false); // Mark node as processing again
        } else if (runState?.status === 'error' && resumeFromLevel === -1) {
          console.error(`Found error node ${nodeId} before any paused node during resume.`);
          safeSetState({ type: 'idle' });
          return {
            status: 'error',
            msg: 'Workflow in inconsistent state for resume',
            type: 'invalid_state',
          };
        }
      }

      // Stop searching for resume level once we've passed the level(s) with paused nodes
      if (resumeFromLevel !== -1 && !levelHasPausedNode) {
        break;
      }
    }

    if (resumeFromLevel === -1) {
      /**
       * This might happen if the workflow completed fully before pause was registered,
       * or if pause logic incorrectly identified nodes.
       */
      console.warn(
        'Resume called, but no paused nodes identified in the processing plan. Checking final state.'
      );

      const allSuccessful = nodes.every(
        (n) => n.data.runState && n.data.runState.status === 'success'
      );

      if (allSuccessful) {
        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_completed',
          msg: 'Workflow already completed',
        });

        safeSetState({ type: 'idle' });
        return { status: 'success' };
      } else {
        console.error('Could not determine valid resume point.');
        safeSetState({ type: 'idle' });
        return { status: 'error', msg: 'Cannot determine resume point', type: 'invalid_state' };
      }
    }

    safeSetState({ type: 'running', progress: (nodeOutputs.size / nodes.length) * 100 });
    addTimelineEntry({
      timestamp: Date.now(),
      action: 'workflow_resumed',
      msg: 'Workflow resumed',
    });

    let workflowFailed = false;

    try {
      for (let level = resumeFromLevel; level < plan.processingOrder.length; level++) {
        const levelNodeIds = plan.processingOrder[level];

        if (signal?.aborted) {
          return { status: 'aborted' };
        }

        if (workflowFailed) {
          /**
           * Mark subsequent nodes as skipped
           * This prevents showing them as loading/error when they never ran
           */
          levelNodeIds.forEach((nodeId) => {
            const node = nodeMap.get(nodeId);

            if (node && !node.data.runState) {
              // TODO: we may later add a 'skipped' state to the node run state
              updateNodeState(nodeId, undefined);
              const outgoing = handleGetOutgoingEdges(nodeId);
              outgoing.forEach((edge) => updateEdgeState(edge.id, undefined));
            }
          });
          continue;
        }

        const levelStatus = await processWorkflowLevel({
          plan,
          nodeMap,
          levelNodeIds,
          nodeOutputs,
          abortSignal: signal,
          filterNodes: (nodeId: string) => {
            const node = nodeMap.get(nodeId);
            const runState = node?.data?.runState;

            // Filter OUT nodes that are already completed successfully or with an error
            if (runState?.status === 'success' || runState?.status === 'error') {
              return false;
            }

            // Keep nodes that have no runState or have other statuses (paused, loading, etc.)
            return true;
          },
        });

        switch (levelStatus) {
          case 'aborted':
            return { status: 'aborted' };

          case 'error':
            workflowFailed = true;
            break;

          case 'success':
            break;

          case 'guardrail_blocked':
            addTimelineEntry({
              timestamp: Date.now(),
              action: 'workflow_stopped',
              msg: 'Workflow resumed but stopped by guardrail - content did not meet filter criteria',
            });

            safeSetState({ type: 'idle' });
            pausedNodeIds.current = [];
            return { status: 'success' };

          default:
            assertNever(levelStatus);
        }
      }

      if (signal?.aborted) {
        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_stopped',
          msg: 'Workflow stopped after resume level processing',
        });

        return { status: 'aborted' };
      }

      if (workflowFailed) {
        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_failed',
          msg: 'Workflow failed during resume',
        });

        safeSetState({ type: 'idle' });
        return {
          status: 'error',
          msg: 'Node processing failed during resume',
          type: 'resume_failed',
        };
      }

      addTimelineEntry({
        timestamp: Date.now(),
        action: 'workflow_completed',
        msg: 'Workflow completed successfully after resume',
      });

      safeSetState({ type: 'idle' });
      pausedNodeIds.current = [];
      return { status: 'success' };
    } catch (error) {
      if (isAbortError(error)) {
        addTimelineEntry({
          timestamp: Date.now(),
          action: 'workflow_stopped',
          msg: 'Workflow aborted due to error during resume',
        });
        return { status: 'aborted' };
      }

      console.error('Unexpected error during workflow resume:', error);

      safeSetState({ type: 'idle' });
      addTimelineEntry({
        timestamp: Date.now(),
        action: 'workflow_failed',
        msg: error instanceof Error ? error.message : 'Unknown orchestrator error during resume',
      });

      return {
        status: 'error',
        type: 'resume_failed',
        msg: error instanceof Error ? error.message : 'Unknown orchestrator error during resume',
      };
    }
  }, [
    automationId,
    state.type,
    getNodes,
    getEdges,
    processNode,
    safeSetState,
    updateNodeState,
    updateEdgeState,
    addTimelineEntry,
    resetAbortController,
    handleGetOutgoingEdges,
    updateNodeAndEdgeForPause,
    processWorkflowLevel,
  ]);

  /**
   * Pauses a running workflow test
   * @returns An object indicating the operation was paused
   */
  const pauseWorkflowRun = useCallback(() => {
    if (state.type !== 'running') {
      console.warn('Pause triggered but workflow was not running.');
      return { status: 'not_running' } as const;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    addTimelineEntry({
      timestamp: Date.now(),
      action: 'workflow_paused',
      msg: 'Workflow paused',
    });

    safeSetState({ type: 'paused' });

    return { status: 'paused' } as const;
  }, [state, addTimelineEntry, safeSetState]);

  /**
   * Stops a running workflow test
   * @returns An object indicating the operation was stopped
   */
  const stopWorkflowRun = useCallback(() => {
    if (state.type !== 'running' && state.type !== 'paused') {
      console.warn('Stop triggered but workflow was not running or paused.');
      return { status: 'stopped' } as const;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    pausedNodeIds.current = [];

    resetWorkflowRun({ omit: ['timeline'] });

    addTimelineEntry({
      timestamp: Date.now(),
      action: 'workflow_stopped',
      msg: 'Workflow manually stopped',
    });

    return { status: 'stopped' } as const;
  }, [state, addTimelineEntry, resetWorkflowRun]);

  // Clean up abort controller on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return (
    <TestRunContext.Provider
      value={{
        state,
        timeline,
        reprocessNode,
        stopWorkflowRun,
        startWorkflowRun,
        pauseWorkflowRun,
        resumeWorkflowRun,
        reprocessNodeAndDependents,
      }}
    >
      {children}
    </TestRunContext.Provider>
  );
};
