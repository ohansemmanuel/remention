import { WebSourceLinkStatDTO } from './WebSourceLinkStatDTO';

export type WebSourceLinkStat = Omit<WebSourceLinkStatDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
