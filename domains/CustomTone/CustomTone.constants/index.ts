import { TonePreset } from '../CustomTone.types/TonePreset';

export const TONE_PRESETS: Array<{
  tone: TonePreset;
  icon: string;
  label: string;
  description: string;
}> = [
  {
    tone: 'professional',
    icon: '👔',
    label: 'Professional',
    description: 'Formal, business-appropriate tone',
  },
  {
    tone: 'casual',
    icon: '😊',
    label: 'Casual',
    description: 'Relaxed and conversational',
  },
  {
    tone: 'enthusiastic',
    icon: '🎉',
    label: 'Enthusiastic',
    description: 'Energetic and passionate',
  },
  {
    tone: 'neutral',
    icon: '🤝',
    label: 'Neutral',
    description: 'Balanced and objective',
  },
];
