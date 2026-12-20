import { Logger } from 'tslog';

import { assertNever } from '@app/utils/assertNever';
import { SocialTokenService } from '@app/domains/Social/Social.service';
import { SendRedditCommentJobPayload } from '@app/workflows/jobs/types';
import { RedditToken } from '@app/domains/Social/Social.types/SocialToken';
import { isFeatureEnabled, logFeatureDisabledOnce } from '@app/utils/features';

import { RedditService } from './Reddit';

const log = new Logger({ name: 'send-reddit-comment' });

const redditService = new RedditService();

type SendRedditCommentResult =
  | { type: 'success'; data: unknown }
  /**
   * The comment can never be sent as requested. Retrying would not help.
   */
  | {
      type: 'skipped';
      reason: 'no_access_token' | 'no_refresh_token' | 'feature_disabled' | 'dry_run';
    }
  /**
   * A transient failure. The caller should retry.
   */
  | { type: 'error'; message: string };

/**
 * Returns a valid access token for the user, refreshing (and saving) it when it has expired
 */
const getValidAccessToken = async (token: RedditToken) => {
  if (!token.expiresAt || Date.now() < token.expiresAt) {
    return { type: 'success', accessToken: token.accessToken } as const;
  }

  log.info('Reddit access token expired. Refreshing...');

  const refreshResult = await redditService.refreshUserAccessToken({
    refreshToken: token.refreshToken,
  });

  switch (refreshResult.type) {
    case 'success':
      await SocialTokenService.saveToken<RedditToken>({
        ...token,
        accessToken: refreshResult.data.accessToken,
        expiresAt: refreshResult.data.expiresAt,
      });

      return { type: 'success', accessToken: refreshResult.data.accessToken } as const;

    case 'error':
      return { type: 'error', message: `Failed to refresh token: ${refreshResult.error}` } as const;

    default:
      return assertNever(refreshResult);
  }
};

/**
 * Posts a Reddit comment as a connected account. Runs in the `send-reddit-comment` job,
 * enqueued by `RedditService.postComment`.
 */
export const sendRedditComment = async (
  payload: SendRedditCommentJobPayload
): Promise<SendRedditCommentResult> => {
  const { projectId, workspaceId, platformUserId, parentId, content, testRun } = payload;

  /**
   * The Reddit app keys build the API user agent and refresh expired user tokens
   */
  if (!isFeatureEnabled('redditApi')) {
    logFeatureDisabledOnce('redditApi');
    return { type: 'skipped', reason: 'feature_disabled' };
  }

  const token = await SocialTokenService.getToken<RedditToken>({
    projectId,
    workspaceId,
    platformUserId,
    platform: 'reddit',
  });

  if (!token) {
    log.error('No Reddit access token found. Please reauthenticate.', {
      projectId,
      workspaceId,
      platformUserId,
    });

    return { type: 'skipped', reason: 'no_access_token' };
  }

  if (!token.refreshToken) {
    log.error('No Reddit refresh token found. Please reauthenticate.', {
      projectId,
      workspaceId,
      platformUserId,
    });

    return { type: 'skipped', reason: 'no_refresh_token' };
  }

  const accessTokenResult = await getValidAccessToken(token);

  if (accessTokenResult.type === 'error') {
    return accessTokenResult;
  }

  if (testRun || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    log.info('Test run or emulator: skipping the Reddit API call', { parentId, projectId });
    return { type: 'skipped', reason: 'dry_run' };
  }

  const commentResult = await redditService.submitComment({
    content,
    parentId,
    accessToken: accessTokenResult.accessToken,
  });

  switch (commentResult.type) {
    case 'success':
      return commentResult;

    case 'error':
      log.error('Error sending Reddit comment', {
        status: commentResult.status,
        statusText: commentResult.statusText,
      });

      return {
        type: 'error',
        message: `Reddit API error ${commentResult.status}: ${commentResult.statusText}`,
      };

    default:
      return assertNever(commentResult);
  }
};
