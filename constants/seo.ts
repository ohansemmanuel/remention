import { APP_NAME, getAppUrl } from '@app/constants/app';

import DEFAULT_SEO_VALUES from '../next-seo.config';

export const LandingPageSEO = {
  ...DEFAULT_SEO_VALUES,
  title: 'Place Your Product in Billions of Online Discussions',
  description:
    'The AI-powered platform that monitors social media conversations and helps you craft authentic, contextual replies.',
  canonical: getAppUrl(),
};

export const PricingPageSEO = {
  ...DEFAULT_SEO_VALUES,
  title: `${APP_NAME} | Pricing`,
  description: 'Simple, transparent pricing',
};
