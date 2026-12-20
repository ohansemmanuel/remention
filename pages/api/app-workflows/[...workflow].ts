import { serveMany } from '@upstash/workflow/nextjs';

import { blueskyPostWorkflow } from '@app/workflows/blueskyPostWorkflow';
import { emailDigestWorkflow } from '@app/workflows/emailDigestWorkflow';
import { xReplyExecutionWorkflow } from '@app/workflows/xReplyExecution';
import { notificationWorkflow } from '@app/workflows/notificationWorkflow';
import { createWorkflowApiHandler } from '@app/utils/createWorkflowApiHandler';
import { processMentionsWorkflow } from '@app/workflows/processMentionsWorkflow';
import { enrichRedditPostsWorkflow } from '@app/workflows/enrichRedditPostsWorkflow';
import { enrichMentionsBrightDataWorkflow } from '@app/workflows/enrichMentionsBrightDataWorkflow';

export const { POST: upstashPostHandler } = serveMany({
  'bluesky-post': blueskyPostWorkflow,
  'send-notification': notificationWorkflow,
  'email-digest': emailDigestWorkflow,
  'x-reply-execution': xReplyExecutionWorkflow,
  'process-mentions': processMentionsWorkflow,
  'enrich-reddit-posts': enrichRedditPostsWorkflow,
  'enrich-mentions-brightdata': enrichMentionsBrightDataWorkflow,
});

export default createWorkflowApiHandler(upstashPostHandler);
