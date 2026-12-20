import { Logger } from 'tslog';
import { Client, WorkflowContext } from '@upstash/workflow';
import { createWorkflow } from '@upstash/workflow/nextjs';

import { redis } from '@app/utils/redis';
import { getAppUrl } from '@app/constants/app';
import { redisKeys } from '@app/constants/redisKeys';
import {
  XPostToApiRequest,
  XPostToApiResponse,
  XPostExecutionPayload,
  xPostExecutionPayloadSchema,
} from './types';

const logger = new Logger({ name: 'x-reply-execution' });
const upstashWorkflowClient = new Client({ token: process.env.QSTASH_TOKEN });

const API_ENDPOINT = getAppUrl();

const MIN_X_POST_SPACING_SECONDS = 60;
const MAX_X_POST_SPACING_SECONDS = MIN_X_POST_SPACING_SECONDS * 5;
const X_LAST_POST_KEY_TTL_SECONDS = 24 * 60 * 60;
const X_WORKFLOW_LOCK_TTL_SECONDS = 10 * 60;
const LOCK_RETRY_DELAY_SECONDS = 360;

const X_REPLY_EXECUTION_WORKFLOW_URL = `${API_ENDPOINT}/api/app-workflows/x-reply-execution`;
const X_POST_TO_API_URL = `${API_ENDPOINT}/api/app-workflows/x-post-to-api`;

const RELEASE_WORKFLOW_LOCK_IF_OWNER_SCRIPT =
  "if redis.call('get', KEYS[1]) == ARGV[1] then " +
  "return redis.call('del', KEYS[1]) " +
  'else return 0 end';
const releaseWorkflowLockScript = redis.createScript(RELEASE_WORKFLOW_LOCK_IF_OWNER_SCRIPT);

const getRandomSpacingSeconds = () =>
  MIN_X_POST_SPACING_SECONDS +
  Math.floor(Math.random() * (MAX_X_POST_SPACING_SECONDS - MIN_X_POST_SPACING_SECONDS));

const getXLastPostTimeKey = (platformUserId: string) =>
  redisKeys.social.lastPostTime('x', platformUserId);

const parseLastPostTime = (lastPostTimeRaw: string | number | null) => {
  if (typeof lastPostTimeRaw === 'number') {
    return Number.isFinite(lastPostTimeRaw) ? Math.floor(lastPostTimeRaw) : null;
  }

  if (typeof lastPostTimeRaw === 'string') {
    const parsedLastPostTime = Number(lastPostTimeRaw);
    return Number.isFinite(parsedLastPostTime) ? Math.floor(parsedLastPostTime) : null;
  }

  return null;
};

const releaseWorkflowLockIfOwned = async ({
  lockOwnerToken,
  workflowLockKey,
}: {
  lockOwnerToken: string;
  workflowLockKey: string;
}) => {
  const deleteResult = await releaseWorkflowLockScript.eval([workflowLockKey], [lockOwnerToken]);

  return Number(deleteResult) === 1;
};

const xReplyExecutionHandler = async (context: WorkflowContext) => {
  /**
   * Step 1: Validate payload data
   */
  const validatedPayload = await context.run('Validate payload data', async () => {
    logger.info('Validating X reply workflow payload', {
      payload: context.requestPayload,
    });

    const validationResult = xPostExecutionPayloadSchema.safeParse(context.requestPayload);

    if (!validationResult.success) {
      logger.error('Invalid X reply workflow payload', {
        errors: validationResult.error.issues,
        data: context.requestPayload,
      });

      return {
        errors: validationResult.error.issues,
        data: null,
      };
    }

    const payload: XPostExecutionPayload = validationResult.data;

    return {
      data: payload,
      errors: null,
    };
  });

  if (validatedPayload.errors) {
    logger.error('Payload validation failed, cancelling workflow');
    await context.cancel();
    return;
  }

  if (!validatedPayload.data) {
    logger.error('No payload data available, cancelling workflow');
    await context.cancel();
    return;
  }

  const {
    content,
    projectId,
    workspaceId,
    platformUserId,
    replyToTweetId,
    testRun = false,
  } = validatedPayload.data;

  const workflowLockKey = redisKeys.social.xWorkflowLock(platformUserId);
  const lockOwnerToken = context.workflowRunId;
  let lockHeldByCurrentWorkflow = false;

  const releaseWorkflowLock = async ({ reason }: { reason: string }) => {
    if (!lockHeldByCurrentWorkflow) {
      return;
    }

    try {
      const lockReleased = await releaseWorkflowLockIfOwned({
        lockOwnerToken,
        workflowLockKey,
      });

      logger.info('Attempted to release X workflow lock', {
        reason,
        lockReleased,
        workflowLockKey,
        workflowRunId: context.workflowRunId,
      });
    } catch (error) {
      logger.error('Failed to release X workflow lock', {
        reason,
        workflowLockKey,
        workflowRunId: context.workflowRunId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    } finally {
      lockHeldByCurrentWorkflow = false;
    }
  };

  /**
   * Step 1b: Acquire workflow lock per platformUserId.
   *
   * Accepted edge case: if a failing run retries beyond the 10-minute lock TTL,
   * a queued run can acquire the lock and overlap briefly with the still-retrying run.
   */
  const workflowLockAcquired = await context.run('Acquire X workflow lock', async () => {
    const lockSetResult = await redis.set(workflowLockKey, lockOwnerToken, {
      ex: X_WORKFLOW_LOCK_TTL_SECONDS,
      nx: true,
    });

    return Boolean(lockSetResult);
  });

  if (!workflowLockAcquired) {
    /**
     * Another workflow is already running for this platformUserId.
     * Trigger a new workflow with delay, then cancel.
     * Trigger must come before cancel — cancel terminates execution.
     * We're accepting a small risk here (if in the edge case that trigger goes through and cancel fails. Not very likely, but possible.)
     * Making this work requires some careful orchestration, so we're going with the simpler solution for now.
     */
    logger.warn('X workflow lock contention, re-triggering then cancelling current run', {
      workflowLockKey,
      workflowRunId: context.workflowRunId,
      platformUserId,
    });

    await upstashWorkflowClient.trigger({
      body: {
        content,
        testRun,
        projectId,
        workspaceId,
        replyToTweetId,
        platformUserId,
      },
      retries: 3,
      delay: `${LOCK_RETRY_DELAY_SECONDS}s`,
      url: X_REPLY_EXECUTION_WORKFLOW_URL,
    });

    await context.cancel();
    return;
  }

  lockHeldByCurrentWorkflow = true;

  try {
    /**
     * Step 2: Handle test run mode
     */
    if (testRun) {
      await context.run('Test run mode', async () => {
        logger.info('Test run mode - skipping actual post', {
          content,
          replyToTweetId,
          platformUserId,
        });

        return {
          success: true,
          testRun: true,
          content,
          replyToTweetId,
        } as const;
      });

      await releaseWorkflowLock({ reason: 'test-run-cancel' });
      await context.cancel();
      return;
    }

    /**
     * Step 3: Enforce minimum spacing between X posts
     */
    const spacingResult = await context.run('Calculate X post spacing', async () => {
      const now = Math.floor(Date.now() / 1000);
      const lastPostTimeRaw = await redis.get<string | number>(getXLastPostTimeKey(platformUserId));
      const lastPostTime = parseLastPostTime(lastPostTimeRaw);
      const spacing = getRandomSpacingSeconds();

      if (lastPostTime === null) {
        return {
          waitSeconds: 0,
          lastPostTime: null,
          spacingSecondsUsed: spacing,
        };
      }

      const waitSeconds = Math.max(0, lastPostTime + spacing - now);

      return {
        waitSeconds,
        lastPostTime,
        spacingSecondsUsed: spacing,
      };
    });

    if (spacingResult.waitSeconds > 0) {
      logger.info('Waiting to enforce spacing between X posts', {
        platformUserId,
        waitSeconds: spacingResult.waitSeconds,
        lastPostTime: spacingResult.lastPostTime,
        spacingSecondsUsed: spacingResult.spacingSecondsUsed,
      });

      await context.sleep('Wait before posting to X', spacingResult.waitSeconds);
    }

    /**
     * Step 4: Post to X via internal endpoint.
     *
     * Accepted edge case continuation: if lock TTL overlap happens, this QStash flowControl
     * still enforces one X API call per platformUserId per 60 seconds.
     */
    const { body: rawPostResult } = await context.call<XPostToApiResponse>('Post to X endpoint', {
      body: {
        content,
        projectId,
        workspaceId,
        replyToTweetId,
        platformUserId,
      } satisfies XPostToApiRequest,
      flowControl: {
        rate: 1,
        period: '60s',
        key: `x-api-call-${platformUserId}`,
      },
      method: 'POST',
      url: X_POST_TO_API_URL,
    });

    const postResult: XPostToApiResponse =
      typeof rawPostResult === 'string' ? JSON.parse(rawPostResult) : rawPostResult;

    if (!postResult.success && postResult.doNotRetry) {
      logger.info('Cancelling workflow without retry for non-retryable X reply error', {
        error: postResult.error,
        platformUserId,
        replyToTweetId,
      });

      await releaseWorkflowLock({ reason: 'non-retryable-cancel' });
      await context.cancel();
      return;
    }

    if (!postResult.success) {
      const errorDetail =
        postResult.error ||
        `statusCode=${postResult.statusCode} body=${JSON.stringify(postResult)}`;

      throw new Error(`X post failed: ${errorDetail}`);
    }

    await context.run('Record X post time', async () => {
      await redis.set(getXLastPostTimeKey(platformUserId), Math.floor(Date.now() / 1000), {
        ex: X_LAST_POST_KEY_TTL_SECONDS,
      });

      return {
        readableNextPostTime: new Date(
          (Math.floor(Date.now() / 1000) + spacingResult.spacingSecondsUsed) * 1000
        ).toISOString(),
      };
    });

    await releaseWorkflowLock({ reason: 'success' });
  } catch (error) {
    // Do NOT release lock here — on retry, Upstash replays cached steps including
    // the lock acquisition (which returns `true` from cache). Releasing here would
    // let another workflow grab the lock before the retry runs, causing overlap.
    // Let the TTL (10 min) handle cleanup for error paths.
    throw error;
  }
};

export const xReplyExecutionWorkflow = createWorkflow(xReplyExecutionHandler);
