import { TextSourceBlockStatDTO } from './TextSourceBlockStatDTO';

export type TextSourceBlockStat = Omit<TextSourceBlockStatDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
