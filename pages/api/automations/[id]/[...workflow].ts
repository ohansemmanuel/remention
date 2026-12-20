import { serveMany } from '@upstash/workflow/nextjs';

import { createWorkflowApiHandler } from '@app/utils/createWorkflowApiHandler';
import { mentionTriggerWorkflow } from '@app/domains/Automations/Automation.workflows/mentionTriggerWorkflow';
import { redditKarmaBuilderWorkflow } from '@app/domains/Automations/Automation.workflows/redditKarmaBuilderWorkflow';

export const { POST: upstashPostHandler } = serveMany({
  workflow: mentionTriggerWorkflow,
  'reddit-karma-builder': redditKarmaBuilderWorkflow,
});

export default createWorkflowApiHandler(upstashPostHandler);
