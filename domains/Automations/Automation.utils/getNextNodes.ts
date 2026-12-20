import { Node, Edge } from '@xyflow/react';

import { getOutgoingEdges } from './getOutgoingEdges';

type Params = {
  nodes: Node[];
  edges: Edge[];
  nodeId: string;
};

/**
 * Get the next nodes connected to a specified node
 */
export const getNextNodes = ({ nodes, edges, nodeId }: Params): Node[] => {
  const outEdges = getOutgoingEdges({ edges, nodeId });

  return outEdges
    .map((edge: Edge) => nodes.find((node) => node.id === edge.target))
    .filter(Boolean) as Node[];
};
