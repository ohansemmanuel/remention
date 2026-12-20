import { TonePreset } from '@app/domains/CustomTone/CustomTone.types/TonePreset';

export const getToneInstructions = (tone: TonePreset = 'neutral') => {
  switch (tone) {
    case 'professional':
      return 'Professional';

    case 'casual':
      return 'Casual';

    case 'enthusiastic':
      return 'Enthusiastic';

    default:
      return 'Neutral';
  }
};
