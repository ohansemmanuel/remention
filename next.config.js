const path = require('path');

const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const firebaseDir = path.dirname(require.resolve('firebase/package.json'));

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
  webpack: (config, { isServer }) => {
    if (!isServer) {
      /**
       * One Firebase client in the browser. next-firebase-auth `require`s firebase/app and
       * firebase/auth, while the app `import`s them, so webpack would bundle both the CommonJS
       * and the ESM builds: two Firebase apps with two Auth instances that only sync through
       * IndexedDB. Sign-in, sign-out and the session cookie (set from next-firebase-auth's
       * instance) then drift apart, e.g. redirect loops after sign-up or a previous user's
       * session coming back after logout. Point both at the ESM build.
       */
      config.resolve.alias = {
        ...config.resolve.alias,
        'firebase/app$': path.join(firebaseDir, 'app/dist/esm/index.esm.js'),
        'firebase/auth$': path.join(firebaseDir, 'auth/dist/esm/index.esm.js'),
      };
    }

    return config;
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
