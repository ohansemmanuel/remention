import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

export type GenerateOrModifyTextData = Extract<
  AutomationCanvasNode,
  {
    type: 'action';
    data: {
      variant: 'generate_or_modify_text';
    };
  }
>['data'];
