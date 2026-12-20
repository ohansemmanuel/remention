import { Edge } from '@xyflow/react';
import { AutomationCanvasNode } from '../Automation.types/AutomationCanvasNode';

type Params = {
  nodes: AutomationCanvasNode[];
  edges: Edge[];
  startNodeId: string;
};

/**
 * Get all connected nodes from a starting node back to the trigger node
 * by traversing the graph backwards. This is useful for finding nodes that
 * should be skipped when a downstream action (like a post reply) can't be completed.
 */
export const getUpstreamNodes = ({ nodes, edges, startNodeId }: Params): AutomationCanvasNode[] => {
  const result: AutomationCanvasNode[] = [];
  const visited = new Set<string>();
  const queue: string[] = [startNodeId];

  // Helper function to get incoming edges to a node
  const getIncomingEdges = (nodeId: string): Edge[] =>
    edges.filter((edge: Edge) => edge.target === nodeId);

  while (queue.length > 0) {
    const currentNodeId = queue.shift()!;

    if (visited.has(currentNodeId)) {
      continue;
    }

    visited.add(currentNodeId);

    const currentNode = nodes.find((node) => node.id === currentNodeId);

    if (!currentNode) {
      // If a node ID referenced by an edge or the startNodeId doesn't exist in the nodes array, skip it.
      console.warn(
        `Upstream traversal: Node with ID ${currentNodeId} not found in provided nodes array.`
      );
      continue;
    }

    // Add the current node to the result list ONLY if it's not the starting node
    if (currentNodeId !== startNodeId) {
      result.push(currentNode);
    }

    // Stop if we've reached a trigger node
    if ((currentNode as AutomationCanvasNode).type === 'trigger') {
      continue;
    }

    // Add all nodes that connect to the current node to the queue
    const incomingEdges = getIncomingEdges(currentNodeId);
    for (const edge of incomingEdges) {
      if (!visited.has(edge.source)) {
        queue.push(edge.source);
      }
    }
  }

  return result;
};
