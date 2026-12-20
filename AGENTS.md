---
description: Instructions for AI coding agents working on the Remention codebase. Follow these rules when writing or modifying code.
globs:
alwaysApply: true
---

# Instructions for AI coding agents

Remention is an open-source AI social-listening app: Next.js 13 (Pages Router), Firebase (Auth, Firestore), Upstash (Redis, QStash, Workflow), Exa and Gemini (through the Vercel AI SDK).

## Read first

Before writing or modifying code, read and follow:

1. `docs/GENERAL_ARCHITECTURE.md`: domains, services, API routes and access checks, workflows and background jobs, AI calls, types, caching, env vars, optional features, billing.
2. `docs/FRONTEND_ARCHITECTURE.md`: pages, components, styling, data fetching, forms.
3. `CONTRIBUTING.md`: checks to run and code conventions.

For how the app is deployed and configured, see `docs/SELF_HOSTING.md`.

## Rules

- Follow the existing patterns in those documents. Don't introduce new libraries or structures when an existing one fits.
- Use TypeScript `type`, not `interface`. Avoid type casts.
- Validate API route input with Yup and return early on validation errors.
- In every API route, authenticate with `validateSecretRequest` and authorise with `WorkspaceAccessService` / `checkResourceAccess`, responding with `sendAccessError`. Never trust workspace or project IDs from the request.
- Order imports by line length (external, then `@app/...`, then relative), and JSX props by line length.
- Keep files under about 500 lines. Extract shared logic into small typed helpers instead of duplicating it.
- Only the four core services (Firebase, Upstash, Exa, Gemini) may be assumed. Anything else must be an optional feature in `constants/features.ts`, checked with `isFeatureEnabled`, and degrade gracefully when off.
- Gate anything related to plans, limits, credits or payments behind `isBillingEnabled()`. Self-hosted mode (billing off) must keep working.
- Never read, print or commit real secrets. `.env*` files other than `.env.example` must stay out of git.
- Background work goes through Upstash Workflow (`utils/enqueueJob.ts` for one-off jobs). Don't add Cloud Functions, cron jobs or other workers.
- Make AI calls with the Vercel AI SDK and pick the model with `getModel(role)` from `utils/ai/models.ts`; never hardcode a model ID.
- Use npm. `.npmrc` sets `legacy-peer-deps=true` on purpose (Mantine 6 peer pins); don't remove it or add another lockfile.

## Before you finish

- Run `npm run typecheck` and `npm run lint`, and `npm run jest` if you touched code with tests.
- The lint run has pre-existing problems. Make sure you don't add new ones in the files you touched.
- If a requirement is ambiguous or a change would affect behaviour beyond the task, stop and ask the person you're working with instead of guessing.
- If you add an environment variable, update `.env.example` and `docs/SELF_HOSTING.md`.
