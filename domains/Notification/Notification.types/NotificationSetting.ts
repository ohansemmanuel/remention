import { NotificationSettingDTO } from './NotificationSettingDTO';

export type NotificationSetting = Omit<NotificationSettingDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
