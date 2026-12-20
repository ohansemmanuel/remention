/**
 * Runs once when the Next.js server starts.
 * @see https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  const { logEnvSummary } = await import('./utils/validateEnv');

  logEnvSummary();
}
