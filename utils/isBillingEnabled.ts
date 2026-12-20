/**
 * Single source of truth for billing (Lemon Squeezy checkout, plan limits, AI credits).
 *
 * - `BILLING_ENABLED=true` → hosted mode: plans, limits and credits are enforced.
 * - anything else / unset → self-hosted mode: no credits, no purchase or pricing
 *   flows, and workspace limits come from `utils/selfHostedLimits.ts`.
 *
 * `next.config.js` inlines BILLING_ENABLED at build time, so this works in
 * server code, workflows and the browser, and server/client always agree.
 */
export const isBillingEnabled = () => process.env.BILLING_ENABLED === 'true';
