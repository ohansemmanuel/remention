import { Node } from '@xyflow/react';
import {
  AutomationCanvasNode,
  isAutomationCanvasNode,
} from '../../Automation.types/AutomationCanvasNode';
import {
  isRedditKarmaBuilderTriggerNode,
  isRedditKarmaBuilderPosterNode,
  isRedditKarmaBuilderCommenterNode,
  isRedditKarmaBuilderModeratorNode,
} from './isRedditKarmaBuilder';

export const preventRedditKarmaCoreNodeDelete = (nodes: Node[] | AutomationCanvasNode[]) => {
  for (const node of nodes) {
    if (!isAutomationCanvasNode(node)) {
      continue;
    }

    if (
      isRedditKarmaBuilderTriggerNode(node) ||
      isRedditKarmaBuilderModeratorNode(node) ||
      isRedditKarmaBuilderCommenterNode(node) ||
      isRedditKarmaBuilderPosterNode(node)
    ) {
      return false; // prevent delete
    }
  }

  return true;
};
