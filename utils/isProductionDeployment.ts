/**
 * Deployment environment helpers that work both on Vercel and when self-hosted.
 *
 * On Vercel, VERCEL_ENV (server) / NEXT_PUBLIC_VERCEL_ENV (client) is one of
 * production | preview | development. Off Vercel neither is set, so a production
 * build (NODE_ENV=production) counts as a production deployment.
 *
 * NB: NEXT_PUBLIC_VERCEL_ENV must be read literally so Next.js can inline it on the client.
 */
const getVercelEnv = () => process.env.VERCEL_ENV || process.env.NEXT_PUBLIC_VERCEL_ENV;

export const isProductionDeployment = () => {
  const vercelEnv = getVercelEnv();

  return process.env.NODE_ENV === 'production' && (!vercelEnv || vercelEnv === 'production');
};

export const isPreviewDeployment = () => getVercelEnv() === 'preview';
