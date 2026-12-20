import { HumaniserDTO } from './HumaniserDTO';

export type Humaniser = Omit<HumaniserDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
