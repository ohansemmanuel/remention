import { KeywordDTO } from './KeywordDTO';

export type Keyword = Omit<KeywordDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
