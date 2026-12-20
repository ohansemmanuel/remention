import axios from 'axios';
import { getAuth } from 'firebase/auth';
import { QUERY_KEYS } from '@app/constants/queryKeys';
import { ProjectId } from '@app/domains/Project/Project.types/ProjectId';

import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';
import {
  EnrichedMention,
  MentionCursor,
  MentionPlatform,
  MentionRelevance,
} from '../Mention.types/Mention';

type GetMentionsParams = {
  projectId: ProjectId;
  platform: MentionPlatform;
  relevance: 'latest' | 'most relevant';
  ratings: MentionRelevance['rating'][];
  keywordIds?: KeywordId[];
  cursor?: MentionCursor;
  limit?: number;
  readStatus?: 'all' | 'read' | 'unread';
  labelIds?: string[];
  startDate?: string;
  endDate?: string;
};

type GetMentionsSuccess = {
  type: 'success';
  data: EnrichedMention[];
  hasNextPage: boolean;
  cursor?: MentionCursor;
};

type GetMentionsError =
  | { type: 'no_keywords'; msg: string }
  | { type: 'no_active_keywords'; msg: string }
  | { type: 'platform_unavailable'; msg: string }
  | {
      type: 'subscription_expired';
      reason: 'trial_ended' | 'expired' | 'past_due' | 'cancelled' | 'unpaid';
      msg: string;
    };

type GetMentionsResponse = GetMentionsSuccess | GetMentionsError;

export const getMentions = async ({
  projectId,
  platform,
  relevance,
  keywordIds,
  ratings,
  cursor,
  limit,
  readStatus,
  labelIds,
  startDate,
  endDate,
}: GetMentionsParams): Promise<GetMentionsResponse> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  try {
    const response = await axios.post<GetMentionsSuccess>(
      '/api/project/mentions',
      {
        projectId,
        platform,
        relevance,
        keywordIds,
        cursor,
        limit,
        ratings,
        readStatus,
        labelIds,
        startDate,
        endDate,
      },
      {
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      }
    );

    /**
     * TODO: This is a temporary fix to ensure unique mentions.
     * We should not filter mentions here, but rather in the backend.
     * Still being investigated, but this stops the bleeding for now.
     */
    const { data, ...rest } = response.data;

    const seenUrls = new Set<string>();

    const uniqueData: EnrichedMention[] = [];

    for (const mention of data) {
      if (!seenUrls.has(mention.url)) {
        seenUrls.add(mention.url);
        uniqueData.push(mention);
      }
    }

    return { ...rest, data: uniqueData };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const errorData = error.response?.data as GetMentionsError;

      switch (errorData?.type) {
        case 'no_keywords':
          return { type: 'no_keywords', msg: 'No keywords found for your project' };

        case 'no_active_keywords':
          return {
            type: 'no_active_keywords',
            msg: 'No active keywords found for your project',
          };

        case 'platform_unavailable':
          return { type: 'platform_unavailable', msg: errorData.msg };

        case 'subscription_expired':
          return {
            type: 'subscription_expired',
            reason: errorData.reason,
            msg: errorData.msg,
          };

        default:
          throw error;
      }
    }

    throw error;
  }
};

type Options = Parameters<typeof getMentions>;

export const getMentionsQueryKey = (options: Options) =>
  [QUERY_KEYS.PROJECT_MENTIONS, ...(options || [])] as const;
