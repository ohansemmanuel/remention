import { Logger } from 'tslog';
import { subHours } from 'date-fns';
import { firestore } from 'firebase-admin';

import { normaliseUniqueURL } from '@app/utils/normaliseUniqueURL';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';

import { Mention, MentionPlatform } from '../Mention.types/Mention';
import { getFollowUpSearchWindowHours } from '../Mention.utils/mentionFetchSettings';

initializeFirebaseAdmin();

const log = new Logger({ name: 'filter-already-stored-mentions' });

/**
 * Margin added to the search window, for stored timestamps that moved a little
 * during enrichment (e.g. the platform's own post date)
 */
const MARGIN_HOURS = 24;

/**
 * Drops fetched mentions that are already stored for this keyword and platform
 * (matched by normalised URL), plus duplicates within the batch itself.
 *
 * Follow-up runs search a window that overlaps the previous run, so without this
 * the same post would be rated by AI, enriched and stored again. Only stored
 * mentions inside the search window are read (index: keywordId, platform,
 * timestamp). On a read error it keeps every mention, as before.
 */
export const filterAlreadyStoredMentions = async <T extends Pick<Mention, 'url'>>({
  mentions,
  keywordId,
  platform,
}: {
  mentions: T[];
  keywordId: KeywordId;
  platform: MentionPlatform;
}): Promise<T[]> => {
  const seenUrls = new Set<string>();

  const uniqueMentions = mentions.filter((mention) => {
    const url = normaliseUniqueURL(mention.url);

    if (seenUrls.has(url)) {
      return false;
    }

    seenUrls.add(url);
    return true;
  });

  if (uniqueMentions.length === 0) {
    return uniqueMentions;
  }

  const windowStart = subHours(
    new Date(),
    getFollowUpSearchWindowHours(platform) + MARGIN_HOURS
  ).getTime();

  try {
    const snapshot = await firestore()
      .collection('mentions')
      .where('keywordId', '==', keywordId)
      .where('platform', '==', platform)
      .where('timestamp', '>=', windowStart)
      .select('url')
      .get();

    const storedUrls = new Set(
      snapshot.docs.flatMap((doc) => {
        const url: unknown = doc.get('url');
        return typeof url === 'string' ? [normaliseUniqueURL(url)] : [];
      })
    );

    const newMentions = uniqueMentions.filter(
      (mention) => !storedUrls.has(normaliseUniqueURL(mention.url))
    );

    log.info('Filtered already-stored mentions', {
      keywordId,
      platform,
      fetched: mentions.length,
      alreadyStored: uniqueMentions.length - newMentions.length,
      duplicatesInBatch: mentions.length - uniqueMentions.length,
    });

    return newMentions;
  } catch (error) {
    log.error('Could not check for already-stored mentions; keeping all of them', {
      keywordId,
      platform,
      error,
    });

    return uniqueMentions;
  }
};
