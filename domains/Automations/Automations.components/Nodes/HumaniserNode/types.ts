import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

export type HumaniserData = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'humaniser' } }
>['data'];
