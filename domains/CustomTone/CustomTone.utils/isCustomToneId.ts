import { CustomToneId } from '../CustomTone.types/CustomToneId';

export const isCustomToneId = (id: string): id is CustomToneId => {
  return id.startsWith('ct_');
};
