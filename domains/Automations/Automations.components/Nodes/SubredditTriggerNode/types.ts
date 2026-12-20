import { AutomationCanvasNode } from '@app/domains/Automations/Automation.types/AutomationCanvasNode';

export type SubredditTriggerData = Extract<
  AutomationCanvasNode,
  {
    type: 'trigger';
    data: {
      variant: 'new_subreddit_post';
    };
  }
>['data'];
