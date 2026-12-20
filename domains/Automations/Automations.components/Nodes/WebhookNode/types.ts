import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

export type WebhookData = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'webhook' } }
>['data'];
