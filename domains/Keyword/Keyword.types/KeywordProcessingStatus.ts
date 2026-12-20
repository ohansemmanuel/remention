import { Timestamp } from 'firebase-admin/firestore';
import { KeywordId } from '@app/domains/Keyword/Keyword.types/KeywordId';

export type KeywordProcessingStatusDTO = {
  id: KeywordId;
  createdAt: Timestamp;
  lastCompletedAt: Timestamp;
};

export type KeywordProcessingStatus = Omit<
  KeywordProcessingStatusDTO,
  'createdAt' | 'lastCompletedAt'
> & {
  createdAt: number;
  lastCompletedAt: number;
};
