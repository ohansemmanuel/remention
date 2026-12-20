import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';
import { SupportedMessagingIntegrationProvider } from '@app/domains/Integration/Integration.types/IntegrationProvider';

export type GetNotifiedData = Extract<
  AutomationCanvasNode,
  { type: 'action'; data: { variant: 'get_notified' } }
>['data'];

export type SupportedMessagingPlatform = SupportedMessagingIntegrationProvider;
