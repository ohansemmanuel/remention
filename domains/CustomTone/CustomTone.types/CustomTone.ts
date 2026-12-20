import { CustomToneDTO } from './CustomToneDTO';

export type CustomTone = Omit<CustomToneDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
