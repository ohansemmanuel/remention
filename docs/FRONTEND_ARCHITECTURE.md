# Frontend Architecture

This document defines the canonical patterns and conventions for the Remention frontend.

---

## Table of Contents

- [Overview](#overview)
- [Page Structure](#page-structure)
- [Feature Components](#feature-components)
- [Domain Components](#domain-components)
- [UI Library](#ui-library)
- [Styling](#styling)
- [State Management](#state-management)
- [Data Fetching](#data-fetching)
- [Forms](#forms)
- [Hooks](#hooks)
- [Contexts](#contexts)
- [Animations](#animations)
- [Authentication (Client)](#authentication-client)
- [Optional Features and Billing in the UI](#optional-features-and-billing-in-the-ui)
- [Instance Settings](#instance-settings)
- [SEO](#seo)

---

## Overview

The frontend is a Next.js 13 app using the **Pages Router**. It renders with SSR via `next-firebase-auth` and uses Mantine v6 as the UI framework with a dark colour scheme.

| Concern        | Technology                     |
| -------------- | ------------------------------ |
| UI framework   | Mantine v6 (`@mantine/core`)   |
| Colour scheme  | Dark (pink primary)            |
| State (server) | React Query v3 (`react-query`) |
| State (client) | React Context + `useState`     |
| HTTP client    | Axios                          |
| Forms          | `@mantine/form`                |
| Rich text      | TipTap (`@mantine/tiptap`)     |
| Animations     | Framer Motion                  |
| Auth (client)  | `next-firebase-auth`           |

---

## Page Structure

Pages live in `pages/` and follow the Next.js Pages Router convention. Most app pages use SSR with `next-firebase-auth` for authentication.

### SSR Pattern

```typescript
import { withUser, withUserTokenSSR, AuthAction } from 'next-firebase-auth';

// Server-side data fetching with auth
export const getServerSideProps = withUserTokenSSR({
  whenUnauthed: AuthAction.REDIRECT_TO_LOGIN,
})(async ({ user, query }) => {
  const { workspace: workspaceSlug, project: projectSlug } = query;

  const [workspaceResult, projectResult] = await Promise.all([
    WorkspaceService.getBySlug(workspaceSlug as string),
    ProjectService.getBySlug(projectSlug as string),
  ]);

  return {
    props: {
      workspace: workspaceResult.data,
      projects: projectResult.data,
    },
  };
});

// Page component with client-side auth guard
export default withUser<PageProps>({
  whenAuthed: AuthAction.RENDER,
  whenUnauthedAfterInit: AuthAction.REDIRECT_TO_LOGIN,
})(MyPageComponent);
```

### Rules

1. **SSR for authed pages** — use `withUserTokenSSR` + `withUser` for pages that require authentication.
2. **Fetch data server-side** — call service methods directly in `getServerSideProps`.
3. **Parallel fetches** — use `Promise.all()` when fetching multiple independent resources.
4. **Page components** — the page component itself should be a thin wrapper that passes SSR props to a feature component.
5. **Check access before returning data** — a slug in the URL proves nothing. Before returning a workspace's or project's data, check the signed-in user is a member with access to it (see the project pages under `pages/[workspace]/[project]/`) and redirect to `ROUTES.notFound` otherwise.
6. **Signing in and out** — after signing a user in on the client, `await createServerSession(user)` before navigating to an authed page, or its `getServerSideProps` runs before the session cookie exists and bounces to `/login`. Sign out with `signOutAndClearSession()`, which clears the cookie and per-user browser state and fully reloads `/login` (both in `domains/Auth/Auth.utils/session.ts`). `next.config.js` aliases `firebase/app` and `firebase/auth` so the browser has one Firebase client; keep it, or next-firebase-auth gets its own copy that drifts from the app's.

### Home page

`pages/index.tsx` shows the marketing landing page only when `NEXT_PUBLIC_SHOW_LANDING_PAGE=true` (`utils/isLandingPageEnabled.ts`). Otherwise it redirects signed-out visitors to `/login`, signed-in users to `/onboarding`, and shows `features/NoWorkspace` to signed-in users who belong to no workspace. Don't link to `/` as a "home" for signed-in users; link to the app routes in `constants/routes.ts`.

---

## Feature Components

Feature components live in `features/` and represent full page-level UI. They compose domain components, manage page-level state, and wire up context providers.

```typescript
// features/Mentions/index.tsx
export const Mentions = ({ projects, workspace }: MentionsProps) => {
  const [tab, setTab] = useState<Tab>(availableTabs[0]);

  const onMsg = useCallback((msg: Msg) => {
    // handle messages from child components
  }, []);

  return (
    <Layout variant="app" flush projects={projects} workspace={workspace}>
      <MentionsDataLoader onMsg={onMsg} activeTab={tab} />
    </Layout>
  );
};
```

### Rules

1. **One feature per page** — each page maps to one feature component.
2. **Compose domain components** — features import and arrange components from `domains/`.
3. **Own layout** — features wrap content in a `<Layout>` component.
4. **Context providers** — if a feature needs shared state, wrap children in the appropriate context provider at this level.

---

## Domain Components

Domain components live in `domains/{DomainName}/{DomainName}.components/` and encapsulate UI specific to a domain.

```typescript
// domains/Mention/Mention.components/MentionItem.tsx
type Props = {
  mention: EnrichedMention;
  isSelected: boolean;
  onSelect: (id: string) => void;
};

export const MentionItem = ({ mention, isSelected, onSelect }: Props) => {
  const theme = useMantineTheme();
  const { hovered, ref } = useHover();

  return (
    <Box
      ref={ref}
      onClick={() => onSelect(mention.id)}
      sx={(t) => ({
        background: isSelected ? t.colors.dark[6] : 'transparent',
        cursor: 'pointer',
      })}
    >
      {/* component content */}
    </Box>
  );
};
```

### Rules

1. **Typed props** — define a `Props` type (or inline) for every component.
2. **Functional components only** — no class components.
3. **Mantine hooks** — use `useMantineTheme()`, `useHover()`, `useMediaQuery()`, etc.
4. **Domain-scoped** — components should only import from their own domain, `ui-lib/`, or `utils/`.

---

## UI Library

Reusable, domain-agnostic components live in `ui-lib/components/`. These wrap Mantine primitives with project-specific defaults.

```typescript
// ui-lib/components/TextInput.tsx
export const TextInput = ({ transparent = true, inputProps, ...restProps }) => (
  <BaseTextInput
    {...restProps}
    styles={(t) => ({
      input: {
        ...(transparent && { background: 'transparent' }),
        border: `1px solid ${t.colors.gray[9]}`,
        ...inputProps,
      },
    })}
  />
);
```

### Framer Motion Wrappers

`ui-lib/` also provides motion-enabled Mantine components:

```typescript
// ui-lib/components/MotionBox.tsx
import { motion } from 'framer-motion';
import { Box } from '@mantine/core';

export const MotionBox = motion(Box);
```

Available: `MotionBox`, `MotionStack`, etc.

### Rules

1. **Wrap Mantine** — `ui-lib` components extend Mantine with project defaults, not replace them.
2. **No domain logic** — `ui-lib` must not import from `domains/` or `features/`.
3. **Forward refs** — use `forwardRef` when wrapping Mantine input components.

---

## Styling

Styling is done entirely through **Mantine's style system** (Emotion under the hood). There is no Tailwind, CSS modules, or styled-components.

### `sx` Prop

For one-off styles on Mantine components:

```typescript
<Box
  sx={(t) => ({
    background: t.colors.dark[9],
    borderRadius: t.radius.lg,
    border: `1px solid ${t.colors.gray[9]}`,
    padding: t.spacing.md,
  })}
/>
```

### `styles` Prop

For styling sub-elements of Mantine components:

```typescript
<TextInput
  styles={(t) => ({
    input: {
      background: 'transparent',
      border: `1px solid ${t.colors.gray[9]}`,
    },
    label: {
      color: t.colors.gray[5],
    },
  })}
/>
```

### Theme

The global theme is configured in `_app.tsx`:

```typescript
<MantineProvider
  theme={{
    colorScheme: 'dark',
    defaultRadius: 'lg',
    primaryColor: 'pink',
    transitionTimingFunction: 'ease-in-out',
  }}
  withGlobalStyles
  withNormalizeCSS
>
```

### Rules

1. **Use the theme** — access colours, spacing, and radii from the theme callback `(t) => ({ ... })`, not hardcoded values.
2. **`sx` for layout** — use `sx` for positioning, sizing, and simple visual styles.
3. **`styles` for sub-elements** — use `styles` when you need to target internal parts of Mantine components (`input`, `label`, `root`, etc.).
4. **No inline `style` prop** — prefer `sx` over React's `style` prop.
5. **Minimal global CSS** — `global.css` exists for edge cases only.

---

## State Management

There is no Redux or Zustand. State is managed through three layers:

### 1. Server State — React Query

All server data is cached and managed through React Query v3:

```typescript
const { data, isLoading } = useQuery(
  getMentionsQueryKey([projectId]),
  () => getMentions({ projectId }),
  { staleTime: Infinity, refetchOnWindowFocus: true }
);
```

### 2. App State — React Context

Cross-cutting app state (current workspace, projects) lives in contexts:

```typescript
const { workspace, projects } = useApp();
```

### 3. Local State — `useState` / `useReducer`

Component-level state uses standard React hooks:

```typescript
const [isOpen, setIsOpen] = useState(false);
const [tab, setTab] = useState<Tab>(availableTabs[0]);
```

### Rules

1. **Server data in React Query** — never store API responses in local state or context. Use `useQuery` / `useMutation`.
2. **Context for shared UI state** — use context only for state that multiple components need and that doesn't come from the server.
3. **Local state by default** — if only one component needs the state, keep it local.

---

## Data Fetching

Client-side data fetching uses **Axios** for HTTP and **React Query** for caching. API functions live in `{DomainName}.api/`.

### API Function Pattern

```typescript
// domains/Mention/Mention.api/getMentions.ts
import axios from 'axios';
import { getAuth } from 'firebase/auth';

export const getMentions = async (params: GetMentionsParams): Promise<GetMentionsResponse> => {
  const auth = getAuth();
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;

  const response = await axios.post<GetMentionsSuccess>('/api/project/mentions', params, {
    headers: { Authorization: token ? `Bearer ${token}` : '' },
  });

  return response.data;
};
```

### Query Key Pattern

```typescript
export const getMentionsQueryKey = (deps: unknown[]) =>
  [QUERY_KEYS.PROJECT_MENTIONS, ...deps] as const;
```

Query keys are built from constants in `constants/queryKeys.ts` plus dynamic dependencies.

### Hook Wrapper Pattern

Some domains wrap `useQuery` in a custom hook:

```typescript
export const useCustomTones = (projectId: ProjectId) => {
  return useQuery(getCustomTonesQueryKey([projectId]), () => getCustomTones(projectId), {
    staleTime: Infinity,
    refetchOnWindowFocus: true,
  });
};
```

### Rules

1. **Auth token** — always attach the Firebase Auth token via `Authorization: Bearer <token>`.
2. **Query keys** — use `QUERY_KEYS` constants with dynamic deps for cache isolation.
3. **Typed responses** — type the Axios generic: `axios.post<ResponseType>(...)`.
4. **API functions are plain async functions** — they return data, not hooks. Hooks that wrap them are optional.

---

## Forms

Forms use `@mantine/form`:

```typescript
import { useForm } from '@mantine/form';

const form = useForm({
  initialValues: {
    name: '',
    description: '',
  },
  validate: {
    name: (value) => (value.trim() ? null : 'Name is required'),
  },
});

// In JSX
<TextInput label="Name" {...form.getInputProps('name')} />;
```

### Form Context Pattern

For forms shared across components, use `createFormContext`:

```typescript
// form-context.ts
export const [FormProvider, useFormContext, useMyForm] =
  createFormContext<FormValues>();

// Parent component
const form = useMyForm({ initialValues: { ... } });
return <FormProvider form={form}>{children}</FormProvider>;

// Child component
const form = useFormContext();
```

### Rules

1. **`useForm`** — use Mantine's `useForm` for all form state.
2. **`getInputProps`** — bind inputs with `form.getInputProps('fieldName')`.
3. **Inline validation** — define `validate` in the `useForm` config.
4. **Form context** — use `createFormContext` when form state spans multiple components.

---

## Hooks

Custom hooks live in `{DomainName}.hooks/` and encapsulate domain-specific logic.

```typescript
export const useAutoSaveAutomation = (automation: Automation) => {
  const [debouncedValue] = useDebouncedValue(automation, 500);
  const queryClient = useQueryClient();

  useEffect(() => {
    // auto-save logic
  }, [debouncedValue]);

  return { isSaving };
};
```

### Rules

1. **`use` prefix** — all hooks start with `use`.
2. **Single responsibility** — each hook does one thing.
3. **Return objects** — return named properties: `return { data, isLoading, error }`.
4. **Compose Mantine hooks** — build on `useDebouncedValue`, `useHover`, `useDisclosure`, etc.

---

## Contexts

Contexts live in `{DomainName}.contexts/` and follow a provider + hook pattern:

```typescript
// Context definition
const MyContext = createContext<MyState | null>(null);

// Provider component
export const MyProvider = ({ children }: { children: ReactNode }) => {
  const [value, setValue] = useState<string | null>(null);

  return <MyContext.Provider value={{ value, setValue }}>{children}</MyContext.Provider>;
};

// Consumer hook
export const useMyContext = () => {
  const ctx = useContext(MyContext);
  if (!ctx) throw new Error('useMyContext must be used within MyProvider');
  return ctx;
};
```

### App Context

The global `AppContext` in `ui-lib/contexts/AppContext.tsx` provides workspace and project data:

```typescript
const { workspace, projects, activeProject } = useApp();
```

### Rules

1. **`null` default** — initialize context with `null` and throw in the consumer hook if missing.
2. **Provider + hook** — always export both a `Provider` component and a `useX` hook.
3. **Colocate with domain** — context files live in the domain that owns them.

---

## Animations

Animations use **Framer Motion**. Common patterns:

### Motion Wrappers

```typescript
import { MotionBox } from '@app/ui-lib/components/MotionBox';

<MotionBox
  initial={{ opacity: 0, y: 10 }}
  animate={{ opacity: 1, y: 0 }}
  exit={{ opacity: 0 }}
  transition={{ duration: 0.2 }}
>
  {content}
</MotionBox>;
```

### Animation Constants

Reusable animation presets live in `constants/motion.ts`.

### Rules

1. **Use motion wrappers** — prefer `MotionBox`, `MotionStack` from `ui-lib/` over raw `motion.div`.
2. **Consistent timing** — use the theme's `transitionTimingFunction` (`ease-in-out`).
3. **Constants for reuse** — extract repeated animation configs to `constants/motion.ts`.

---

## Authentication (Client)

Client-side auth uses `next-firebase-auth`:

### Checking Auth State

```typescript
import { useUser } from 'next-firebase-auth';

const user = useUser();
if (!user.id) {
  // redirect or show login
}
```

### Auth for API Calls

```typescript
import { getAuth } from 'firebase/auth';

const auth = getAuth();
const token = await auth.currentUser?.getIdToken();
```

### Google Sign-In

```typescript
import { useGooglePopupAuth } from '@app/domains/Auth/Auth.utils/useGooglePopupAuth';

const { startGoogleAuth, isLoading } = useGooglePopupAuth();

await startGoogleAuth({
  onSuccess: ({ user, idToken, isNewUser }) => {
    /* ... */
  },
  onAccountExists: ({ email, credential }) => {
    /* email already used by another sign-in method */
  },
  onError: (error) => {
    /* ... */
  },
});
```

### Connecting Accounts (OAuth)

To start an X, Reddit, Slack or Discord connection, get a single-use `state` from the server with `createOAuthState({ platform, projectId, workspaceId })` (`domains/Social/Social.api/createOAuthState.ts`, which calls `POST /api/auth/oauth-state`) and put it in the provider's authorize URL. It returns `{ state, codeChallenge }`: for X, `codeChallenge` is an S256 PKCE challenge (the verifier stays server-side with the state) and must go in the authorize URL with `code_challenge_method=S256`; for other platforms it is `null`. The callback route rejects any other state. Never build the state on the client. See `features/Settings/SocialProviders/IntegrationSettings.tsx`.

### Restricted Sign-Up

When sign-up isn't open (the default is closed; see `utils/signupAllowlist.ts`), `/api/signup` and `/api/auth/google/complete` can answer `403` with `type: 'signup_not_allowed'` (`responseTypes.SIGNUP_NOT_ALLOWED`). Show the server's message, and for Google sign-in sign the user out again (`domains/Auth/Auth.utils/googleAuth.ts` handles this).

---

## Optional Features and Billing in the UI

Self-hosted instances may run without any optional service (see [Optional Features](GENERAL_ARCHITECTURE.md#optional-features)). The UI must make that obvious instead of failing.

### Feature flags

```typescript
import { useFeatureFlags } from '@app/domains/Features/Features.hooks/useFeatureFlags';
import { FeatureNotConfigured } from '@app/domains/Features/Features.components/FeatureNotConfigured';

const { isEnabled } = useFeatureFlags();

if (!isEnabled('knowledgeSources')) {
  return <FeatureNotConfigured feature="knowledgeSources" />;
}
```

### Rules

1. **Use `useFeatureFlags`** — never read optional env vars in components to decide whether a feature is available. The hook gets the flags from `GET /api/features`.
2. **Show `FeatureNotConfigured`** — wherever a feature's UI would be, render `<FeatureNotConfigured feature="..." />` (`variant="card"`), or `variant="inline"` inside list items and under disabled controls. It names the env vars and links to where to get them. Don't write custom "not available" copy.
3. **Platforms and integrations** — use `getUnconfiguredPlatformFeature(platform)` and `getUnconfiguredIntegrationFeature(integration)` from the hook rather than mapping platforms to features yourself.
4. **Handle `503` from the API** — routes for disabled features answer `503` with a `feature_disabled` body; surface its message.
5. **Billing UI** — wrap pricing, upgrade prompts, credit counters and checkout in `isBillingEnabled()` (`utils/isBillingEnabled.ts`). It is inlined at build time, so it is safe in components and in `getServerSideProps`.

---

## Instance Settings

Branding and links are configurable per instance. Use the constants instead of hardcoding names, emails or URLs:

- `APP_NAME`, `SUPPORT_EMAIL`, `ASSETS_BASE_URL` from `constants/app.ts`. Large media (videos, images, Rive animations) ships in `public/` and is referenced through `ASSETS_BASE_URL`, which is empty (same origin) unless an operator points it at a CDN. Images are served unoptimised (`images.unoptimized` in `next.config.js`).
- Show limits with `formatLimit` / `formatUsage` (`utils/formatLimit.ts`): the real number, or "Unlimited" only for plans without a limit. Self-hosted limits are real numbers; when one is reached, name the `SELF_HOSTED_MAX_*` variable to raise instead of offering an upgrade (see `ProjectLimitsReached/Popup.tsx`).
- Render user-supplied or scraped HTML only through `sanitizePostHtml` (`utils/sanitizePostHtml.ts`, DOMPurify).
- `SOCIAL_LINKS`, `DISCORD_INVITE_LINK`, `DEMO_SCHEDULE_LINK` from `constants/brand.ts`. Each is an empty string when not configured: hide the element in that case.

---

## SEO

SEO defaults are configured in `next-seo.config.ts` and applied via `next-seo`:

```typescript
import { DefaultSeo } from 'next-seo';
import SEO from '../next-seo.config';

// In _app.tsx
<DefaultSeo {...SEO} />;
```

Individual pages can override with `<NextSeo title="..." />`.
