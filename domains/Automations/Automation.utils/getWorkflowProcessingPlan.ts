import { Node, Edge } from '@xyflow/react';

// Type definitions for the processing plan structure
export type NodeProcessingDetails = {
  nodeId: string;
  level: number; // The processing level (0-indexed)
  inputsFrom: string[]; // IDs of nodes providing input via edges
};

export type WorkflowProcessingPlan = {
  processingOrder: string[][]; // Array of levels, each containing node IDs for parallel processing
  nodeDetails: Record<string, NodeProcessingDetails>; // Map from nodeId to its details
};

type Params = {
  nodes: Node[];
  edges: Edge[];
};

/**
 * Generates a processing plan for a given workflow (nodes and edges).
 * Assumes the workflow is valid (e.g., has one trigger, no cycles).
 * Uses Kahn's algorithm to determine parallel processing levels and data dependencies.
 *
 * @param nodes - Array of nodes in the workflow.
 * @param edges - Array of edges connecting the nodes.
 * @returns A WorkflowProcessingPlan object detailing the order and data flow.
 */
export const getWorkflowProcessingPlan = ({ nodes, edges }: Params): WorkflowProcessingPlan => {
  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>(); // Adjacency list (outgoing edges)
  const revAdj = new Map<string, string[]>(); // Reverse adjacency list (incoming edges)
  const plan: WorkflowProcessingPlan = { processingOrder: [], nodeDetails: {} };
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

  // Initialize maps
  nodes.forEach((node) => {
    inDegree.set(node.id, 0);
    adj.set(node.id, []);
    revAdj.set(node.id, []);
  });

  // Populate in-degree and adjacency lists based on edges
  edges.forEach((edge) => {
    // Increment in-degree for the target node
    inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    // Add target to the source's adjacency list
    adj.get(edge.source)?.push(edge.target);
    // Add source to the target's reverse adjacency list
    revAdj.get(edge.target)?.push(edge.source);
  });

  // Initialize queue with nodes having in-degree 0 (should be the trigger)
  let queue: string[] = nodes.filter((node) => inDegree.get(node.id) === 0).map((node) => node.id);
  let level = 0;

  // Process nodes level by level
  while (queue.length > 0) {
    const currentLevelNodes: string[] = [...queue];
    const nextQueue: string[] = [];

    plan.processingOrder.push(currentLevelNodes);

    for (const nodeId of currentLevelNodes) {
      // Record node details for this level
      if (nodeMap.has(nodeId)) {
        // Ensure node exists
        plan.nodeDetails[nodeId] = {
          nodeId: nodeId,
          level: level,
          inputsFrom: revAdj.get(nodeId) || [],
        };
      }

      // Process neighbors
      const neighbors = adj.get(nodeId) || [];
      for (const neighborId of neighbors) {
        const currentInDegree = (inDegree.get(neighborId) || 0) - 1;
        inDegree.set(neighborId, currentInDegree);

        // If in-degree becomes 0, add to the next level's queue
        if (currentInDegree === 0) {
          nextQueue.push(neighborId);
        }
      }
    }

    // Move to the next level
    queue = nextQueue;
    level++;
  }

  // Basic validation check: Ensure all nodes were processed (handles disconnected graphs if validation didn't catch it)
  if (Object.keys(plan.nodeDetails).length !== nodes.length) {
    console.warn(
      'Workflow processing plan might be incomplete. Some nodes might be unreachable or part of a cycle not caught by validation.'
    );
    throw new Error('Workflow processing plan might be incomplete');
  }

  return plan;
};
