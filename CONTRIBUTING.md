# Contributing

Thanks for helping keep Remention useful. The original company has wound down, so there is no core team reviewing on a schedule. Keep changes focused and easy to review.

## Setup

1. Follow [Local development](docs/SELF_HOSTING.md#16-local-development) in the self-hosting guide. In short: Node.js 24, npm, the Firebase CLI, the Firebase emulators and the local QStash server.
2. Install dependencies:

   ```bash
   npm install
   ```

   Use npm: `package-lock.json` is the only lockfile. The repository's `.npmrc` sets `legacy-peer-deps=true` because the Mantine 6 packages pin slightly different exact peer versions, so plain `npm install` and `npm ci` work. Keep that setting until Mantine is upgraded as one set.

3. Copy `.env.example` to `.env.local` and fill in the Core section plus the emulator variables. Sign-up is closed by default: the first account on an empty emulator is let in; set `OPEN_SIGNUP=true` locally to create more.

## Checks

Run these before opening a pull request:

```bash
npm run typecheck   # tsc --noEmit (also runs as a pre-commit hook)
npm run lint        # next lint
npm run jest        # unit tests
npm run prettier:check
```

`npm test` runs all four in order and should pass. `npm run prettier:write` formats the code. `next lint` checks `pages/` (Next.js's default); the rest of the code has pre-existing lint warnings, so don't fix unrelated ones in the same pull request, just don't add new ones in the files you touch.

Tests use Jest and live in `__tests__/` folders or next to the code as `*.test.ts`. The current unit tests need no environment variables or external services. `jest.config.js` loads `.env.local` if it exists.

**CI.** `.github/workflows/ci.yml` runs `npm ci`, `npm run typecheck` and `npm run jest` on Node.js 24 (from `.nvmrc`) for every pull request and push to `main`.

**Building locally.** `npm run build` needs the core variables at build time: page-data collection initialises Firebase (client config and the admin service account, whose `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY` must be a valid JSON string) and Upstash Redis. Placeholder values are enough; nothing is contacted. A `Failed to patch lockfile` warning during the build is harmless.

## Architecture

Read these before changing code. They describe the patterns the codebase already uses:

- [docs/GENERAL_ARCHITECTURE.md](docs/GENERAL_ARCHITECTURE.md): domains, services, API routes, workflows, types, caching, env vars, optional features, billing, background jobs, AI calls, access checks.
- [docs/FRONTEND_ARCHITECTURE.md](docs/FRONTEND_ARCHITECTURE.md): pages, feature and domain components, Mantine styling, React Query, forms.

## Conventions

- **TypeScript types, not interfaces.** Use `type Foo = { ... }`.
- **No type casts** (`as Foo`). Narrow with type guards, discriminated unions, `satisfies` or typed helpers instead. Some older code casts; don't copy it.
- **Validate API input with Yup.** Define the schema at module scope with clear messages, validate at the top of the handler and return a `400` early on `ValidationError`. Don't hand-write validation.
- **Check access on every API route.** Authenticate with `validateSecretRequest`, then check that the user may act on the workspace or project named in the request with `WorkspaceAccessService` (or `checkResourceAccess` for a stored resource) and answer with `sendAccessError`. Never trust a workspace or project ID from the request body. See [API Routes](docs/GENERAL_ARCHITECTURE.md#api-routes).
- **Order imports by line length**, shortest first, in three groups separated by a blank line: external packages, then internal `@app/...` imports, then relative imports. Order JSX props by line length too.

  ```ts
  import { useForm } from '@mantine/form';
  import { useMutation } from 'react-query';

  import { Textarea } from '@app/ui-lib/components/TextArea';
  import { TextInput } from '@app/ui-lib/components/TextInput';

  import { X } from '../relative/path';
  ```

- **Keep files under about 500 lines.** Split new code into its own module rather than growing a large file.
- **Don't duplicate logic.** If the same behaviour is needed in two or more places, extract a small typed helper (in the same module first) and reuse it.
- **Use path aliases** (`@app/domains/...`, `@app/utils/...`) for cross-folder imports.
- **Optional services stay optional.** Code that uses a non-core service must check `isFeatureEnabled` and degrade gracefully. See [Optional features](docs/GENERAL_ARCHITECTURE.md#optional-features).
- **Billing stays behind `isBillingEnabled()`.** Self-hosted mode (billing off) must keep working without plans or credits.
- **Never commit secrets.** `.env*` files (except `.env.example`) are ignored by git; keep it that way.

## Adding an environment variable

1. Add it to `.env.example`, with a comment saying what it does, its default and where to get it. Read numbers with `getNumberEnv` / `getOptionalNumberEnv` (`utils/getNumberEnv.ts`). A setting that trades cost for behaviour must default to the current behaviour.
2. If it switches on an optional feature, add it to that feature's `envVars` in `constants/features.ts`.
3. If it's required, add it to `CORE_ENV_VARS` in the same file. Prefer optional.
4. Document it in [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md).

## Pull requests

- One topic per pull request.
- Describe what changed and how you tested it (emulators, which optional features were on).
- Mention any new environment variable or Firestore index, since self-hosters have to act on those.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
