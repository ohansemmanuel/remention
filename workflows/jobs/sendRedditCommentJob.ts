import { Logger } from 'tslog';
import { WorkflowContext } from '@upstash/workflow';
import { createWorkflow } from '@upstash/workflow/nextjs';

import { assertNever } from '@app/utils/assertNever';
import { sendRedditComment } from '@app/domains/Social/Social.service/sendRedditComment';

import { sendRedditCommentJobSchema } from './types';
import { validateJobPayload } from './validateJobPayload';

const log = new Logger({ name: 'send-reddit-comment-job' });

/**
 * Posts a queued Reddit comment (`RedditService.postComment`).
 * Transient failures throw, so QStash retries the step.
 */
export const sendRedditCommentJob = createWorkflow(async (context: WorkflowContext<unknown>) => {
  const payload = await validateJobPayload(
    'send-reddit-comment',
    sendRedditCommentJobSchema,
    context.requestPayload
  );

  if (!payload) {
    return;
  }

  await context.run('Send Reddit comment', async () => {
    const result = await sendRedditComment(payload);

    switch (result.type) {
      case 'success':
        return { type: result.type };

      case 'skipped':
        log.warn('Reddit comment skipped', { reason: result.reason });
        return { type: result.type, reason: result.reason };

      case 'error':
        throw new Error(result.message);

      default:
        return assertNever(result);
    }
  });
});
