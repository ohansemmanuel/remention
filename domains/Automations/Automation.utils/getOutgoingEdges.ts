import { Edge } from '@xyflow/react';

type Params = {
  edges: Edge[];
  nodeId: string;
};

/**
 * Get all outgoing edges from a node
 */
export const getOutgoingEdges = ({ edges, nodeId }: Params): Edge[] =>
  edges.filter((edge: Edge) => edge.source === nodeId);
