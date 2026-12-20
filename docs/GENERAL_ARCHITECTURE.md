# General Architecture

This document defines the canonical patterns and conventions for the Remention codebase.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Directory Structure](#directory-structure)
- [Domain-Driven Design](#domain-driven-design)
- [Service Layer](#service-layer)
- [API Routes](#api-routes)
- [Workflows](#workflows)
- [Background Jobs](#background-jobs)
- [Type System](#type-system)
- [Error Handling](#error-handling)
- [Caching](#caching)
- [Environment Variables](#environment-variables)
- [Optional Features](#optional-features)
- [Billing and Self-Hosted Mode](#billing-and-self-hosted-mode)
- [AI Calls](#ai-calls)
- [Prompts](#prompts)
- [Constants](#constants)
- [Logging](#logging)
- [Testing](#testing)
- [Import Conventions](#import-conventions)

---

## Project Overview

Remention is a Next.js 13 application backed by Firebase (Firestore, Auth), Upstash (Redis, QStash, Workflow), Exa (search) and Google Gemini (AI, through the Vercel AI SDK). Everything runs in the Next.js app: background work is Upstash Workflow calling the app's own API routes, and there are no Cloud Functions or separate workers. The codebase is fully TypeScript with strict mode enabled.

These four services are the only ones the app may assume. Every other service is an [optional feature](#optional-features), and billing is off unless explicitly enabled ([Billing and Self-Hosted Mode](#billing-and-self-hosted-mode)). See `docs/SELF_HOSTING.md` for how an instance is deployed.

**Tech stack summary:**

| Layer           | Technology                                       |
| --------------- | ------------------------------------------------ |
| Framework       | Next.js 13 (Pages Router)                        |
| Language        | TypeScript (strict)                              |
| Database        | Firestore (firebase-admin)                       |
| Auth            | Firebase Auth via `next-firebase-auth`           |
| Caching         | Upstash Redis                                    |
| Workflows       | Upstash Workflow (`@upstash/workflow`)           |
| Background jobs | Upstash Workflow jobs (`/api/jobs`)              |
| AI              | Gemini via the Vercel AI SDK (`ai`)              |
| Search          | Exa (core), Tavily (optional)                    |
| Deployment      | Vercel (Next.js), Firebase CLI (Firestore rules) |

---

## Directory Structure

```
├── pages/              # Next.js pages & API routes
├── features/           # Page-level React components
├── domains/            # Domain modules (DDD)
├── workflows/          # Upstash workflows; workflows/jobs/ holds one-off background jobs
├── ui-lib/             # Shared UI component library
├── utils/              # Shared utility functions
├── constants/          # Application-wide constants
├── types/              # Global TypeScript types
├── prompts/            # AI prompt templates
├── middleware/         # Request middleware (auth, etc.)
└── public/             # Static assets
```

---

## Domain-Driven Design

Code is organised by **domain**. Each domain lives under `domains/{DomainName}/` and uses a dot-separated naming convention for its internal folders:

```
domains/{DomainName}/
  {DomainName}.service/      # Business logic & data access
  {DomainName}.types/        # TypeScript types & DTOs
  {DomainName}.components/   # React components
  {DomainName}.hooks/        # React hooks
  {DomainName}.contexts/     # React contexts
  {DomainName}.api/          # Client-side API functions (axios + React Query)
  {DomainName}.utils/        # Domain-specific utilities
  {DomainName}.constants/    # Domain constants
  {DomainName}.errors/       # Custom error classes
  {DomainName}.fetchers/     # Data fetching / enrichment logic
  {DomainName}.enrichers/    # Data enrichment pipelines
  {DomainName}.schema/       # Validation schemas
  {DomainName}.features/     # Feature-level components scoped to domain
  {DomainName}.workflows/    # Domain-specific workflow definitions
  {DomainName}.tools/        # AI SDK tools (`tool()` from `ai`) used by chats and automations
```

Not every domain uses every category — only create the folders you need.

**Path aliases** are configured in `tsconfig.json`:

```json
"@app/domains/*"    → "domains/*"
"@app/workflows/*"  → "workflows/*"
"@app/utils/*"      → "utils/*"
"@app/constants"    → "constants"
"@app/prompts/*"    → "prompts/*"
"@app/middleware/*" → "middleware/*"
```

Always use path aliases for cross-domain imports.

---

## Service Layer

Services are **static classes** that encapsulate all Firestore access and business logic. They live in `{DomainName}.service/`.

### Structure

```typescript
import { firestore } from 'firebase-admin';

export class ProjectService {
  private static db = firestore();

  static async getProjectById(
    projectId: ProjectId
  ): Promise<{ type: 'success'; data: ProjectDTO } | { type: 'project_not_found' }> {
    const doc = await this.db.collection('projects').doc(projectId).get();
    if (!doc.exists) return { type: 'project_not_found' };
    return { type: 'success', data: doc.data() as ProjectDTO };
  }
}
```

### Rules

1. **Static classes only** — never instantiate services.
2. **Private `db` field** — `private static db = firestore()` at class level.
3. **Discriminated union returns** — return `{ type: 'success', data } | { type: 'error_variant' }` rather than throwing. Reserve exceptions for truly exceptional cases.
4. **Transactions** — use `this.db.runTransaction(...)` for multi-document writes.
5. **Batch writes** — use `this.db.batch()` when writing multiple documents atomically.
6. **No HTTP concerns** — services never touch `req` or `res`.

---

## API Routes

API routes live in `pages/api/` and follow the Next.js Pages Router convention.

### Structure

```typescript
import { NextApiRequest, NextApiResponse } from 'next';
import * as yup from 'yup';

const schema = yup.object({
  name: yup.string().required('Name is required'),
  projectId: yup.string<ProjectId>().required('Project ID is required'),
  workspaceId: yup.string<WorkspaceId>().required('Workspace ID is required'),
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await runMiddleware<User>(req, res, validateSecretRequest);
  if (!user?.id) {
    return res.status(401).json({
      type: responseTypes.UNAUTHORIZED,
      message: 'Unauthorized',
    });
  }

  switch (req.method) {
    case 'POST': {
      try {
        const body = await schema.validate(req.body, {
          abortEarly: false,
          stripUnknown: true,
        });

        const access = await WorkspaceAccessService.checkProjectAccess({
          userId: user.id as UserId,
          projectId: body.projectId,
          workspaceId: body.workspaceId,
        });

        if (access.type !== 'success') {
          return sendAccessError(res, access);
        }

        const result = await SomeService.doSomething(access.project, body);
        return res.status(200).json({ type: responseTypes.SUCCESS, data: result });
      } catch (error) {
        if (error instanceof yup.ValidationError) {
          return res.status(400).json({
            type: responseTypes.BAD_REQUEST,
            details: error.errors,
          });
        }
        console.error('Internal server error', error);
        return res.status(500).json({
          type: responseTypes.INTERNAL_ERROR,
          message: 'Internal server error',
        });
      }
    }
    default:
      return res.status(405).json({ message: 'Method not allowed' });
  }
}
```

### Rules

1. **Auth first** — always call `runMiddleware(req, res, validateSecretRequest)` and return a `401` when `user?.id` is missing. The middleware never responds itself.
2. **Authorise every ID from the request** — authentication only says who the user is. Before reading or writing a workspace, project or resource named in the request, check access (see below). Never trust a `workspaceId` or `projectId` from the body or query on its own.
3. **Validate with yup** — define schemas at module scope; validate with `abortEarly: false, stripUnknown: true`.
4. **Response types** — use `responseTypes` from `constants/server.ts` for all responses.
5. **Method switching** — use `switch (req.method)` to handle different HTTP methods.
6. **Error handling** — catch `yup.ValidationError` for 400s; catch everything else for 500s.
7. **Delegate to services** — keep route handlers thin; call service methods for business logic.

### Authentication

`middleware/validateSecretRequest.ts` (see `middleware/README.md`):

- `validateSecretRequest` — resolves the signed-in user from the auth cookie, falling back to an `Authorization: Bearer <Firebase ID token>` header, or `undefined`. Unless sign-up is open (`OPEN_SIGNUP=true` without `ALLOWED_SIGNUP_EMAILS`), which is the default, users who belong to no workspace also resolve to `undefined` (one cached Redis read per request). In development it refuses to run without `FIRESTORE_EMULATOR_HOST`.
- `validateSecretRequestWithoutWorkspace` — the same without the workspace check. Only for routes that grant membership themselves, such as accepting an invite.

### Authorisation

| Helper                                                                                                 | Use                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `WorkspaceAccessService.checkWorkspaceAccess({ userId, workspaceId, requireAdmin? })`                  | The user is a member (or an admin) of the workspace.                                                                                                 |
| `WorkspaceAccessService.checkProjectAccess({ userId, projectId, workspaceId?, requireAdmin? })`        | The user can access the project. The project's workspace is read from the database; a `workspaceId` passed in must match it. Returns the project.    |
| `checkResourceAccess({ userId, resource, projectId?, workspaceId? })` (`utils/checkResourceAccess.ts`) | For a stored resource (automation, source, tone, ...): checks access to the resource's own project, and denies if IDs in the request don't match it. |
| `sendAccessError(res, result)` (`utils/sendAccessError.ts`)                                            | Answers a failed check: `404` for `not_found`, `403` for `forbidden`.                                                                                |

`WorkspaceAccessService` lives in `domains/Workspace/Workspace.service/WorkspaceAccessService.ts`.

### Requests that don't come from a user

- **Admin scripts** (`pages/api/__admin_scripts__/`) use HTTP basic auth: `checkBasicAuth(req)` (`utils/checkBasicAuth.ts`, constant-time) against `ADMIN_USERNAME` / `ADMIN_PASSWORD`.
- **Workflow steps calling an API route** send `getInternalRequestHeaders()` and the route checks `isInternalRequest(req)` (`utils/internalRequest.ts`). The token is an HMAC derived from `COOKIE_SECRET_CURRENT` and `COOKIE_SECRET_PREVIOUS`, so no extra secret is needed.
- **Routes called by QStash through `context.call`** (not served by Upstash Workflow) verify the `Upstash-Signature` header with `verifyQStashSignature({ signature, body })` from `utils/qstashSignature.ts`.
- **OAuth callbacks** (`/api/auth/<platform>`) accept only a single-use `state` issued by `/api/auth/oauth-state` (`OAuthStateService`, 15-minute TTL in Redis), tied to the user, project and platform, and only from the browser that started the flow: `oauth-state` also sets an HttpOnly cookie (`remention_oauth_<platform>`, `domains/Social/Social.utils/oauthBrowserBinding.ts`) that the callback checks (`consumeOAuthCallbackState`). The redirect URI must therefore use the same host as the app.

### Outbound requests to user-supplied URLs

Never `fetch` a URL a user typed. Use `safeRequest` from `utils/safeFetch.ts` (automation webhooks use it): http/https only, every resolved address must be public (unless `ALLOW_PRIVATE_WEBHOOK_URLS=true`), the connection is pinned to a checked IP (IPv4 first, next address on a connection failure), up to 3 redirects are followed with every target checked the same way (307/308 keep method and body, 303 and 301/302 after a POST become a body-less GET, as with `fetch`), and the response body is never read. `parseSafeUrl` does the cheap protocol and IP-literal checks on their own (used for media URLs sent to Gemini).

---

## Workflows

Workflows use `@upstash/workflow` for durable, step-based execution. They live in `workflows/` (and `{DomainName}.workflows/`) and are served by these routes:

| Route                                         | Serves                                                                              |
| --------------------------------------------- | ----------------------------------------------------------------------------------- |
| `pages/api/app-workflows/[...workflow].ts`    | Mention processing, enrichment, notifications, email digests, X and Bluesky posting |
| `pages/api/automations/[id]/[...workflow].ts` | Automation runs, Reddit karma builder                                               |
| `pages/api/sources/workflow/*.ts`             | Knowledge source indexing                                                           |
| `pages/api/jobs/[...job].ts`                  | One-off background jobs (see [Background Jobs](#background-jobs))                   |

Wrap the `serve` / `serveMany` POST handler with `createWorkflowApiHandler` (`utils/createWorkflowApiHandler.ts`). It adapts it to a Pages Router API route and refuses requests outside development when `QSTASH_CURRENT_SIGNING_KEY` or `QSTASH_NEXT_SIGNING_KEY` is missing, because Upstash Workflow only verifies signatures when both keys are set.

### Structure

```typescript
import { createWorkflow } from '@upstash/workflow/nextjs';
import { Logger } from 'tslog';

const logger = new Logger({ name: 'my-workflow' });

export const { POST } = createWorkflow(async (context) => {
  const data = await context.run('Validate input', async () => {
    // Step 1 logic
  });

  const result = await context.run('Process data', async () => {
    // Step 2 logic — uses `data` from step 1
  });

  await context.run('Send notifications', async () => {
    // Step 3 logic
  });
});
```

### Rules

1. **Named steps** — every `context.run()` call gets a descriptive string name.
2. **Sequential steps** — each step can depend on the return value of previous steps.
3. **Graceful error handling** — catch known errors (e.g. `InsufficientCreditsError`) inside steps and return empty/fallback results rather than failing the workflow.
4. **Large data** — use `handlePotentialLargeDataResponse()` / `retrievePotentialLargeDataResponse()` to store large step payloads outside the workflow and pass references between steps. They go through `utils/workflowTempStore.ts`, which uses S3-compatible object storage when the optional `objectStorage` feature is configured and Upstash Redis otherwise.
5. **Scheduling** — use `context.sleepUntil()` for delayed execution and `upstashWorkflowClient.trigger()` to chain workflows. Recurring work (mention fetching, email digests) is a self-rescheduling chain of runs, not a cron. Make a chain safe to start twice: the email digest claims each next-run slot in Redis (`SET NX`) so only one chain per frequency survives. Mention fetching intervals and look-back windows come from `domains/Mention/Mention.utils/mentionFetchSettings.ts`; follow-up runs search their whole interval plus 2 hours and drop mentions already stored for the keyword and platform (`filterAlreadyStoredMentions`) before AI rating.
6. **Process each item once** — when overlapping polls can return the same item, claim it in Redis with `SET NX` and a TTL before acting (subreddit automations: `filterUnseenSubredditPosts`). Automation node status/output keys (`redisKeys.workflow.*`) are written with a 7-day TTL and deleted when a run finishes or is cancelled.
7. **Callback URLs** — build workflow URLs from `getAppUrl()` (`constants/app.ts`). QStash calls them from the internet, so never hardcode a host.
8. **Logging** — use `tslog` (`Logger`) inside workflows, not `console.log`.

---

## Background Jobs

One-off background work (things that used to be Cloud Functions or Cloud Tasks) is an Upstash Workflow **job**:

- Jobs are defined in `workflows/jobs/`. `workflows/jobs/types.ts` holds a Yup schema per job and the `JobPayloads` map; the job name is the last URL segment, e.g. `/api/jobs/send-reddit-comment`.
- `pages/api/jobs/[...job].ts` serves them with `serveMany`, wrapped in `createWorkflowApiHandler`.
- Enqueue with `enqueueJob({ job, body, scheduleTime? })` (`utils/enqueueJob.ts`). It is typed by job name, never throws, and returns `{ type: 'success' | 'error' }`. `scheduleTime` (Unix seconds) delays the job.
- Each job starts with `validateJobPayload(job, schema, context.requestPayload)` and returns early on `null`: a malformed payload is logged and not retried.
- Throw inside `context.run` for transient failures so QStash retries; return a result for permanent ones.

Current jobs: `send-reddit-comment`, `delete-source-data`, `delete-website-source-links`, `automation-preview-image`.

To add a job: add its schema and payload type to `workflows/jobs/types.ts`, write the workflow in `workflows/jobs/`, register it in `pages/api/jobs/[...job].ts`, and enqueue it with `enqueueJob`.

### Side effects of writes

There are no Firestore triggers. Side effects run in the service method that performs the write, and must not fail it:

- `MentionService.batchCreateMentions` → `onMentionsCreated` (`domains/Mention/Mention.service/onMentionsCreated.ts`): Axiom events, matching automations, Slack/Discord notifications. Each effect is wrapped so a failure is logged, not thrown.
- `KeywordService.deleteKeyword` → removes the keyword's automation trigger mappings.
- `UserService.initializeUser` → usage and activation tracking, then `identifyNewUser` (`utils/sendServerProductAnalytics.ts`, currently a no-op hook for a future analytics provider). Every sign-up path calls it. It only creates documents that are missing (never overwrites an existing user's usage limits or activation flags) and only identifies a new user, so it's also safe for invite flows that may see an existing account.
- Source and automation changes enqueue jobs (source data cleanup, preview images).

Login tracking is the only work still sent through a task queue (`utils/queueLoginTracking.ts`, `utils/getCloudTasksClient.ts`): Google Cloud Tasks when the optional `cloudTasks` feature is set on Vercel, a direct call in development, QStash otherwise.

---

## Type System

### Opaque (Branded) Types

Domain IDs use opaque types to prevent accidental mixing:

```typescript
// utils/opaque.ts
export type OpaqueType<Type, Description> = Type & [Description];

// Usage
export type UserId = OpaqueType<string, 'UserID'>;
export type ProjectId = OpaqueType<string, 'ProjectId'>;
export type WorkspaceId = OpaqueType<string, 'WorkspaceId'>;
```

Always use the opaque type alias — never raw `string` — for domain IDs.

### Discriminated Unions

Use discriminated unions for variants and polymorphic data:

```typescript
export type SourceDTO =
  | (SourceDTOBase & { type: 'website'; data: WebsiteSourceData })
  | (SourceDTOBase & { type: 'text'; data: TextSourceData })
  | (SourceDTOBase & { type: 'file'; data: SourceData });
```

### DTO ↔ Client Type Mapping

DTOs contain Firestore `Timestamp` fields. Map them to numeric timestamps for the client:

```typescript
// DTO (server)
export type EnrichedMentionDTO = MentionBase & {
  createdAt: Timestamp;
  updatedAt: Timestamp;
};

// Client
export type EnrichedMention = Omit<EnrichedMentionDTO, 'createdAt' | 'updatedAt'> & {
  createdAt: number;
  updatedAt: number;
};
```

### Utility Types

- `Nullable<T>` — makes all properties of `T` nullable (`types/Nullable.ts`).

### Exhaustive Checking

Use `assertNever()` to ensure exhaustive handling of discriminated unions:

```typescript
switch (result.type) {
  case 'success':
    return result.data;
  case 'project_not_found':
    return null;
  default:
    return assertNever(result);
}
```

---

## Error Handling

### Custom Error Classes

Domain-specific errors live in `{DomainName}.errors/`:

```typescript
export class InsufficientCreditsError extends Error {
  constructor(public workspaceId: WorkspaceId, public required: number, public available: number) {
    super(`Insufficient credits for workspace ${workspaceId}`);
    this.name = 'InsufficientCreditsError';
  }
}
```

### Service Return Types

Services return discriminated unions instead of throwing:

```typescript
static async doSomething(): Promise<
  | { type: 'success'; data: Result }
  | { type: 'not_found' }
  | { type: 'insufficient_credits'; required: number }
> { ... }
```

### API Route Error Handling

```typescript
try {
  // handler logic
} catch (error) {
  if (error instanceof yup.ValidationError) {
    return res.status(400).json({ type: responseTypes.BAD_REQUEST, details: error.errors });
  }
  console.error('Error:', error);
  return res
    .status(500)
    .json({ type: responseTypes.INTERNAL_ERROR, message: 'Internal server error' });
}
```

---

## Caching

Caching uses Upstash Redis via the `wrapRedis` utility:

```typescript
import { wrapRedis } from '@app/utils/wrapRedis';
import { redisKeys } from '@app/constants/redisKeys';

const data = await wrapRedis(redisKeys.user.workspaces(userId), () => fetchFromFirestore(userId), {
  expireIn: 60,
});
```

### Rules

1. **Cache keys** — always use functions from `constants/redisKeys.ts`. Never hardcode key strings.
2. **`wrapRedis`** — use it for read-through caching. It checks cache first, calls the function on miss, and stores the result.
3. **Invalidation** — call `redis.del(key)` in service methods that mutate cached data. Create private `clearXCache()` helpers.

---

## Environment Variables

Every variable is listed and explained in `.env.example`. Add new ones there.

### Required Variables

The core variables are listed in `CORE_ENV_VARS` (`constants/features.ts`). `instrumentation.ts` calls `logEnvSummary()` (`utils/validateEnv.ts`) once at server start, which logs missing core variables, the active sign-up mode (closed, allowlist or open, with a warning when sign-up is open while billing is off, and any invalid `ALLOWED_SIGNUP_EMAILS` entries), and lists every optional feature that is off.

Read a required variable with `validateEnv()`, which throws if it is missing:

```typescript
import { validateEnv } from '@app/utils/validateEnv';

const redisUrl = validateEnv('UPSTASH_REDIS_REST_URL');
```

Only call `validateEnv()` for an optional feature's variables after checking that the feature is enabled (see [Optional Features](#optional-features)). Calling it at module scope for an optional variable breaks every page that imports the module when the feature is off.

### Optional / Conditional Variables

For flags and development settings, access `process.env` directly:

```typescript
const isDev = process.env.NODE_ENV === 'development';
const isEmulator = !!process.env.FIRESTORE_EMULATOR_HOST;
```

For numeric settings (limits, intervals, cost knobs) use `getNumberEnv(key, default)` or `getOptionalNumberEnv(key)` from `utils/getNumberEnv.ts`: empty or invalid values fall back to the default, so a typo never removes a limit. Cost settings must default to the app's normal behaviour. Examples: `utils/selfHostedLimits.ts`, `domains/Mention/Mention.utils/mentionFetchSettings.ts`, `utils/aiRequestLimits.ts`.

To check for production, use `isProductionDeployment()` (`utils/isProductionDeployment.ts`): `NODE_ENV=production` and `VERCEL_ENV` unset or `production`. It is true for self-hosted production servers and false on Vercel preview deployments. Automations only post replies and send notifications when it is true.

### Build-time variables

- `NEXT_PUBLIC_*` variables are inlined into the bundle by Next.js at build time.
- `BILLING_ENABLED` is inlined too, through the `env` block in `next.config.js`, so the server and the browser always agree.
- `NEXT_PUBLIC_SHOW_LANDING_PAGE` (read by `utils/isLandingPageEnabled.ts`) decides whether `/` shows the marketing page or redirects into the app.
- Some modules initialise Firebase and Upstash Redis at import time, and `next build` imports pages while collecting page data. Core variables must therefore be present at build time.

---

## Optional Features

Any service other than the four core ones (Firebase, Upstash, Exa, Gemini) is an **optional feature**. The app must start, build and work without it, and tell the operator how to switch it on.

### Defining a feature

Features are declared in `constants/features.ts` (`OPTIONAL_FEATURES`). Each entry has a `label`, a `description`, a `whenDisabled` sentence, its `envVars` and a `setupUrl`. A feature is enabled when **all** of its `envVars` are set. The file only holds variable names, so it is safe to import on the client.

To add a feature:

1. Add an entry to `OPTIONAL_FEATURES`.
2. Add the key to `getAllFeaturesDisabled()` in `utils/features/flags.ts` (it keeps `FeatureFlags` exhaustive without casts).
3. Document the variables in `.env.example` and `docs/SELF_HOSTING.md`.

`MENTION_PLATFORM_FEATURES` and `INTEGRATION_FEATURES` map mention platforms and connectable accounts to the feature they need; use `getMentionPlatformFeature()` and `getIntegrationFeature()` instead of hardcoding names.

### Server side

All helpers are exported from `@app/utils/features`:

| Helper                                | Use                                                                             |
| ------------------------------------- | ------------------------------------------------------------------------------- |
| `isFeatureEnabled(feature)`           | Check before using the service. Server-only.                                    |
| `getMissingEnvVars(feature)`          | The feature's variables that are not set.                                       |
| `getFeatureFlags()`                   | Booleans for every feature. Safe to send to the client.                         |
| `FeatureDisabledError`                | Throw it from a service's entrypoint when the feature is off.                   |
| `getFeatureDisabledResponse(feature)` | JSON body for an API route of a disabled feature. Send it with status `503`.    |
| `logFeatureDisabledOnce(feature)`     | Warn once per process when background code skips work because a feature is off. |

Patterns:

- **Lazy clients.** Create an optional service's client on first use behind `isFeatureEnabled`, never at module scope. See `utils/vectorDB.ts` and `utils/tavily.ts`, which throw `FeatureDisabledError`.
- **API routes.** Guard early:

  ```typescript
  if (!isFeatureEnabled('slackIntegration')) {
    return res.status(503).json(getFeatureDisabledResponse('slackIntegration'));
  }
  ```

- **Background code** (workflows, services). Skip the work and fall back to sensible behaviour, calling `logFeatureDisabledOnce(feature)` instead of throwing. Example: the email digest workflow skips sending but keeps its schedule.

### Client side

- `GET /api/features` (`pages/api/features.ts`) returns `getFeatureFlags()` to signed-in users.
- `useFeatureFlags()` (`domains/Features/Features.hooks/useFeatureFlags.ts`) fetches it. `isEnabled(feature)` is optimistic (true until the flags load), so configured instances never flash a disabled state. It also exposes `getUnconfiguredPlatformFeature()` and `getUnconfiguredIntegrationFeature()`.
- `<FeatureNotConfigured feature="..." />` (`domains/Features/Features.components/FeatureNotConfigured.tsx`) is the single place that tells the operator what to set. Use `variant="card"` in place of a feature's UI and `variant="inline"` inside list items or under disabled buttons.

---

## Billing and Self-Hosted Mode

`isBillingEnabled()` (`utils/isBillingEnabled.ts`) is the single source of truth for billing: Lemon Squeezy checkout, plans, limits and AI credits.

- `BILLING_ENABLED=true`: hosted mode, everything is enforced.
- Anything else (the default): self-hosted mode. No pricing or purchase UI is shown, and every workspace gets the limits from `getSelfHostedWorkspaceLimits()` (`utils/selfHostedLimits.ts`): the old "max" plan by default, overridable with the `SELF_HOSTED_MAX_*` env vars. `resolveWorkspaceUsageLimits` applies them on read, so stored workspace limits don't need migrating.

Rules:

1. Gate any plan, limit, credit or payment logic behind `isBillingEnabled()`, on the server and in the UI. Self-hosted mode must work without plans or credits existing.
2. Don't read `process.env.BILLING_ENABLED` directly; call the helper.
3. Plan checks such as `PlanService.checkWorkspacePlanAccess` already authorise every workspace when billing is off. Reuse them instead of adding new checks.

---

## AI Calls

All AI calls use the Vercel AI SDK (`ai` package) with Gemini (`@ai-sdk/google`).

### Models

Never hardcode a model ID. Pick a model by role with `getModel(role)` from `utils/ai/models.ts`:

| Role       | Use                                                                     | Default                 | Override            |
| ---------- | ----------------------------------------------------------------------- | ----------------------- | ------------------- |
| `fast`     | Guardrails, query rewriting, the user-selectable "min" tier             | `gemini-2.5-flash-lite` | `AI_MODEL_FAST`     |
| `balanced` | Chats, prompt refinement, the "medium" tier                             | `gemini-2.5-flash`      | `AI_MODEL_BALANCED` |
| `pro`      | The "max" tier                                                          | `gemini-2.5-pro`        | `AI_MODEL_PRO`      |
| `default`  | Everything else (relevance rating, replies, tones, onboarding, sources) | `gemini-3.5-flash`      | `AI_MODEL_DEFAULT`  |
| `rating`   | Mention relevance rating (falls back to `default`)                      | `AI_MODEL_DEFAULT`      | `AI_MODEL_RATING`   |

For a tier the user picked in a chat or automation (`'min' | 'medium' | 'max'`), use `getModelForTier(tier)`. The Gemini provider itself (`google` from `utils/gemini.ts`) reads `GEMINI_API_KEY` or its alias `GOOGLE_GENERATIVE_AI_API_KEY`; use it instead of the default export of `@ai-sdk/google`.

### Structured output

```typescript
import { z } from 'zod';
import dedent from 'dedent';
import { generateObject } from 'ai';

import { getModel } from '@app/utils/ai/models';

const ResultSchema = z.object({
  summary: z.string().describe('One-sentence summary'),
});

export const summarise = async (text: string) => {
  const { object } = await generateObject({
    model: getModel('default'),
    schema: ResultSchema,
    system: dedent`...`,
    prompt: dedent`...`,
  });

  return object;
};
```

Use `generateText` for free text, and `streamText` for chat routes that stream to the browser.

### Tools

Tools the model can call live in `{DomainName}.tools/` (for example `domains/Chat/Chat.tools/`, `domains/Automations/Automation.tools/`) and are built with `tool()` from `ai`:

```typescript
import { z } from 'zod';
import { tool } from 'ai';

export const getDocumentSearchTool = ({ workspaceId }: Params) =>
  tool({
    description: "Search the user's documents for relevant information.",
    inputSchema: z.object({ query: z.string().min(1).describe('A specific search query') }),
    outputSchema: z.string(),
    execute: async ({ query }) => {
      /* ... */
    },
  });
```

Build tools with a factory that takes the request's context (workspace, selected sources), so a tool can never reach another workspace's data.

### Rules

1. **Schemas** — describe structured output with Zod and `.describe()` each field.
2. **Model selection** — `getModel(role)` or `getModelForTier(tier)`, never a literal model ID.
3. **Prompt formatting** — use `dedent` for multi-line prompts; keep reusable prompts in `prompts/`.
4. **Classification calls** (rating, guardrails, formatting, suggestions) spread `getClassificationProviderOptions()` (`utils/ai/classificationOptions.ts`) so `AI_CLASSIFICATION_THINKING_BUDGET` applies; it passes nothing when unset.
5. **AI API routes** call `enforceAiRateLimit(res, userId)` (`utils/aiRequestLimits.ts`, `AI_RATE_LIMIT_PER_MINUTE`) before doing any work, cap chat input with `trimChatMessages`, and set `maxOutputTokens` (`AI_DEFAULT_MAX_OUTPUT_TOKENS` if nothing tighter applies).

---

## Prompts

AI prompt templates live in `prompts/`. Two patterns:

### Static prompts with `dedent`

```typescript
export const securityGuidelinesPrompt = dedent`
  You must follow these security guidelines...
`;
```

### Templated prompts with Handlebars

```typescript
import Handlebars from 'handlebars';

export const myPrompt = Handlebars.compile<{
  project: { name: string; description: string };
}>(rawPromptString);
```

---

## Constants

### `constants/server.ts`

Standardised API response type strings:

```typescript
export const responseTypes = {
  SUCCESS: 'success',
  BAD_REQUEST: 'bad_request',
  UNAUTHORIZED: 'unauthorized',
  INTERNAL_ERROR: 'internal_error',
  // ...
} as const;
```

### `constants/redisKeys.ts`

Centralised cache key generators, organised by domain:

```typescript
export const redisKeys = {
  user: {
    usage: (userId: UserId) => `user:${userId}:usage`,
    workspaces: (userId: UserId) => `user:${userId}:workspaces`,
  },
  credits: {
    balance: (workspaceId: WorkspaceId, period: string) =>
      `credit:workspace-balance:${workspaceId}:${period}`,
  },
};
```

### Other constant files

- `constants/app.ts` — instance settings: `APP_NAME`, `ASSETS_BASE_URL`, `SUPPORT_EMAIL`, `getAppUrl()`, `getEmailFromAddress()`
- `constants/features.ts` — optional features and core env vars (see [Optional Features](#optional-features))
- `constants/brand.ts` — optional public links, hidden when their env var is empty
- `constants/credits.ts` — credit pricing and allocation (only enforced when billing is on)
- `constants/plan.ts` — subscription plan details (only enforced when billing is on)
- `constants/queryKeys.ts` — React Query cache keys
- `constants/routes.ts` — app route paths
- `constants/limits.ts` — plan limits, `SELF_HOSTED_DEFAULT_LIMITS` and request size caps (`MAX_KEYWORDS_PER_REQUEST`)

---

## Logging

| Context            | Tool      | Example                                         |
| ------------------ | --------- | ----------------------------------------------- |
| Workflows, jobs    | `tslog`   | `const logger = new Logger({ name: 'my-wf' });` |
| API routes / utils | `console` | `console.error('Error:', error);`               |

In workflows, always use `tslog` with a descriptive `name` for structured logging.

---

## Testing

Tests use **Jest** and live in `__tests__/` folders or as `.test.ts` files adjacent to source.

```typescript
describe('isValidEmail', () => {
  it('should return true for valid emails', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
  });

  it('should return false for invalid emails', () => {
    expect(isValidEmail('not-an-email')).toBe(false);
  });
});
```

### Rules

1. **Mock external dependencies** — mock Firebase, Redis, and third-party SDKs at module level.
2. **Test utilities and service methods** — focus tests on business logic, not framework glue.
3. **`describe` blocks** — group related tests.

---

## Import Conventions

1. **Barrel files** — use `index.ts` re-exports for domain folders.
2. **Path aliases** — always use `@app/...` for cross-domain imports.
3. **Relative imports** — use relative paths only within the same domain folder.
4. **Named exports** — prefer named exports over default exports (except for Next.js pages/API routes which require default exports).
