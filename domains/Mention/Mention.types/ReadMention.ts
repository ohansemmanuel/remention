import { ReadMentionDTO } from './ReadMentionDTO';

export type ReadMention = Omit<ReadMentionDTO, 'readAt'> & {
  readAt: number;
};
