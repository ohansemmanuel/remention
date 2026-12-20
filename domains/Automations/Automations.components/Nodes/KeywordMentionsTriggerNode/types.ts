import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

export type Relevance = 'high' | 'medium' | 'low';

// Support both single relevance (backwards compatibility) and multiple relevance selection
export type RelevanceSelection = Relevance | Relevance[];

export type KeywordMentionsTriggerData = Extract<
  AutomationCanvasNode,
  {
    type: 'trigger';
    data: {
      variant: 'keyword_mentions';
    };
  }
>['data'];
