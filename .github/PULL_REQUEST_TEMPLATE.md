## What changed

<!-- One or two sentences. Link the issue if there is one. -->

## How you tested it

<!-- Emulators, which optional features were on, screenshots for UI changes. -->

## Checklist

- [ ] `npm run typecheck` passes
- [ ] No new lint problems in the files I touched (`npm run lint`)
- [ ] `npm run jest` passes
- [ ] New or changed API routes check workspace/project access (`WorkspaceAccessService`)
- [ ] New environment variables are in `.env.example` and `docs/SELF_HOSTING.md`
- [ ] New optional services are registered in `constants/features.ts` and degrade gracefully when not configured
- [ ] Self-hosters need to act on this (new Firestore index, env var): described above
