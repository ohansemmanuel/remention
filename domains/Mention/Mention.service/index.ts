import pAll from 'p-all';
import { firestore } from 'firebase-admin';
import { endOfDay, startOfDay, subDays } from 'date-fns';

import { exa } from '@app/utils/exa';
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';
import { KeywordService } from '@app/domains/Keyword/Keyword.service';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';
import { initializeFirebaseAdmin } from '@app/utils/initializeFirebaseAdmin';
import { WorkspaceId } from '@app/domains/Workspace/Workspace.types/WorkspaceId';
import {
  Mention,
  MentionCursor,
  MentionPlatform,
  MentionRelevance,
  EnrichedMentionDTO,
} from '../Mention.types/Mention';
import { Label } from '@app/domains/Label/Label.types/Label';
import { LabelService } from '@app/domains/Label/Label.service';
import { ReadMentionDTO } from '../Mention.types/ReadMentionDTO';
import { mapMentionDtoToEnrichedMention } from '../Mention.utils/mapMentionDtoToEnrichedMention';

import { PLATFORM_DOMAINS } from './constant';
import { CreatedMention, onMentionsCreated } from './onMentionsCreated';

initializeFirebaseAdmin();

/**
 * Platforms with Exa limited search and content capabilities.
 * We use simple search for these platforms.
 * Exa does not return as much results with search and content for these.
 * The same goes for all meta products. (To be updated in the future)
 */
const PLATFORMS_WITH_LIMITED_EXA_SEARCH_AND_CONTENT_CAPABILITIES: Record<MentionPlatform, boolean> =
  {
    x: false,
    bsky: false,
    tiktok: true, //
    reddit: false,
    threads: false,
    linkedin: false,
    facebook: true, //
    instagram: true, //
    youtube: false,
  } as const;

type GetMentionsParams = {
  projectId: ProjectId;
  platform: MentionPlatform;
  keywordIds?: KeywordId[];
  relevance: 'latest' | 'most relevant';
  ratings: MentionRelevance['rating'][];
  limit: number;
  cursor?: MentionCursor;
  readStatus?: 'all' | 'read' | 'unread';
  labelIds?: string[];
  startDate?: string;
  endDate?: string;
};

const removeMetadata = (text: string): string => {
  const createdAtIndex = text.indexOf('| created_at');
  if (createdAtIndex === -1) return text;
  return text.substring(0, createdAtIndex).trim();
};

const isProfileTweet = (text: string): boolean =>
  text.includes('| profile_url:') && text.includes('| followers_count:');

export class MentionService {
  private static db = firestore();
  private static mentionsCollection = this.db.collection('mentions');
  private static readMentionsCollection = this.db.collection('read_mentions');
  private static processingStatusCollection = this.db.collection('keyword_processing_status');

  private static cleanupRawMentionText({
    text,
    platform,
    title,
  }: {
    text: string;
    platform: MentionPlatform;
    title: string;
  }) {
    if (!text) {
      return '';
    }

    switch (platform) {
      case 'x':
        return removeMetadata(text);

      /** Meta products */
      case 'facebook':
      case 'threads':
        /**
         * For now, we'll just return the title as the text.
         * The text for these are mumbled and not very useful.
         */
        return title;

      default:
        return text;
    }
  }

  /**
   * Get a single mention by keywordId (optional) and id or url
   * If keywordId is provided, the search will be constrained to that keyword; otherwise it searches by url/id globally.
   */
  public static async getMentionByKeywordIdAndIdOrUrl({
    idOrUrl,
    keywordId,
  }: {
    idOrUrl: string;
    keywordId?: string;
  }) {
    const cached = await wrapRedis(
      redisKeys.mentions.byKeywordIdOrUrl(idOrUrl, keywordId),
      async () => {
        let query = this
          .mentionsCollection as FirebaseFirestore.Query<FirebaseFirestore.DocumentData>;

        const isUrl = idOrUrl.includes('://') || idOrUrl.startsWith('http');

        if (isUrl) {
          query = query.where('url', '==', idOrUrl);
        } else {
          query = query.where('id', '==', idOrUrl);
        }

        if (keywordId) {
          query = query.where('keywordId', '==', keywordId);
        }

        const snapshot = await query.limit(1).get();

        if (snapshot.empty) {
          return { data: null as EnrichedMentionDTO | null };
        }

        const dto = snapshot.docs[0].data() as EnrichedMentionDTO;
        return { data: dto };
      },
      {
        expireIn: 30 * 60, // 30 minutes
        skipCacheIfEmpty: 'data',
      }
    );

    if (!cached.data) {
      return { type: 'mention_not_found' } as const;
    }

    return { type: 'success', data: cached.data } as const;
  }

  private static filterRawMentions(
    result: { text: string | null; title: string | null },
    platform: MentionPlatform
  ) {
    if (!result.text) {
      return true;
    }

    switch (platform) {
      case 'x': {
        /**
         * Remove profile tweets
         */
        if (isProfileTweet(result.text)) {
          return false;
        }

        return true;
      }

      default:
        return true;
    }
  }

  private static shouldReturnText(platform: MentionPlatform) {
    switch (platform) {
      case 'reddit':
        /**
         * For now, the Reddit search returns a lot more results when text is disabled.
         * Let's favour more results for now.
         */
        return false;

      case 'threads':
      case 'facebook':
        /**
         * Threads and FB "text" result is not very useful.
         * It's mumbled and not very useful.
         * @see https://share.cleanshot.com/CGfMhJgN
         * I've shared with the Exa team.
         */
        return false;

      default:
        return true;
    }
  }

  private static getFormattedTitle(result: {
    title: string | null;
    url: string;
    text: string | null;
    platform: MentionPlatform;
  }) {
    if (result.title) {
      return result.title;
    }

    if (PLATFORMS_WITH_LIMITED_EXA_SEARCH_AND_CONTENT_CAPABILITIES[result.platform]) {
      /**
       * No text present for platforms with limited search and content capabilities.
       * i.e., when fetched with Exa's simple search.
       */
      return `${result.url.slice(0, 60)}...`;
    }

    if (result.text) {
      return `${result.text.slice(0, 60)}...`;
    }

    return `${result.url.slice(0, 60)}...`;
  }

  private static getExaOptimisedValue(value: string, platform: MentionPlatform) {
    if (platform === 'linkedin') {
      return `Here's a post about ${value}:`;
    }

    return value;
  }

  private static getSearchQuery(keyword: Keyword, platform: MentionPlatform) {
    return keyword.query || this.getExaOptimisedValue(keyword.value, platform);
  }

  private static async getMentionsFromExa(
    keywords: Keyword[],
    platform: MentionPlatform,
    maxResultsPerKeyword: number
  ) {
    const now = new Date();
    const thirtyDaysAgo = subDays(now, 30);

    const tasks = keywords.map((keyword) => async () => {
      const searchQuery = this.getSearchQuery(keyword, platform);

      const exaSearchResponse = await wrapRedis(
        redisKeys.exa.mentions(platform, keyword.value),
        async () => {
          const response = await exa.searchAndContents(searchQuery, {
            type: 'auto',
            numResults: maxResultsPerKeyword,
            includeDomains: PLATFORM_DOMAINS[platform],
            endPublishedDate: endOfDay(now).toISOString(),
            ...(this.shouldReturnText(platform) ? { text: true } : {}),
            startPublishedDate: startOfDay(thirtyDaysAgo).toISOString(),
          });

          return response;
        },
        {
          expireIn: 24 * 60 * 60, // 24 hours
          skipCacheIfEmpty: 'results',
        }
      );

      return exaSearchResponse.results
        .filter((result) => this.filterRawMentions(result, platform))
        .map(
          (result): Mention => ({
            platform,
            id: result.id,
            url: result.url,
            keyword: keyword.value,
            title: result.title || '',
            author: result.author || 'Unknown',
            text: this.cleanupRawMentionText({
              platform,
              text: result.text || '',
              title: result.title || '',
            }),
            timestamp: result.publishedDate ? new Date(result.publishedDate).getTime() : null,
          })
        )
        .sort((a, b) => {
          if (!a.timestamp || !b.timestamp) return 0;
          return b.timestamp - a.timestamp;
        });
    });

    const keywordMentions = await pAll(tasks, { concurrency: 5 });
    return keywordMentions.flat();
  }

  public static async markMentionAsRead({
    url,
    projectId,
    workspaceId,
  }: {
    url: string;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
  }) {
    // Update the mention document in mentionsCollection
    const mentionSnapshot = await this.mentionsCollection
      .where('url', '==', url)
      .where('projectId', '==', projectId)
      .get();

    const tasks = mentionSnapshot.docs.map((doc) => async () => {
      await doc.ref.update({
        isRead: true,
        updatedAt: firestore.Timestamp.now(),
      });
    });

    await pAll(tasks, { concurrency: 5 });

    /**
     * Also update read mentions collection.
     */
    const dto: Omit<ReadMentionDTO, 'id'> = {
      url,
      projectId,
      workspaceId,
      readAt: firestore.Timestamp.now(),
    };

    await this.readMentionsCollection.add(dto);
  }

  public static async markMentionAsUnread({
    url,
    projectId,
  }: {
    url: string;
    projectId: ProjectId;
    workspaceId: WorkspaceId;
  }) {
    // Update the mention document in mentionsCollection
    const mentionSnapshot = await this.mentionsCollection
      .where('url', '==', url)
      .where('projectId', '==', projectId)
      .get();

    const tasks = mentionSnapshot.docs.map((doc) => async () => {
      await doc.ref.update({
        isRead: false,
        updatedAt: firestore.Timestamp.now(),
      });
    });

    await pAll(tasks, { concurrency: 5 });

    await this.readMentionsCollection
      .where('url', '==', url)
      .where('projectId', '==', projectId)
      .get()
      .then((querySnapshot) => {
        querySnapshot.docs.forEach((doc) => {
          doc.ref.delete();
        });
      });
  }

  /**
   * Calculate the number of disjunctions for a Firestore query
   */
  private static calculateDisjunctions(
    keywordCount: number,
    ratingsCount: number,
    labelCount?: number
  ): number {
    let disjunctions = keywordCount;

    if (ratingsCount > 0) {
      disjunctions *= ratingsCount;
    }

    if (labelCount && labelCount > 0) {
      disjunctions *= labelCount;
    }

    return disjunctions;
  }

  /**
   * Calculate optimal batch size for keywords to stay under disjunction limit
   */
  private static calculateOptimalKeywordBatchSize(
    ratingsCount: number,
    labelCount?: number
  ): number {
    const maxDisjunctions = 30;
    let otherMultipliers = ratingsCount > 0 ? ratingsCount : 1;

    if (labelCount && labelCount > 0) {
      otherMultipliers *= labelCount;
    }

    return Math.floor(maxDisjunctions / otherMultipliers);
  }

  /**
   * Create deterministic keyword batches for consistent pagination
   */
  private static createKeywordBatches(keywords: Keyword[], batchSize: number): Keyword[][] {
    // Always sort keywords by ID for consistent batching across requests
    const sortedKeywords = [...keywords].sort((a, b) => a.id.localeCompare(b.id));
    const batches = [];

    for (let i = 0; i < sortedKeywords.length; i += batchSize) {
      batches.push(sortedKeywords.slice(i, i + batchSize));
    }

    return batches;
  }

  /**
   * Build a Firestore query with the given parameters
   */
  private static buildMentionsQuery(
    params: GetMentionsParams & { keywords: Keyword[] }
  ): FirebaseFirestore.Query {
    const {
      keywords,
      platform,
      ratings,
      readStatus,
      labelIds,
      startDate,
      endDate,
      relevance,
      cursor,
    } = params;

    let query = this.db
      .collection('mentions')
      .where('platform', '==', platform)
      .where(
        'keywordId',
        'in',
        keywords.map((k) => k.id)
      );

    if (ratings.length > 0) {
      query = query.where('relevance.rating', 'in', ratings);
    }

    if (readStatus === 'read') {
      query = query.where('isRead', '==', true);
    } else if (readStatus === 'unread') {
      query = query.where('isRead', '==', false);
    }

    if (labelIds && labelIds.length > 0) {
      query = query.where('labelIds', 'array-contains-any', labelIds);
    }

    if (startDate) {
      query = query.where('createdAt', '>=', firestore.Timestamp.fromDate(new Date(startDate)));
    }

    if (endDate) {
      query = query.where(
        'createdAt',
        '<=',
        firestore.Timestamp.fromDate(endOfDay(new Date(endDate)))
      );
    }

    // Add ordering and cursor logic
    const isDateRangeFilter = startDate || endDate;

    if (relevance === 'latest' || isDateRangeFilter) {
      const orderByField = isDateRangeFilter ? 'createdAt' : 'timestamp';
      query = query.orderBy(orderByField, 'desc').orderBy('id');

      if (cursor?.timestamp && !isDateRangeFilter) {
        query = query.startAfter(cursor.timestamp, cursor.id);
      } else if (cursor?.createdAt && isDateRangeFilter) {
        query = query.startAfter(firestore.Timestamp.fromMillis(cursor.createdAt), cursor.id);
      }
    } else {
      query = query
        .orderBy('relevance.ratingScore', 'desc')
        .orderBy('timestamp', 'desc')
        .orderBy('id');

      if (cursor?.ratingScore) {
        query = query.startAfter(cursor.ratingScore, cursor.timestamp, cursor.id);
      }
    }

    return query;
  }

  /**
   * Execute a batched query when disjunctions exceed Firestore limits
   */
  private static async executeBatchedMentionsQuery(
    params: GetMentionsParams,
    finalKeywords: Keyword[]
  ) {
    const ratingsCount = params.ratings.length;
    const labelCount = params.labelIds?.length || 0;

    const batchSize = this.calculateOptimalKeywordBatchSize(ratingsCount, labelCount);
    const batches = this.createKeywordBatches(finalKeywords, batchSize);

    const allResults: EnrichedMentionDTO[] = [];
    let hasNextPage = false;
    let nextCursor: MentionCursor | undefined;

    // Execute batches sequentially to maintain consistent ordering
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];

      // For first batch with cursor, use the cursor; for others, start fresh
      const batchParams = {
        ...params,
        keywords: batch,
        // Only apply cursor to first batch if this is a continuation request
        ...(batchIndex === 0 ? {} : { cursor: undefined }),
      };

      const query = this.buildMentionsQuery(batchParams);
      const remainingLimit = params.limit - allResults.length;

      if (remainingLimit <= 0) break;

      const snapshot = await query.limit(remainingLimit + 1).get(); // +1 to check for next page

      const batchResults = snapshot.docs
        .slice(0, remainingLimit)
        .map((doc) => doc.data() as EnrichedMentionDTO);

      allResults.push(...batchResults);

      // Check if there are more results (either in this batch or remaining batches)
      if (snapshot.docs.length > remainingLimit || batchIndex < batches.length - 1) {
        hasNextPage = true;
        const lastResult = allResults[allResults.length - 1];
        if (lastResult && lastResult.timestamp && lastResult.relevance?.ratingScore) {
          nextCursor = {
            id: lastResult.id,
            timestamp: lastResult.timestamp,
            ratingScore: lastResult.relevance.ratingScore,
            ...(lastResult.createdAt && {
              createdAt:
                typeof lastResult.createdAt === 'number'
                  ? lastResult.createdAt
                  : lastResult.createdAt.toMillis(),
            }),
          };
        }
        break;
      }
    }

    // Sort all results to maintain consistent ordering across batches
    const sortedResults = this.sortMentionResults(allResults, params);

    return {
      type: 'success' as const,
      data: sortedResults,
      cursor: nextCursor,
      hasNextPage,
    };
  }

  /**
   * Sort mention results based on the query parameters
   */
  private static sortMentionResults(
    results: EnrichedMentionDTO[],
    params: GetMentionsParams
  ): EnrichedMentionDTO[] {
    const { relevance, startDate, endDate } = params;
    const isDateRangeFilter = startDate || endDate;

    return results.sort((a, b) => {
      if (relevance === 'latest' || isDateRangeFilter) {
        const orderByField = isDateRangeFilter ? 'createdAt' : 'timestamp';
        let aValue: number;
        let bValue: number;

        if (isDateRangeFilter) {
          // createdAt is a Timestamp, convert to milliseconds for comparison
          aValue = a.createdAt
            ? typeof a.createdAt === 'number'
              ? a.createdAt
              : a.createdAt.toMillis()
            : 0;
          bValue = b.createdAt
            ? typeof b.createdAt === 'number'
              ? b.createdAt
              : b.createdAt.toMillis()
            : 0;
        } else {
          aValue = a.timestamp || 0;
          bValue = b.timestamp || 0;
        }

        if (aValue !== bValue) {
          return bValue - aValue; // desc order
        }
        return a.id.localeCompare(b.id);
      } else {
        // Sort by relevance score
        const aScore = a.relevance?.ratingScore || 0;
        const bScore = b.relevance?.ratingScore || 0;

        if (aScore !== bScore) {
          return bScore - aScore; // desc order
        }

        const aTimestamp = a.timestamp || 0;
        const bTimestamp = b.timestamp || 0;
        if (aTimestamp !== bTimestamp) {
          return bTimestamp - aTimestamp; // desc order
        }

        return a.id.localeCompare(b.id);
      }
    });
  }

  public static async getMentions({
    limit,
    cursor,
    platform,
    ratings,
    endDate,
    labelIds,
    relevance,
    projectId,
    startDate,
    keywordIds,
    readStatus = 'all',
  }: GetMentionsParams) {
    const keywords = await KeywordService.getProjectKeywords(projectId);

    if (keywords.length === 0) {
      return { type: 'no_keywords' } as const;
    }

    const activeKeywords = keywords.filter((k) => k.status === 'active');
    const keywordValues = activeKeywords.map((k) => k.value);

    if (keywordValues.length === 0) {
      return { type: 'no_active_keywords' } as const;
    }

    let finalKeywords = activeKeywords;

    if (keywordIds) {
      finalKeywords = finalKeywords.filter((k) => keywordIds.includes(k.id));
    }

    if (finalKeywords.length === 0) {
      return { type: 'no_active_keywords' } as const;
    }

    try {
      // Calculate disjunctions to check if we need batching
      const disjunctions = this.calculateDisjunctions(
        finalKeywords.length,
        ratings.length,
        labelIds?.length
      );

      // If disjunctions exceed Firestore limit, use batched approach
      if (disjunctions > 30) {
        const batchedResult = await this.executeBatchedMentionsQuery(
          {
            projectId,
            platform,
            keywordIds,
            relevance,
            ratings,
            limit,
            cursor,
            readStatus,
            labelIds,
            startDate,
            endDate,
          },
          finalKeywords
        );

        // Populate labels and return
        const mentionsWithLabels = await this.populateMentionLabels(
          batchedResult.data.map(mapMentionDtoToEnrichedMention),
          projectId
        );

        return {
          ...batchedResult,
          data: mentionsWithLabels,
        };
      }

      // Original single-query path when disjunctions <= 30
      const query = this.buildMentionsQuery({
        limit,
        cursor,
        ratings,
        endDate,
        labelIds,
        platform,
        relevance,
        projectId,
        keywordIds,
        readStatus,
        startDate,
        keywords: finalKeywords,
      });

      const snapshot = await query.limit(limit).get();

      const mentions = snapshot.docs.map((doc) => {
        const data = doc.data() as EnrichedMentionDTO;
        return mapMentionDtoToEnrichedMention(data);
      });

      // Populate labels for all mentions
      const mentionsWithLabels = await this.populateMentionLabels(mentions, projectId);

      // Get the last item for cursor
      const lastItem = mentionsWithLabels[mentionsWithLabels.length - 1];
      const hasNextPage = mentionsWithLabels.length === limit;
      const nextCursor =
        lastItem && hasNextPage
          ? {
              id: lastItem.id,
              timestamp: lastItem.timestamp,
              createdAt: lastItem.createdAt,
              ratingScore: lastItem.relevance.ratingScore,
            }
          : undefined;

      return {
        type: 'success',
        data: mentionsWithLabels,
        cursor: nextCursor,
        hasNextPage,
      } as const;
    } catch (error) {
      console.error('Error fetching mentions:', error);

      if (error instanceof Error) {
        return { type: 'error', error: error.message } as const;
      }

      return { type: 'error', error: 'Unknown error' } as const;
    }
  }

  public static getPlatformDomains(platform: MentionPlatform) {
    return PLATFORM_DOMAINS[platform];
  }

  /**
   * Batch create multiple mentions, then run their side effects (`onMentionsCreated`):
   * event analytics, matching automations and notifications
   * @param mentions - Array of mentions to create
   * @returns Success status
   */
  public static async batchCreateMentions(mentions: EnrichedMentionDTO[]) {
    if (mentions.length === 0) {
      return { type: 'success', count: 0 } as const;
    }

    const batch = this.db.batch();

    const createdMentions: CreatedMention[] = mentions.map((mention) => {
      const mentionRef = this.mentionsCollection.doc();
      batch.set(mentionRef, mention);

      return { id: mentionRef.id, mention };
    });

    await batch.commit();

    await onMentionsCreated(createdMentions);

    return { type: 'success', count: mentions.length } as const;
  }

  /**
   * Populate label data for mentions
   * @param mentions - Array of mentions with labelIds
   * @param projectId - The project ID to fetch labels for
   * @returns Mentions with populated label data
   */
  public static async populateMentionLabels<T extends { labelIds?: string[] }>(
    mentions: T[],
    projectId: ProjectId
  ): Promise<(T & { labels: Label[] })[]> {
    if (mentions.length === 0) {
      return mentions.map((mention) => ({ ...mention, labels: [] }));
    }

    // Collect all unique label IDs from all mentions in a single pass
    const allLabelIds = new Set<string>();

    mentions.forEach((mention) => {
      if (mention.labelIds) {
        mention.labelIds.forEach((labelId) => allLabelIds.add(labelId));
      }
    });

    if (allLabelIds.size === 0) {
      return mentions.map((mention) => ({ ...mention, labels: [] }));
    }

    // Fetch all labels in one query
    const labels = await LabelService.getLabelsByProjectId(projectId);
    const labelMap = new Map(labels.map((label) => [label.id, label]));

    // Attach populated labels to each mention in a single pass
    return mentions.map((mention) => {
      const mentionLabels = (mention.labelIds || [])
        .map((labelId) => labelMap.get(labelId))
        .filter((label): label is Label => !!label);
      return { ...mention, labels: mentionLabels };
    });
  }

  /**
   * Get all mentions by url and projectId
   */
  public static async getMentionsByUrlAndProjectId(url: string, projectId: string) {
    const snapshot = await this.mentionsCollection
      .where('url', '==', url)
      .where('projectId', '==', projectId)
      .get();
    return snapshot.docs.map((doc) => doc.data() as EnrichedMentionDTO);
  }

  /**
   * Add a label to all mentions matching url and projectId
   */
  public static async addLabelToMentionsByUrlAndProjectId({
    url,
    labelId,
    projectId,
  }: {
    url: string;
    labelId: string;
    projectId: string;
  }) {
    const snapshot = await this.mentionsCollection
      .where('url', '==', url)
      .where('projectId', '==', projectId)
      .get();

    if (snapshot.empty) {
      return { type: 'mention_not_found', message: 'Mention not found' } as const;
    }

    let alreadyExists = false;

    const batch = this.db.batch();

    snapshot.docs.forEach((doc) => {
      const data = doc.data() as EnrichedMentionDTO;
      const labelIds = data.labelIds || [];
      if (labelIds.includes(labelId)) {
        alreadyExists = true;
      } else {
        batch.update(doc.ref, {
          labelIds: firestore.FieldValue.arrayUnion(labelId),
          updatedAt: firestore.Timestamp.now(),
        });
      }
    });

    if (alreadyExists && snapshot.size === 1) {
      return {
        type: 'label_already_exists',
        message: 'Label already exists on this mention',
      } as const;
    }
    await batch.commit();
    return { type: 'success', data: { labelId } } as const;
  }

  /**
   * Add multiple labels to all mentions matching url and projectId
   */
  public static async addMultipleLabelsToMentionsByUrlAndProjectId({
    url,
    labelIds,
    projectId,
  }: {
    url: string;
    labelIds: string[];
    projectId: string;
  }) {
    const snapshot = await this.mentionsCollection
      .where('url', '==', url)
      .where('projectId', '==', projectId)
      .get();

    if (snapshot.empty) {
      return { type: 'mention_not_found', message: 'Mention not found' } as const;
    }

    const allLabelsAlreadyExist = snapshot.docs.every((doc) => {
      const data = doc.data() as EnrichedMentionDTO;
      const existingLabelIds = data.labelIds || [];
      return labelIds.every((labelId) => existingLabelIds.includes(labelId));
    });

    if (allLabelsAlreadyExist) {
      return {
        type: 'labels_already_exist',
        message: 'All labels already exist on this mention',
      } as const;
    }

    const batch = this.db.batch();

    snapshot.docs.forEach((doc) => {
      const data = doc.data() as EnrichedMentionDTO;
      const existingLabelIds = data.labelIds || [];
      const newLabelIds = labelIds.filter((labelId) => !existingLabelIds.includes(labelId));

      if (newLabelIds.length > 0) {
        batch.update(doc.ref, {
          labelIds: firestore.FieldValue.arrayUnion(...newLabelIds),
          updatedAt: firestore.Timestamp.now(),
        });
      }
    });

    await batch.commit();
    return { type: 'success', data: { labelIds } } as const;
  }

  /**
   * Remove a label from all mentions matching url and projectId
   */
  public static async removeLabelFromMentionsByUrlAndProjectId({
    url,
    labelId,
    projectId,
  }: {
    url: string;
    labelId: string;
    projectId: string;
  }) {
    const snapshot = await this.mentionsCollection
      .where('url', '==', url)
      .where('projectId', '==', projectId)
      .get();

    if (snapshot.empty) {
      return { type: 'mention_not_found', message: 'Mention not found' } as const;
    }

    let labelFound = false;
    const batch = this.db.batch();

    snapshot.docs.forEach((doc) => {
      const data = doc.data() as EnrichedMentionDTO;
      const labelIds = data.labelIds || [];
      if (labelIds.includes(labelId)) {
        labelFound = true;
        const updatedLabelIds = labelIds.filter((id) => id !== labelId);
        batch.update(doc.ref, {
          labelIds: updatedLabelIds,
          updatedAt: firestore.Timestamp.now(),
        });
      }
    });

    if (!labelFound) {
      return { type: 'label_not_found', message: 'Label not found on this mention' } as const;
    }

    await batch.commit();
    return { type: 'success', data: { labelId } } as const;
  }

  /**
   * Remove multiple labels from all mentions matching url and projectId
   */
  public static async removeMultipleLabelsFromMentionsByUrlAndProjectId({
    url,
    labelIds,
    projectId,
  }: {
    url: string;
    labelIds: string[];
    projectId: string;
  }) {
    const snapshot = await this.mentionsCollection
      .where('url', '==', url)
      .where('projectId', '==', projectId)
      .get();

    if (snapshot.empty) {
      return { type: 'mention_not_found', message: 'Mention not found' } as const;
    }

    const labelsToRemove = new Set(labelIds);
    let anyLabelFound = false;
    const batch = this.db.batch();

    snapshot.docs.forEach((doc) => {
      const data = doc.data() as EnrichedMentionDTO;
      const existingLabelIds = data.labelIds || [];
      const labelsFoundOnMention = existingLabelIds.filter((id) => labelsToRemove.has(id));

      if (labelsFoundOnMention.length > 0) {
        anyLabelFound = true;
        const updatedLabelIds = existingLabelIds.filter((id) => !labelsToRemove.has(id));
        batch.update(doc.ref, {
          labelIds: updatedLabelIds,
          updatedAt: firestore.Timestamp.now(),
        });
      }
    });

    if (!anyLabelFound) {
      return {
        type: 'labels_not_found',
        message: 'None of the specified labels were found on this mention',
      } as const;
    }

    await batch.commit();
    return { type: 'success', data: { labelIds } } as const;
  }
}
