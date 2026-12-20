/**
 * Whether `/` shows the marketing landing page.
 *
 * - `NEXT_PUBLIC_SHOW_LANDING_PAGE=true` → `/` shows the landing page.
 * - anything else / unset (default) → `/` sends signed-out visitors to `/login`
 *   and signed-in users into the app.
 *
 * `NEXT_PUBLIC_*` values are inlined at build time: rebuild after changing it.
 */
export const isLandingPageEnabled = () => process.env.NEXT_PUBLIC_SHOW_LANDING_PAGE === 'true';
