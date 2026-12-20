import { Node } from '@xyflow/react';

import { getSchemaForNodeType } from './getSchemaForNodeType';
import { AutomationCanvasNode } from '../Automation.types/AutomationCanvasNode';

/**
 * Validate a node's input based on its schema
 */
export const validateNodeInput = (node: Node) => {
  try {
    const schema = getSchemaForNodeType(node as AutomationCanvasNode);
    schema.validateSync(node.data, { abortEarly: true });

    return { type: 'success' } as const;
  } catch (error) {
    return {
      type: 'error',
      msg: error instanceof Error ? error.message : 'Unknown error',
    } as const;
  }
};
