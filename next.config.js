const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

module.exports = withBundleAnalyzer({
  transpilePackages: ['react-tweet', 'react-bluesky-embed'],
  reactStrictMode: true,
  experimental: {
    // Enables instrumentation.ts, which logs the env/feature summary at server start
    instrumentationHook: true,
  },
  env: {
    /**
     * Inlined at build time so server code and the browser read the same value.
     * "true" enables billing; anything else (default) is self-hosted mode.
     * See utils/isBillingEnabled.ts
     */
    BILLING_ENABLED: process.env.BILLING_ENABLED ?? 'false',
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    /**
     * Serve images as-is. This turns off the /_next/image optimizer endpoint (it returns 404),
     * which removes a whole class of Next 13 image-optimizer advisories and means
     * self-hosters do not need sharp or a remotePatterns allowlist.
     */
    unoptimized: true,
  },
});
