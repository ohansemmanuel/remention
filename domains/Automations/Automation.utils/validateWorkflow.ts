import { Node, Edge } from '@xyflow/react';

import { assertNever } from '@app/utils/assertNever';

import { WorkflowValidationErrors } from '../Automation.types/Workflow';
import {
  AutomationCanvasNode,
  PostReplyNode,
  TriggerNode,
} from '../Automation.types/AutomationCanvasNode';

import { validateNodeInput } from './validateNodeInput';
import { getOutgoingEdges } from './getOutgoingEdges';
import { titleCase } from 'title-case';

type Params = {
  nodes: Node[];
  edges: Edge[];
};

/**
 * Validate the entire workflow structure
 * Returns an array of validation errors - one at a time
 *
 * The caller is responsible for handling any necessary node state updates e.g., 'invalid_node_input'
 */
export const validateWorkflow = ({ nodes, edges }: Params): WorkflowValidationErrors[] => {
  const errors: WorkflowValidationErrors[] = [];
  const automationNodes = nodes as AutomationCanvasNode[];

  // Find trigger nodes based on the actual type definition
  const triggerNodes = automationNodes.filter((node) => node.type === 'trigger');

  if (triggerNodes.length === 0) {
    errors.push({
      severity: 'error',
      msg: 'Workflow must have at least one trigger node',
      type: 'no_trigger_node',
    });

    return errors;
  }

  if (triggerNodes.length > 1) {
    errors.push({
      severity: 'error',
      msg: 'Workflow must have only one trigger node',
      type: 'multiple_trigger_nodes',
    });

    return errors;
  }

  // Check if trigger node has outgoing connections
  const triggerNode = triggerNodes[0];
  const outgoingEdges = getOutgoingEdges({ edges, nodeId: triggerNode.id });

  if (outgoingEdges.length === 0) {
    errors.push({
      severity: 'error',
      msg: 'Trigger node must have at least one outgoing connection',
      type: 'invalid_node_input',
      nodeId: triggerNode.id,
    });

    return errors;
  }

  /**
   * Validate individual node inputs
   */
  const nodeValidations: WorkflowValidationErrors[] = [];

  automationNodes.every((node) => {
    const validationResult = validateNodeInput(node);

    switch (validationResult.type) {
      case 'success':
        return true; // Continue checking the next node

      case 'error':
        nodeValidations.push({
          severity: 'error',
          nodeId: node.id,
          msg: validationResult.msg,
          type: 'invalid_node_input',
        });

        return false; // Break out early if validation fails

      default:
        return assertNever(validationResult);
    }
  });

  if (nodeValidations.length > 0) {
    errors.push(...nodeValidations);
    return errors;
  }

  /**
   * Check for cycles in the workflow using Kahn's algorithm (topological sort)
   */
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();

  // Initialize in-degree and adjacency list
  automationNodes.forEach((node) => {
    inDegree.set(node.id, 0);
    adj.set(node.id, []);
  });

  // Populate in-degree and adjacency list based on edges
  edges.forEach((edge) => {
    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    adj.get(edge.source)?.push(edge.target);
  });

  // Initialize queue with nodes having in-degree 0
  const queue = automationNodes
    .filter((node) => inDegree.get(node.id) === 0)
    .map((node) => node.id);
  let visitedCount = 0;

  while (queue.length > 0) {
    const u = queue.shift()!;
    visitedCount++;

    const neighbors = adj.get(u) || [];
    for (const v of neighbors) {
      const currentInDegree = (inDegree.get(v) || 0) - 1;
      inDegree.set(v, currentInDegree);
      if (currentInDegree === 0) {
        queue.push(v);
      }
    }
  }

  // If visitedCount is not equal to the total number of nodes, there's a cycle
  if (visitedCount !== automationNodes.length) {
    errors.push({
      severity: 'error',
      msg: 'Workflow cannot contain cycles',
      type: 'cycle_in_workflow',
    });
    return errors;
  }

  const platformCompatibilityIssues = collectPostReplyPlatformIssues({
    nodes: automationNodes,
    edges,
  });

  errors.push(...platformCompatibilityIssues);

  return errors;
};

type PlatformCompatibilityParams = {
  nodes: AutomationCanvasNode[];
  edges: Edge[];
};

type ConnectedTriggerInfo = {
  nodeId: string;
  platforms: string[];
};

const isPostReplyNode = (node: AutomationCanvasNode): node is PostReplyNode =>
  node.type === 'action' && node.data.variant === 'post_reply';

const extractPlatformsFromTrigger = (node: TriggerNode): string[] => {
  switch (node.data.variant) {
    case 'keyword_mentions':
      return node.data.activePlatforms || [];

    case 'new_subreddit_post':
      return ['reddit'];

    default:
      return assertNever(node.data);
  }
};

/**
 * Collects trigger node(s) connected to the post reply node
 * Regardless of the nodes in between
 */
const collectConnectedTriggers = (
  postReplyNodeId: string,
  nodeById: Map<string, AutomationCanvasNode>,
  incomingEdgesByTarget: Map<string, Edge[]>
): ConnectedTriggerInfo[] => {
  const visited = new Set<string>();
  const queue: string[] = [];
  const triggers: ConnectedTriggerInfo[] = [];

  (incomingEdgesByTarget.get(postReplyNodeId) ?? []).forEach((edge) => {
    if (!visited.has(edge.source)) {
      queue.push(edge.source);
    }
  });

  while (queue.length > 0) {
    const currentNodeId = queue.shift()!;

    if (visited.has(currentNodeId)) {
      continue;
    }

    visited.add(currentNodeId);

    const currentNode = nodeById.get(currentNodeId);

    if (!currentNode) {
      continue;
    }

    if (currentNode.type === 'trigger') {
      const platforms = extractPlatformsFromTrigger(currentNode as TriggerNode);

      if (platforms.length > 0) {
        triggers.push({ nodeId: currentNode.id, platforms });
      }

      continue;
    }

    const incomingEdges = incomingEdgesByTarget.get(currentNode.id) ?? [];

    incomingEdges.forEach((edge) => {
      if (!visited.has(edge.source)) {
        queue.push(edge.source);
      }
    });
  }

  return triggers;
};

export const collectPostReplyPlatformIssues = ({
  nodes,
  edges,
}: PlatformCompatibilityParams): WorkflowValidationErrors[] => {
  const issues: WorkflowValidationErrors[] = [];
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const incomingEdgesByTarget = new Map<string, Edge[]>();

  edges.forEach((edge) => {
    const existing = incomingEdgesByTarget.get(edge.target);

    if (existing) {
      existing.push(edge);
    } else {
      incomingEdgesByTarget.set(edge.target, [edge]);
    }
  });

  nodes.filter(isPostReplyNode).forEach((postReplyNode) => {
    const postReplyPlatform = postReplyNode.data.platform;

    if (!postReplyPlatform) {
      return;
    }

    const connectedTriggers = collectConnectedTriggers(
      postReplyNode.id,
      nodeById,
      incomingEdgesByTarget
    );

    if (connectedTriggers.length === 0) {
      return;
    }

    const triggerPlatforms = Array.from(
      new Set(connectedTriggers.flatMap((trigger) => trigger.platforms))
    );

    if (triggerPlatforms.length === 0) {
      return;
    }

    const incomingEdges = incomingEdgesByTarget.get(postReplyNode.id) ?? [];
    const incomingEdgeIds = incomingEdges.map((edge) => edge.id);

    if (triggerPlatforms.length === 1) {
      const [triggerPlatform] = triggerPlatforms;

      if (triggerPlatform !== postReplyPlatform) {
        issues.push({
          severity: 'error',
          msg: `Post reply platform ${titleCase(
            postReplyPlatform
          )} does not match trigger platform ${titleCase(triggerPlatform)}`,
          type: 'post_reply_platform_mismatch',
          nodeId: postReplyNode.id,
          edgeIds: incomingEdgeIds,
        });
      }

      return;
    }

    const matchesOne = triggerPlatforms.includes(postReplyPlatform);

    if (!matchesOne) {
      issues.push({
        severity: 'error',
        msg: `Post reply platform ${titleCase(
          postReplyPlatform
        )} does not match trigger platforms: ${triggerPlatforms.map(titleCase).join(', ')}`,
        type: 'post_reply_platform_mismatch',
        nodeId: postReplyNode.id,
        edgeIds: incomingEdgeIds,
      });

      return;
    }

    issues.push({
      severity: 'warning',
      msg: `We will only be able to post replies to ${titleCase(
        postReplyPlatform
      )}. Other trigger platforms will still detect mentions but won't reply`,
      type: 'post_reply_platform_partial_match',
      nodeId: postReplyNode.id,
      edgeIds: incomingEdgeIds,
    });
  });

  return issues;
};
