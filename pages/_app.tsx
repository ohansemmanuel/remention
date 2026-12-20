import Head from 'next/head';
import posthog from 'posthog-js';
import Script from 'next/script';
import { AppProps } from 'next/app';
import { DefaultSeo } from 'next-seo';
import { ChatboxColors, Crisp } from 'crisp-sdk-web';
import { useEffect, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Notifications } from '@mantine/notifications';
import { MantineProvider, Global } from '@mantine/core';
import { ReactQueryDevtools } from 'react-query/devtools';
import { QueryClient, QueryClientProvider } from 'react-query';
import { PostHogProvider, usePostHog } from 'posthog-js/react';
import { PagesProgressBar as ProgressBar } from 'next-nprogress-bar';

import { SOCIAL_LINKS } from '@app/constants/brand';
import { LandingPageSEO } from '@app/constants/seo';
import { APP_NAME, getAppUrl } from '@app/constants/app';
import { isBillingEnabled } from '@app/utils/isBillingEnabled';
import { isPreviewDeployment, isProductionDeployment } from '@app/utils/isProductionDeployment';
import {
  CRISP_WEBSITE_ID,
  COOKIEYES_SITE_ID,
  FACEBOOK_PIXEL_ID,
  TINYBIRD_TRACKER_TOKEN,
} from '@app/constants/publicTokens';
import { isDoNotExposeToClientPath } from '@app/utils/isDoNotExposeToClientPath';
import { GlobalErrorFallbackLayout } from '@app/ui-lib/components/GlobalErrorFallbackLayout';

import DEFAULT_SEO_VALUES from '../next-seo.config';
import { initializeAuth } from '../utils/initializeAuth';
import { initializeFirebase } from '../utils/initializeFirebase';

import '../global.css';
import '../styles/animations.css';

initializeFirebase();
initializeAuth();

// Production (on Vercel or self-hosted) and Vercel preview deployments
const isDeployedEnvironment = isProductionDeployment() || isPreviewDeployment();

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: APP_NAME,
  description: LandingPageSEO.description,
  url: getAppUrl(),
  sameAs: Object.values(SOCIAL_LINKS).filter((link) => link.length > 0),
  logo: `${getAppUrl()}/images/brand/dark-logo.png`,
};

if (typeof window !== 'undefined') {
  // checks that we are client-side
  if (
    typeof process.env.NEXT_PUBLIC_POSTHOG_KEY === 'string' &&
    typeof process.env.NEXT_PUBLIC_POSTHOG_HOST === 'string'
  ) {
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY, {
      persistence: 'memory',
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      disable_session_recording: true,
      loaded: (ph) => {
        if (
          process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview' ||
          process.env.NEXT_PUBLIC_VERCEL_ENV === 'development'
        ) {
          // debug mode in preview and development
          ph.debug();
        }
      },
    });
  }
}

export default function App(props: AppProps) {
  const { Component, pageProps, router } = props;
  const [queryClient] = useState(() => new QueryClient());

  const ph = usePostHog();

  const isDoNotExposePath = isDoNotExposeToClientPath(router.pathname);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_POSTHOG_KEY && isDeployedEnvironment) {
      // Start session recording in production and preview ONLY (PostHog is optional)
      ph.startSessionRecording();
    }

    if (isDoNotExposePath || !CRISP_WEBSITE_ID) {
      return;
    }

    Crisp.configure(CRISP_WEBSITE_ID);
    Crisp.setColorTheme(ChatboxColors.Pink);
  }, []);

  return (
    <>
      <Head>
        <title>{APP_NAME}</title>
        <meta name="viewport" content="minimum-scale=1, initial-scale=1, width=device-width" />
        <meta lang="en" />
        <link rel="shortcut icon" href="/favicon.svg" />
        <link rel="icon" type="image/png" sizes="32x32" href="/images/brand/icon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/images/brand/icon-16x16.png" />
        <link rel="apple-touch-icon" href="/images/brand/apple-touch-icon.png" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData),
          }}
        />
        {/* Lemon Squeezy checkout + affiliate tracking: only needed when billing is on */}
        {isBillingEnabled() && (
          <>
            <script
              dangerouslySetInnerHTML={{
                __html: `window.lemonSqueezyAffiliateConfig = { "store": "remention", "debug": ${
                  typeof window !== 'undefined' ? window.location.hostname === 'localhost' : false
                } }`,
              }}
            />
            <script src="https://lmsqueezy.com/affiliate.js" defer />
            <script src="https://app.lemonsqueezy.com/js/lemon.js" defer />
          </>
        )}
      </Head>

      {/* CookieYes banner */}
      {COOKIEYES_SITE_ID && (
        <Script
          strategy="beforeInteractive"
          src={`https://cdn-cookieyes.com/client_data/${COOKIEYES_SITE_ID}/script.js`}
        />
      )}

      {FACEBOOK_PIXEL_ID && (
        <Script
          id="facebook-pixel"
          data-cookieyes="cookieyes-advertisement"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              !function(f,b,e,v,n,t,s)
              {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
              n.callMethod.apply(n,arguments):n.queue.push(arguments)};
              if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
              n.queue=[];t=b.createElement(e);t.async=!0;
              t.src=v;s=b.getElementsByTagName(e)[0];
              s.parentNode.insertBefore(t,s)}(window, document,'script',
              'https://connect.facebook.net/en_US/fbevents.js');
              fbq('init', '${FACEBOOK_PIXEL_ID}');
              fbq('track', 'PageView');
            `,
          }}
        />
      )}

      <DefaultSeo {...DEFAULT_SEO_VALUES} />

      <Global
        styles={(theme) => ({
          '.firebase-emulator-warning': {
            display: 'none',
          },
          body: {
            background: 'rgb(5, 5, 10) !important',
            color: `${theme.colors.gray[0]} !important`,
          },
        })}
      />

      <MantineProvider
        theme={{
          colorScheme: 'dark',
          defaultRadius: 'lg',
          primaryColor: 'pink',
          transitionTimingFunction: 'ease-in-out',
        }}
        withGlobalStyles
        withNormalizeCSS
      >
        <QueryClientProvider client={queryClient}>
          <ErrorBoundary
            onError={() => {
              // TODO: log error (and alert)
            }}
            fallback={<GlobalErrorFallbackLayout />}
          >
            <PostHogProvider client={posthog}>
              {/* @ts-expect-error */}
              <Component {...pageProps} />
            </PostHogProvider>

            {TINYBIRD_TRACKER_TOKEN && isDeployedEnvironment && (
              <Script
                src="https://unpkg.com/@tinybirdco/flock.js"
                data-host="https://api.tinybird.co"
                data-token={TINYBIRD_TRACKER_TOKEN}
              />
            )}
          </ErrorBoundary>
          <Notifications position="bottom-center" />
          <ProgressBar
            height="2px"
            color="#E64980"
            shallowRouting
            options={{ showSpinner: false }}
          />

          {!isDoNotExposePath && (
            <ReactQueryDevtools initialIsOpen={false} position="bottom-right" />
          )}
        </QueryClientProvider>
      </MantineProvider>
    </>
  );
}
