import { MentionRelevance } from '@app/domains/Mention/Mention.types/Mention';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';

export const DEFAULT_MENTIONS_FILTERS = {
  keywords: [] as KeywordId[],
  ratings: ['high', 'medium'] as MentionRelevance['rating'][],
  relevance: 'latest' as const,
  readStatus: 'all' as const,
  labels: [] as string[],
  startDate: null as Date | null,
  endDate: null as Date | null,
};
