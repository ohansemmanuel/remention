export type OnboardingStep =
  | 'website'
  | 'description'
  | 'keywords'
  | 'platforms'
  | 'reply_style'
  | 'complete';

export const ONBOARDING_STEPS: OnboardingStep[] = [
  'website',
  'description',
  'keywords',
  'platforms',
  'reply_style',
  'complete',
];

export const STEP_LABELS: Record<OnboardingStep, string> = {
  website: 'Your website',
  description: 'Description',
  keywords: 'Keywords',
  platforms: 'Platforms',
  reply_style: 'Reply style',
  complete: 'Launch',
};

export type OnboardingKeyword = {
  value: string;
  query: string;
  ratingFocus: string;
};

export type OnboardingFormValues = {
  name: string;
  url: string;
  slug: string;
  title: string;
  image: string;
  description: string;
  keywords: OnboardingKeyword[];
  enabledPlatforms: string[];
  tone: string;
  replyInstruction: string;
};
