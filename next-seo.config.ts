import { DefaultSeoProps } from 'next-seo';

import { APP_NAME, getAppUrl } from './constants/app';

const SEO: DefaultSeoProps = {
  titleTemplate: `${APP_NAME} | %s`,
  openGraph: {
    type: 'website',
    title: `${APP_NAME} | Place your product in billions of online discussions`,
    url: getAppUrl(),
    site_name: APP_NAME,
    images: [
      {
        width: 1200,
        height: 630,
        url: `${getAppUrl()}/images/brand/social-meta-card-1200-630.png`,
        alt: `${APP_NAME} | Place your product in billions of online discussions`,
      },
    ],
  },
  twitter: {
    cardType: 'summary_large_image',
  },
};

export default SEO;
