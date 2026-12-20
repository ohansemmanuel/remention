import { Logger } from 'tslog';

import { redis } from '@app/utils/redis';
import { redisKeys } from '@app/constants/redisKeys';
import { getNumberEnv } from '@app/utils/getNumberEnv';
import { getSHA256Hash } from '@app/utils/getSHA256Hash';
import { normaliseUniqueURL } from '@app/utils/normaliseUniqueURL';

import { AutomationId } from '../Automation.types/AutomationId';

const log = new Logger({ name: 'filter-unseen-subreddit-posts' });

/**
 * How long a post stays marked as seen. Each poll looks at posts from the last
 * hour, so two hours covers every poll that can return the same post.
 */
const SEEN_POST_TTL_SECONDS = 2 * 60 * 60;

/**
 * Minutes between subreddit polls while the automation can still post
 * (`SUBREDDIT_POLL_INTERVAL_MINUTES`, default 30)
 */
export const getSubredditPollIntervalMinutes = () =>
  getNumberEnv('SUBREDDIT_POLL_INTERVAL_MINUTES', 30);

/**
 * Keeps only posts this automation hasn't handed to its per-post workflow yet.
 *
 * Polls run every 30 minutes and look at the last hour, so most posts show up
 * in two polls; without this each one would be rated and replied to twice.
 * Claims each post with Redis SET NX (2h TTL), so concurrent runs can't both
 * take it. If Redis fails the post is kept, as before.
 *
 * Call inside a workflow step (`context.run`), so a replayed step returns its
 * recorded result instead of claiming again.
 */
export const filterUnseenSubredditPosts = async <T extends { url: string }>(
  automationId: AutomationId,
  posts: T[]
): Promise<T[]> => {
  const claims = await Promise.all(
    posts.map(async (post) => {
      try {
        const urlHash = await getSHA256Hash(normaliseUniqueURL(post.url));
        const claimed = await redis.set(
          redisKeys.automation.seenSubredditPost(automationId, urlHash),
          1,
          { ex: SEEN_POST_TTL_SECONDS, nx: true }
        );

        return claimed !== null;
      } catch (error) {
        log.warn('Could not check whether a subreddit post was already seen; keeping it', {
          automationId,
          error,
        });

        return true;
      }
    })
  );

  const unseenPosts = posts.filter((_, index) => claims[index]);

  if (unseenPosts.length < posts.length) {
    log.info('Skipped subreddit posts already handled by an earlier poll', {
      automationId,
      skipped: posts.length - unseenPosts.length,
      remaining: unseenPosts.length,
    });
  }

  return unseenPosts;
};
