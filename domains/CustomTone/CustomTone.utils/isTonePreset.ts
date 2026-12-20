import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';

export const isTonePreset = (tone: string): tone is TonePreset => {
  const presets: TonePreset[] = ['casual', 'enthusiastic', 'neutral', 'professional'];

  return presets.includes(tone as TonePreset);
};
