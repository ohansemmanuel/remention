import { WarmupScheduleDTO } from './WarmupScheduleDTO';

export type WarmupSchedule = Omit<WarmupScheduleDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
