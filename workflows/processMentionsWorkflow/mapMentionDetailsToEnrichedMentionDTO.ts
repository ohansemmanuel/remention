import { addDays } from 'date-fns';
import { Timestamp } from 'firebase-admin/firestore';

import {
  Mention,
  MentionRelevance,
  EnrichedMentionDTO,
} from '@app/domains/Mention/Mention.types/Mention';
import { Keyword } from '@app/domains/Keyword/Keyword.types/Keyword';

export const mapMentionDetailsToEnrichedMentionDTO = ({
  result,
  keyword,
  relevance,
}: {
  result: Mention;
  keyword: Keyword;
  relevance: MentionRelevance;
}): EnrichedMentionDTO => ({
  ...result,
  relevance,
  keywordId: keyword.id,
  projectId: keyword.projectId,
  workspaceId: keyword.workspaceId,
  createdAt: Timestamp.now(),
  updatedAt: Timestamp.now(),
  ttl: Timestamp.fromDate(addDays(new Date(), 60)),
});
