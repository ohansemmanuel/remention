import { getCustomNanoId } from '@app/utils/getCustomNanoId';

import { AutomationCanvasNode } from '../Automation.types/AutomationCanvasNode';

export const getNewAutomationNodeId = (type: AutomationCanvasNode['type'] | 'edge') =>
  `${type}-${getCustomNanoId(25)}`;
