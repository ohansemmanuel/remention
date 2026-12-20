import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

export type GuardrailData = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'guardrail' } }
>['data'];
