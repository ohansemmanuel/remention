import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

export type PostReplyData = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'post_reply' } }
>['data'];
