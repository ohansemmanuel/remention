# Self-hosting Remention

This guide takes you from an empty account to a running copy of Remention. It assumes you are comfortable copying values between web dashboards and running a few commands in a terminal. You don't need to read the code.

Plan on about an hour for the first setup.

## Contents

1. [How the pieces fit together](#1-how-the-pieces-fit-together)
2. [Before you start](#2-before-you-start)
3. [Get the code](#3-get-the-code)
4. [Create the Firebase project](#4-create-the-firebase-project)
5. [Create Upstash Redis and QStash](#5-create-upstash-redis-and-qstash)
6. [Get an Exa key](#6-get-an-exa-key)
7. [Get a Gemini key](#7-get-a-gemini-key)
8. [Fill in the remaining settings](#8-fill-in-the-remaining-settings) (including [Sign-up and access](#sign-up-and-access))
9. [Deploy the Firestore rules](#9-deploy-the-firestore-rules)
10. [Deploy the web app to Vercel](#10-deploy-the-web-app-to-vercel)
11. [Check that it works](#11-check-that-it-works)
12. [Background jobs](#12-background-jobs)
13. [Optional features](#13-optional-features)
14. [Instance settings](#14-instance-settings) (including [Limits](#limits) and [What it costs](#what-it-costs-and-cost-settings))
15. [Admin scripts](#15-admin-scripts)
16. [Local development](#16-local-development) (including [Try it locally without a Firebase project](#try-it-locally-without-a-firebase-project))
17. [Updating your instance](#17-updating-your-instance)
18. [Security notes](#18-security-notes)
19. [Troubleshooting](#19-troubleshooting)

---

## 1. How the pieces fit together

```
Browser ──> Next.js app (Vercel) ──> Firestore, Firebase Auth (via firebase-admin)
                │    ▲                 Upstash Redis (cache)
                │    │                 Exa, Gemini (search, AI)
                │    │
                ▼    │ calls back over HTTPS
          Upstash QStash / Workflow  (background jobs: mention fetching,
                                      notifications, email digests, sources,
                                      Reddit comments, preview images)
```

- The **Next.js app** serves the UI and every API route. All database access goes through the server; the browser never reads Firestore directly.
- **Upstash Workflow** runs every background job in steps. It works by calling the app's own API routes (`/api/app-workflows/...`, `/api/jobs/...` and others) from Upstash's servers. **This is why the app must be on a public HTTPS URL.**
- There is nothing else to deploy: no Cloud Functions, no separate worker. Work that reacts to new data (starting automations and notifications when mentions are saved, cleaning up after a keyword is deleted) runs inside the app.

There are four required services: Firebase (Auth and Firestore), Upstash (Redis and QStash), Exa and Google Gemini. Everything else is optional and can be added later (see [Optional features](#13-optional-features)).

## 2. Before you start

You need:

- **Node.js 24.** `package.json` pins `"node": "24.x"`, and Vercel uses that version. Check with `node -v`.
- **npm.** The repository has a `package-lock.json` and no other lockfile. Use npm.
- **The Firebase CLI**, to deploy the Firestore rules and to run the emulators locally. It is not a project dependency, so install it globally and log in (to only [try the app locally without a Firebase project](#try-it-locally-without-a-firebase-project), you can skip `firebase login`):

  ```bash
  npm install -g firebase-tools
  firebase login
  ```

- **Java**, only if you want to run the Firebase emulators for local development. Recent Firebase CLI versions need JDK 21 or later.
- Accounts at [Firebase](https://console.firebase.google.com), [Upstash](https://console.upstash.com), [Exa](https://dashboard.exa.ai), [Google AI Studio](https://aistudio.google.com) and [Vercel](https://vercel.com).
- A GitHub (or GitLab, Bitbucket) account to connect your copy of the repository to Vercel.

**Costs.** Firebase's free Spark plan includes Authentication and Firestore, which is all the app uses, so you can start on it. Firestore's free tier has daily read and write quotas; if you hit them, requests fail until the next day, and you'll need the pay-as-you-go Blaze plan. Exa, Gemini and Upstash all have free tiers but bill by usage above them, and every keyword search uses Exa and Gemini. Set budget alerts in each dashboard. See [What it costs](#what-it-costs-and-cost-settings) for approximate per-keyword figures and the settings that lower them.

## 3. Get the code

> **Only want to try it locally?** Do sections 3, 5 (Redis only: locally, a QStash development server replaces QStash), 6, 7 and 8, then jump to [Local development](#16-local-development). Skip sections 9 to 11 (deploying), and skip section 4 too if you follow [Try it locally without a Firebase project](#try-it-locally-without-a-firebase-project).

1. Fork or copy [this repository](https://github.com/ohansemmanuel/remention) to your own GitHub account, then clone it:

   ```bash
   git clone https://github.com/<you>/<your-copy>.git
   cd <your-copy>
   ```

2. Install the dependencies:

   ```bash
   npm install
   ```

   The repository's `.npmrc` sets `legacy-peer-deps=true`, because the Mantine 6 packages pin slightly different exact peer versions. Plain `npm install` and `npm ci` work; you don't need any extra flag.

3. Create your local environment file from the template:

   ```bash
   cp .env.example .env.local
   ```

   `.env.local` is ignored by git. You'll fill it in over the next steps, then copy the same values into Vercel. Only the "Core" section at the top is required.

## 4. Create the Firebase project

### 4.1 Project

1. In the [Firebase console](https://console.firebase.google.com), click **Create a project** and follow the steps. Google Analytics is optional.
2. Note the **Project ID** (Project settings > General). It is not always the same as the project name.
3. Open `.firebaserc` in the repository and replace `your-firebase-project-id` with your project ID:

   ```json
   {
     "projects": {
       "default": "my-remention-123"
     }
   }
   ```

### 4.2 Firestore

1. Go to **Build > Firestore Database > Create database**.
2. Choose **Native mode** (the default) and a location close to where the app will run. Vercel runs functions in the US East by default, so `nam5 (United States)` is a good choice unless you move your Vercel region. The location can't be changed later.
3. Start in **production mode**. The repository's rules (`firestore.rules`) deny all browser access, which is correct: the app only reaches Firestore from the server, with the service account.

### 4.3 Authentication

1. Go to **Build > Authentication > Get started**.
2. Under **Sign-in method**, enable:
   - **Email/Password** (sign-up, login and password reset use it), and
   - **Google** (the "Continue with Google" button uses a popup). Pick a support email when asked.
3. Under **Settings > Authorized domains**, add the domain your app will run on (for example `my-remention.vercel.app` or your own domain). Google sign-in fails on domains that are not listed. `localhost` is there by default.

### 4.4 Web app config (`NEXT_PUBLIC_FIREBASE_*`)

1. Go to **Project settings > General > Your apps** and click the web icon (`</>`) to register a web app. Firebase Hosting is not needed.
2. Firebase shows a `firebaseConfig` object. Copy its values into `.env.local`:

   | `firebaseConfig` field | Env var                                                                           |
   | ---------------------- | --------------------------------------------------------------------------------- |
   | `apiKey`               | `NEXT_PUBLIC_FIREBASE_API_KEY`                                                    |
   | `authDomain`           | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`                                                |
   | `projectId`            | `NEXT_PUBLIC_FIREBASE_PROJECT_ID`                                                 |
   | `appId`                | `NEXT_PUBLIC_FIREBASE_APP_ID`                                                     |
   | `messagingSenderId`    | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`                                        |
   | `storageBucket`        | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` (optional, no current feature uses Storage) |
   | `measurementId`        | `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` (optional, Google Analytics)                |

These values are public by design (they end up in the browser). Access is controlled by the Firestore rules and by the server.

### 4.5 Service account (`FIREBASE_SERVICE_ACCOUNT_*`)

The server uses a service account to talk to Firestore and to verify logins.

1. Go to **Project settings > Service accounts** and click **Generate new private key**. A JSON file downloads. Treat it like a password and never commit it.
2. `FIREBASE_SERVICE_ACCOUNT_CLIENT_EMAIL` is the `client_email` field of that file.
3. `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY` is the `private_key` field, **in a specific format**, explained below.

#### The private key format (read this, it's the most common setup mistake)

The app reads the key with `JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY)` (in `utils/initializeAuth.ts` and `utils/initializeFirebaseAdmin.ts`). So the value must be a **JSON string**: the PEM key wrapped in double quotes, with each line break written as the two characters `\n`. A raw PEM key, or a key without the surrounding double quotes, makes the app crash on startup.

The value must look like this, on one line, **including the double quotes**:

```
"-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBg...\n...\n-----END PRIVATE KEY-----\n"
```

The safest way to produce it is to let Node do the encoding. From the folder that holds the downloaded file (renamed here to `service-account.json`), run:

```bash
node -e "const k=require('./service-account.json');console.log('FIREBASE_SERVICE_ACCOUNT_CLIENT_EMAIL='+k.client_email);console.log(\"FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY='\"+JSON.stringify(k.private_key)+\"'\")"
```

It prints two lines ready to paste into `.env.local`, replacing the placeholder lines there:

```
FIREBASE_SERVICE_ACCOUNT_CLIENT_EMAIL=firebase-adminsdk-xxxxx@my-remention-123.iam.gserviceaccount.com
FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY='"-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"'
```

The outer single quotes are only for the `.env.local` file: they stop the file parser from touching the `\n` sequences. **In the Vercel dashboard, paste the value without the outer single quotes**, so it starts with `"-----BEGIN` and ends with `\n"`.

If you have `jq` installed, `jq '.private_key' service-account.json` prints the same JSON string.

## 5. Create Upstash Redis and QStash

Both live in one Upstash account at [console.upstash.com](https://console.upstash.com).

### Redis

1. Create a **Redis** database. Pick a region close to where the app will run (Vercel's default region is in the US East).
2. On the database page, in the **REST API** section, copy:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`

Redis holds caches, rate limits, OAuth tokens for connected accounts and temporary workflow data. Use a separate database for local development so tests don't mix with production data.

### QStash (Upstash Workflow)

1. Open the **QStash** tab. Every Upstash account has QStash; there is nothing to create.
2. Copy:
   - `QSTASH_TOKEN`
   - `QSTASH_CURRENT_SIGNING_KEY`
   - `QSTASH_NEXT_SIGNING_KEY`

The signing keys let the app verify that workflow and job requests really come from QStash. They are required: outside local development, the workflow and job routes refuse every request when either key is missing (`utils/createWorkflowApiHandler.ts`), so no background job runs.

If the QStash page lists a `QSTASH_URL` for your region, set that too. Otherwise leave `QSTASH_URL` empty; it is mainly for the local QStash server (see [Local development](#16-local-development)).

## 6. Get an Exa key

1. Sign up at [dashboard.exa.ai](https://dashboard.exa.ai) and create an API key.
2. Set `EXA_AI_API_KEY`.

Exa finds mentions on every platform except X and Reddit (Exa doesn't index those two; see [X and Reddit mentions](#x-and-reddit-mentions-tavily)). It also powers the AI's web search.

## 7. Get a Gemini key

1. Create a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).
2. Set `GEMINI_API_KEY`.

`GOOGLE_GENERATIVE_AI_API_KEY` is accepted as an alias. Set one of the two. Every AI feature (relevance rating, replies, chat, tone, automations) uses Gemini through the Vercel AI SDK.

### Choosing models (optional)

The app picks a Gemini model by role (`utils/ai/models.ts`). Leave these empty to use the defaults, or set a Gemini model ID to override one:

| Variable            | Used for                                                                   | Default                 |
| ------------------- | -------------------------------------------------------------------------- | ----------------------- |
| `AI_MODEL_FAST`     | Guardrails, query rewriting, the "min" model tier in chats and automations | `gemini-2.5-flash-lite` |
| `AI_MODEL_BALANCED` | Chats, prompt refinement, the "medium" tier                                | `gemini-2.5-flash`      |
| `AI_MODEL_PRO`      | The "max" tier                                                             | `gemini-2.5-pro`        |
| `AI_MODEL_DEFAULT`  | Everything else: relevance rating, replies, tones, onboarding, sources     | `gemini-3.5-flash`      |
| `AI_MODEL_RATING`   | Mention relevance rating only (the highest-volume AI call)                 | `AI_MODEL_DEFAULT`      |

Overriding is useful if Google retires a model or if you want to trade quality for cost. Check the model ID exists in Google AI Studio before setting it.

## 8. Fill in the remaining settings

### Cookie secrets

`COOKIE_SECRET_CURRENT` and `COOKIE_SECRET_PREVIOUS` sign the login cookie. The app also derives two internal tokens from them: one that lets workflow steps call the app's own API routes (`utils/internalRequest.ts`), and one that protects the page screenshotted for automation preview images. Generate each secret separately:

```bash
openssl rand -hex 32
```

To rotate later, move the current value to `COOKIE_SECRET_PREVIOUS` and generate a new `COOKIE_SECRET_CURRENT`. Always keep the old value in `COOKIE_SECRET_PREVIOUS`: users stay logged in, and background jobs already in flight keep working, because both secrets are accepted.

### App URL

`NEXT_PUBLIC_APP_URL` is the public address of your app, with no trailing slash, for example `https://my-remention.vercel.app`. Background jobs call back to this URL, so it must be reachable from the internet.

Keep `http://localhost:3000` in `.env.local` for local development and set the real URL in Vercel. On Vercel the server falls back to the project's production domain when it is empty, but set it anyway.

### Sign-up and access

**Sign-up is closed by default.** With neither `ALLOWED_SIGNUP_EMAILS` nor `OPEN_SIGNUP` set, nobody can create a new account, except:

- **The first account on a fresh install.** On an instance with no workspace yet, the first person to sign up is let in and gets their own workspace as its admin: that's you, the owner. The claim is atomic (a Firestore transaction on `app_config/first_account_claim`), so two simultaneous sign-ups can't both win, and it never happens again once the claim or any workspace exists. If creating that first account fails, the claim is released so you can try again. **Deploy, then sign up yourself right away** (or set `ALLOWED_SIGNUP_EMAILS` to your own email first).
- **People with a workspace invite link.** Invites work in every mode: email sign-up from an invite link, Google sign-in from an invite link, and existing users accepting an invite. Admins copy the link from Settings > Team > Invite, and can regenerate it there ("Regenerate invite link"), which makes the old link stop working.

To let more people sign up, use one of:

```bash
# Only these emails and/or whole domains
ALLOWED_SIGNUP_EMAILS=jane@example.com,john@example.com,@yourcompany.com

# Anyone who can reach your URL (ignored when ALLOWED_SIGNUP_EMAILS is set)
OPEN_SIGNUP=true
```

About `ALLOWED_SIGNUP_EMAILS`:

- Matching ignores case. `@yourcompany.com` matches that domain only, not its subdomains.
- Google sign-ins must have a verified email to match the list.
- **Email/password sign-up never verifies the address.** Anyone can type `someone@yourcompany.com` into the sign-up form, so a `@domain` entry admits anyone who knows your domain. Prefer exact emails, or have people use Google sign-in.
- Entries that are neither an email nor `@domain` are ignored and reported in the startup log.
- The list wins over `OPEN_SIGNUP`. There is no first-account exception while the list is set.

About `OPEN_SIGNUP=true`: every account uses your API keys (within the [limits](#limits)). The server logs a warning at startup while sign-up is open and billing is off.

Refused sign-ups get a `403` with `type: "signup_not_allowed"`; the sign-up page shows "Sign-up is restricted" and a message saying whether sign-up is closed or limited to approved emails. At startup the server logs which mode is active.

Unless sign-up is open, accounts that belong to no workspace (for example, created directly against Firebase Auth instead of through the sign-up page) are refused by every API route.

To remove someone, open Settings > Team, click the member and choose "Remove member" (admins only; the last admin can't be removed). If they still have the invite link, regenerate it, and disable their account in Firebase console > Authentication > Users if they shouldn't sign in at all.

### Admin settings

- `ADMIN_USERNAME` and `ADMIN_PASSWORD`: HTTP basic auth credentials for the [admin scripts](#15-admin-scripts). Pick a long random password. When either is empty, every admin script answers `401`.

### Billing

Leave `BILLING_ENABLED=false`. See [Instance settings](#14-instance-settings).

At this point the "Core" section of `.env.local` should be complete.

## 9. Deploy the Firestore rules

The repository includes:

- `firestore.rules`: denies all browser access (the server uses the service account, which bypasses rules).
- `firestore.indexes.json`: the composite indexes the app's queries need, exported from the original hosted project.

Deploy both:

```bash
firebase deploy --only firestore
```

`npm run deploy:firestore-rules` deploys the rules alone.

Don't run a bare `firebase deploy`. `firebase.json` also lists Storage rules, which fail to deploy unless you enabled Firebase Storage, and the app doesn't use it. If Storage is enabled on your project, deploy `storage.rules` (it denies all browser reads and writes) with `npm run deploy:storage-rules`.

## 10. Deploy the web app to Vercel

Vercel is the tested host. Any host that runs Node.js 24 should work (see [Other hosts](#other-hosts)), but hasn't been tried.

### Create the project

1. Push your copy of the repository to GitHub.
2. In Vercel, click **Add New > Project** and import the repository. The framework is detected as Next.js.
3. The defaults are right: npm is picked from `package-lock.json`, the build command is `next build` (`npm run build`), and Node.js 24 comes from `package.json`.

### Add the environment variables

Before the first deploy, open **Environment Variables** and add everything from the Core section of your `.env.local`, plus the [sign-up settings](#sign-up-and-access) if you use them, the admin settings, any [limits](#limits) or [cost settings](#what-it-costs-and-cost-settings) you changed, and any optional features you set up. Use your production URL for `NEXT_PUBLIC_APP_URL`, not `localhost`.

Pay attention to:

- `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY`: paste it **without** the outer single quotes. The value starts with `"-----BEGIN` and ends with `\n"`.
- Don't set the emulator variables (`FIREBASE_AUTH_EMULATOR_HOST`, `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST`, `FIRESTORE_EMULATOR_HOST`) or `QSTASH_URL` pointing at a local server.
- Don't set `VERCEL`, `VERCEL_ENV`, `NEXT_PUBLIC_VERCEL_ENV` or `VERCEL_PROJECT_PRODUCTION_URL`; Vercel sets them.

### Things that are decided at build time

- **The core variables must be present during the build, not only at runtime.** `next build` loads pages to collect their data, and some of them initialise Firebase (the `NEXT_PUBLIC_FIREBASE_*` client config and the admin service account, whose private key must be a valid JSON string) and Upstash Redis (`UPSTASH_REDIS_REST_URL`) while doing so. If they are missing, the build fails, typically with `UPSTASH_REDIS_REST_URL is not defined in environment variables` or a `JSON.parse` error on the private key. Nothing is contacted during the build, so placeholder values are enough for a build-only check (CI, a Docker image); the real values are needed at runtime. On Vercel, variables set for an environment are available to its builds, so adding them before the first deploy is enough.
- The build and `npm run dev` may print `Failed to patch lockfile ... reading 'os'`. It's harmless: Next.js tries to look up its SWC packages in the npm registry and carries on. Set `NEXT_IGNORE_INCORRECT_LOCKFILE=1` to skip the lookup.
- **Every `NEXT_PUBLIC_*` variable is copied into the code at build time.** After changing one (app URL, OAuth client IDs, redirect URIs, app name, landing page, analytics keys), redeploy.
- **`BILLING_ENABLED` is also fixed at build time** (`next.config.js` inlines it). Changing it requires a rebuild.

On Vercel, any env var change only takes effect after a new deployment. Use **Deployments > ... > Redeploy**.

### Deploy and finish

1. Deploy. When it's live, note the production URL.
2. If the URL differs from what you guessed, update `NEXT_PUBLIC_APP_URL` in Vercel and redeploy.
3. Make sure the domain is in Firebase **Authentication > Settings > Authorized domains**.
4. If you use a custom domain, use it everywhere: `NEXT_PUBLIC_APP_URL`, the authorized domains, and every OAuth redirect URI.

**Preview deployments.** Vercel protects preview URLs with Vercel Authentication by default, which blocks QStash callbacks, so background jobs only work on the production domain. That's fine for normal use.

**Function duration.** Workflow steps that call AI or search APIs can take tens of seconds. If workflow logs in the Upstash console show timeouts, raise the maximum function duration in the Vercel project settings (Functions).

### Other hosts

On another host, run:

```bash
npm ci
npm run build
npm start
```

with all variables set in the environment for both the build and the server. Notes:

- Set `NEXT_PUBLIC_APP_URL` (there is no Vercel fallback).
- Run with `NODE_ENV=production` (`npm start` does). Off Vercel, that's what makes it a production deployment (`utils/isProductionDeployment.ts`): automations post replies and send notifications, and PostHog session recording and the Tinybird tracker load when their keys are set. On Vercel, only the production environment counts; preview deployments skip posting.
- Workflow routes build their callback URL from the request's `Host` and `X-Forwarded-Proto` headers (`utils/convertToRequest.ts`). Behind a reverse proxy, forward both, or QStash may be told to call an `http://` or internal address. `X-Forwarded-Proto` also marks the OAuth connection cookie `Secure`. Upstash Workflow also reads `UPSTASH_WORKFLOW_URL` to override the base URL used for callbacks.
- Google Cloud Tasks only works on Vercel (it authenticates with Vercel OIDC). Elsewhere, login tracking goes through QStash automatically.

## 11. Check that it works

1. Open the Vercel **Logs** for the deployment. On server start, the app logs one summary:
   - `Missing required env vars: ...` means a core variable is missing. Fix it before going further.
   - One line says which sign-up mode is active: `Sign-up is closed: ...` (the default), `Sign-up is limited to ALLOWED_SIGNUP_EMAILS...`, or a warning `Sign-up is open (OPEN_SIGNUP=true) and billing is off: ...`. See [Sign-up and access](#sign-up-and-access).
   - `N optional feature(s) are off. The rest of the app works without them:` lists each optional feature that is off and the variables that turn it on. This is expected.
2. Open your app URL. Signed-out visitors are sent to `/login` (unless you turned on the landing page). Go to `/signup` and create your account with email and password, or use Google. On a fresh install with sign-up closed, this first account is let in and becomes the owner; do it before anyone else can reach the URL.
3. Go through onboarding: create a project and add a keyword.
4. Adding a keyword starts one background job per keyword and platform. Open the Upstash console > **Workflow** (or **QStash** logs) and check that runs of `/api/app-workflows/process-mentions` succeed. The first mentions appear after a few minutes.
5. Open **Settings**. Anything that needs an optional service shows a "not configured" panel naming the variables to set.

## 12. Background jobs

All background work runs on Upstash Workflow, delivered by QStash. QStash signs each request, and the app verifies the signature before running anything.

| Route                                 | What runs there                                                                                                                                                               |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/app-workflows/[...workflow]`    | Mention fetching (`process-mentions`), enrichment, notifications, email digests, posting replies to X and Bluesky                                                             |
| `/api/automations/[id]/[...workflow]` | Automation runs, including the Reddit karma builder                                                                                                                           |
| `/api/sources/workflow/*`             | Indexing text and website knowledge sources                                                                                                                                   |
| `/api/jobs/[...job]`                  | One-off jobs enqueued with `utils/enqueueJob.ts`: posting a Reddit comment, deleting a source's data or some of its pages, generating or deleting an automation preview image |

Everything QStash calls lives under `NEXT_PUBLIC_APP_URL`, so that URL must be public over HTTPS and the signing keys must match the QStash account in `QSTASH_TOKEN`.

Some things happen directly inside the request that causes them, not as jobs: saving new mentions starts matching automations, sends Slack and Discord notifications and logs analytics events; deleting a keyword removes its automation triggers; creating an account sets up usage tracking and analytics.

### Mention fetching

Mentions are not fetched by a cron. Each keyword and platform pair has its own chain of `process-mentions` workflow runs:

1. Adding a keyword (or enabling a platform in workspace settings) starts a run for each platform the workspace can search (`utils/queueMentionFetchAndProcessing.ts`).
2. A run fetches new mentions, rates them with Gemini, optionally enriches them, saves them, and then sleeps.
3. When it wakes up, it starts the next run of the chain.

The sleep length is **48 hours** for most platforms (`MENTION_FETCH_INTERVAL_HOURS`) and **12 hours** for Bluesky (`BLUESKY_FETCH_INTERVAL_HOURS`), in whole hours (`domains/Mention/Mention.utils/mentionFetchSettings.ts`). Lower them for fresher results at the cost of more Exa, Tavily and Gemini usage, or raise them to spend less. A changed interval applies from each chain's next run.

Each follow-up run searches back over its platform's interval plus 2 hours (50 hours by default, 14 for Bluesky), so consecutive runs leave no gap. X and Reddit (Tavily) use the smallest Tavily time range that covers that window (`week` by default). Mentions already stored for the same keyword and platform (matched by normalised URL) are dropped before AI rating and enrichment, so the overlap costs nothing and creates no duplicates.

Each search returns at most `MAX_MENTIONS_FETCH_LIMIT` results: 100 by default in production, 10 when `NODE_ENV` isn't `production` (to keep development cheap). See [Cost settings](#what-it-costs-and-cost-settings).

If a chain stops (for example after a run fails all its retries), restart it with the `retrigger-app-workflow` or `trigger_mention_tasks` [admin script](#15-admin-scripts), or delete and re-add the keyword.

### Email digests

Email digests need the [email feature](#email-postmark). Users choose daily, weekly or never in their email preferences.

The digest workflow schedules itself: after each run it sleeps until 09:00 (server time, UTC on Vercel) on the next day (daily) or the next Monday (weekly), then starts the next run. **Nothing starts the first run automatically.** After deploying, start one chain per frequency with the `trigger-email-digest` admin script:

```bash
curl -X POST "https://my-remention.vercel.app/api/__admin_scripts__/trigger-email-digest" \
  -u "$ADMIN_USERNAME:$ADMIN_PASSWORD" \
  -H "Content-Type: application/json" \
  -d '{"frequency":"daily"}'

curl -X POST "https://my-remention.vercel.app/api/__admin_scripts__/trigger-email-digest" \
  -u "$ADMIN_USERNAME:$ADMIN_PASSWORD" \
  -H "Content-Type: application/json" \
  -d '{"frequency":"weekly"}'
```

Calling it again is safe. Only one chain per frequency keeps scheduling: a run that finds the next slot already claimed by another chain ends there. A workspace that got a digest of that frequency in the last 20 hours is skipped, so no duplicate emails go out. If you want a safety net that restarts a chain that stopped, you can call the same endpoint on a schedule (for example a QStash schedule that POSTs the body above with a basic `Authorization` header shortly after 09:00 UTC). Vercel Cron can't send a POST with basic auth, so it can't call this endpoint directly.

To test, send a digest for one workspace without scheduling anything:

```bash
curl -X POST "https://my-remention.vercel.app/api/__admin_scripts__/trigger-email-digest" \
  -u "$ADMIN_USERNAME:$ADMIN_PASSWORD" \
  -H "Content-Type: application/json" \
  -d '{"frequency":"weekly","isTestRun":true,"workspaceId":"<workspace-id>"}'
```

If email isn't configured, the run skips sending but still schedules the next one, so digests start once you add Postmark. Runs outside production never schedule a next run.

### Login tracking: QStash or Cloud Tasks

Login tracking (recording each sign-in) goes through a task queue picked by `utils/getCloudTasksClient.ts`:

- **Google Cloud Tasks**, on Vercel, when all `GCP_*` variables are set (the optional `cloudTasks` feature).
- **Direct HTTP calls**, in local development.
- **QStash**, everywhere else. This is the default and needs no setup.

## 13. Optional features

Each optional feature turns on when **all** of its variables are set (`constants/features.ts`). When it is off:

- the server logs it once in the startup summary,
- the UI shows a "not configured" panel naming the variables, with a link to where you get them,
- API routes for it answer `503` with the list of missing variables.

After adding variables in Vercel, redeploy.

Some features use paid services, scraping providers or platform APIs with their own terms. Read their pricing and terms before you enable them. Using them is your responsibility.

### X and Reddit mentions (Tavily)

- Variables: `TAVILY_API_KEY` ([app.tavily.com](https://app.tavily.com))
- Unlocks: searching X and Reddit for mentions. Exa doesn't index either site.
- Off: X and Reddit are not searched. Other platforms still work.
- Tavily is a paid search API (with a free allowance).

### Mention enrichment (BrightData)

- Variables: `BRIGHT_DATA_API_KEY` ([brightdata.com](https://brightdata.com/cp/setting/users))
- Unlocks: author, engagement and media details on mentions from X, LinkedIn, Reddit and Facebook, collected with BrightData's scraping datasets.
- Off: mentions keep the details the search provider returned.
- BrightData is paid, and this data is collected by scraping. Whether that's acceptable for your use under each platform's terms is for you to decide.

### Bluesky search

- Variables: `BLUESKY_HANDLE`, `BLUESKY_APP_PASSWORD` (any Bluesky account; create an app password at [bsky.app/settings/app-passwords](https://bsky.app/settings/app-passwords))
- Unlocks: searching Bluesky with its own API.
- Off: Bluesky mentions are found with Exa instead.

Connecting a Bluesky account to post replies needs no server keys: users enter their own app password in the app.

### Reddit API

- Variables: `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, and `REDDIT_USERNAME` (your Reddit username, added to the API user agent as Reddit asks)
- Create a **web app** at [reddit.com/prefs/apps](https://www.reddit.com/prefs/apps). Its redirect URI is the one in [Reddit account connection](#reddit-account-connection).
- Unlocks: Reddit mention enrichment, subreddit triggers in automations, and the Reddit karma builder.
- Off: Reddit mentions aren't enriched and subreddit triggers are unavailable.
- Reddit's Data API terms apply, including its rules for commercial use.

### Knowledge sources (Upstash Vector)

- Variables: `UPSTASH_VECTOR_REST_URL`, `UPSTASH_VECTOR_REST_TOKEN`
- Create an index at [console.upstash.com/vector](https://console.upstash.com/vector) **with a built-in embedding model** (hybrid is recommended). The app sends text and lets Upstash embed it.
- Unlocks: text sources that ground AI replies.
- Off: the Sources page shows "not configured" and replies skip source search.

### Website sources

- Variables: the knowledge sources variables plus `TAVILY_API_KEY`.
- Unlocks: crawling your website (with Tavily) into a knowledge source.
- Off: only text sources are available.

### Custom tone from URLs

- Variables: `TAVILY_API_KEY`
- Unlocks: building a custom tone from articles you link.
- Off: custom tones can still be created from pasted text.

### Connecting accounts: how OAuth works here

When a user clicks "Connect" for X, Reddit, Slack or Discord, the app first asks the server for a single-use `state` value (`/api/auth/oauth-state`), tied to the user, project and platform and valid for 15 minutes. It also sets a short-lived HttpOnly cookie (`remention_oauth_<platform>`, path `/api/auth`, `SameSite=Lax`, 15 minutes, `Secure` on HTTPS) that binds the connection to the browser that started it. The provider sends the `state` back to `/api/auth/<platform>`, which checks both. You only have to register the redirect URIs below.

**Each `NEXT_PUBLIC_*_REDIRECT_URI` must use the same host as the URL people open the app on.** Otherwise the callback can't see the cookie and connecting fails with `401`. For example, use `http://localhost:3000` for both the app and the redirect URIs (not `localhost` for one and `127.0.0.1` for the other), and the same `www` or bare domain in production. Behind a reverse proxy, forward `X-Forwarded-Proto` so the cookie is marked `Secure`.

Disconnecting an account or integration is allowed for workspace admins and for the member who connected it.

### X account connection

- Variables: `NEXT_PUBLIC_X_CLIENT_ID`, `X_CLIENT_SECRET`, `NEXT_PUBLIC_X_REDIRECT_URI`
- In the [X developer portal](https://developer.x.com/en/portal/dashboard), set up **User authentication** with OAuth 2.0, app type "Web App, Automated App or Bot", read and write permissions.
- Callback URI to register: `<NEXT_PUBLIC_APP_URL>/api/auth/x`, and set the same value as `NEXT_PUBLIC_X_REDIRECT_URI`.
- Unlocks: connecting X accounts to post replies in one click and from automations. Scopes requested: `tweet.read tweet.write users.read offline.access`.
- Off: replies can still be copied and posted by hand.
- Posting through the X API requires an X API plan that allows it.

### Reddit account connection

- Variables: `NEXT_PUBLIC_REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `NEXT_PUBLIC_REDDIT_REDIRECT_URI`. Use the same Reddit web app as the Reddit API (`NEXT_PUBLIC_REDDIT_CLIENT_ID` is the same value as `REDDIT_CLIENT_ID`).
- Redirect URI to register in the Reddit app: `<NEXT_PUBLIC_APP_URL>/api/auth/reddit`, and set the same value as `NEXT_PUBLIC_REDDIT_REDIRECT_URI`.
- Unlocks: connecting Reddit accounts to post comments in one click and from automations (scopes `identity submit edit`). Comments are posted by the `send-reddit-comment` background job, which also uses `REDDIT_CLIENT_ID` (for the API user agent and token refresh), so set up the Reddit API feature too.

### Slack notifications

- Variables: `NEXT_PUBLIC_SLACK_CLIENT_ID`, `SLACK_CLIENT_SECRET`, `NEXT_PUBLIC_SLACK_REDIRECT_URI`
- Create an app at [api.slack.com/apps](https://api.slack.com/apps). Under **OAuth & Permissions**, add the `incoming-webhook` scope and the redirect URL `<NEXT_PUBLIC_APP_URL>/api/auth/slack`. Slack requires HTTPS redirect URLs.
- Unlocks: sending new-mention notifications to a Slack channel.

### Discord notifications

- Variables: `NEXT_PUBLIC_DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`, `NEXT_PUBLIC_DISCORD_REDIRECT_URI`, `DISCORD_BOT_TOKEN`
- Create an application with a bot at [discord.com/developers/applications](https://discord.com/developers/applications). Copy the client ID and secret from **OAuth2**, add the redirect `<NEXT_PUBLIC_APP_URL>/api/auth/discord`, and copy the bot token from **Bot**.
- Unlocks: sending new-mention notifications to a Discord channel.

### AI humaniser

- Variables: `AI_TEXT_HUMANIZER_EMAIL`, `AI_TEXT_HUMANIZER_PASSWORD` (an account at [ai-text-humanizer.com](https://ai-text-humanizer.com))
- Unlocks: automatic humanising of replies, including the humaniser step in automations.
- Off: automatic humanising returns the text unchanged; the automation step falls back to manual rules.

### Email (Postmark)

- Variables: `POSTMARK_SERVER_TOKEN` ([account.postmarkapp.com/servers](https://account.postmarkapp.com/servers)), `EMAIL_FROM_ADDRESS`
- `EMAIL_FROM_ADDRESS` must be a sender signature or domain verified in Postmark. Use either `notifications@example.com` (shown as "<app name> &lt;notifications@example.com&gt;") or a full `Name <notifications@example.com>`.
- Unlocks: email digests and credit notifications. Remember to [start the digest chains](#email-digests).
- Off: nothing is emailed. Workspace invites still work through the invite link.
- Password reset emails are sent by Firebase Authentication, not Postmark. Customise them in Firebase console > Authentication > Templates.

### Event analytics (Axiom)

- Variables: `AXIOM_API_TOKEN` (an API token with ingest and query access at [app.axiom.co](https://app.axiom.co))
- Create the datasets `mentions-prod` and `credits-prod` (and `mentions-dev`, `credits-dev` for local development). The names are set in `utils/axiom.ts`.
- Unlocks: logging mention and credit events, which powers the stats in email digests.
- Off: digest stats are empty.

### Reply analytics (Tinybird)

- Variables: `TINYBIRD_API_KEY` (read and append access); optionally `NEXT_PUBLIC_TINYBIRD_TRACKER_TOKEN` for Tinybird web analytics.
- Push the data source and pipe in `tinybird/` to a Tinybird workspace on the default `api.tinybird.co` host (with the Tinybird CLI).
- Unlocks: the charts on the overview page.

### Product analytics

- PostHog: `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`
- Google Analytics for Firebase: `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`

All off by default. If you turn any on for a public instance, update your privacy policy.

### Object storage (S3-compatible)

- Variables: `STORAGE_ENDPOINT` (S3 API endpoint including the bucket, e.g. `https://<account-id>.r2.cloudflarestorage.com/<bucket>`), `STORAGE_BASE_URL` (the bucket's public URL), `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`
- Tested with Cloudflare R2 ([token docs](https://developers.cloudflare.com/r2/api/s3/tokens)).
- Unlocks: offloading large workflow payloads, and storing automation preview images (see the next feature).
- Off: large workflow payloads stay in Upstash Redis.

### Automation preview images

- Variables: `BROWSERLESS_URL`, `BROWSERLESS_TOKEN`, plus the four object storage variables above.
- Needs a headless browser with a Browserless-compatible `/screenshot` endpoint: [Browserless](https://www.browserless.io) cloud, or the self-hosted `ghcr.io/browserless/chromium` image (`BROWSERLESS_TOKEN` is then its `TOKEN`). See the [screenshot API docs](https://docs.browserless.io/rest-apis/screenshot-api).
- The browser must be able to open `NEXT_PUBLIC_APP_URL`: it loads a hidden page of your app, protected by a token derived from `COOKIE_SECRET_CURRENT`.
- Unlocks: a screenshot of each automation on its card, regenerated (at most every few minutes) when the flow changes, by the `automation-preview-image` job.
- Off: automation cards show a placeholder.

### Google Cloud Tasks

- Variables: `GCP_PROJECT_ID`, `GCP_PROJECT_NUMBER`, `GCP_SERVICE_ACCOUNT_EMAIL`, `GCP_SERVICE_ACCOUNT_AUDIENCE`, `GCP_WORKLOAD_IDENTITY_POOL_ID`, `GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID`
- Only works on Vercel, authenticated with Vercel OIDC: follow [vercel.com/docs/oidc/gcp](https://vercel.com/docs/oidc/gcp).
- Create a queue named `login-tracking` in `us-central1` of the Google Cloud project behind your Firebase project (`NEXT_PUBLIC_FIREBASE_PROJECT_ID`).
- Unlocks: queuing login tracking in Cloud Tasks. Nothing else uses it.
- Off (the default): login tracking goes through QStash. Most self-hosters don't need this.

### Automation webhooks

Automation webhook steps need no setup. For safety, the URL must be `http` or `https` and resolve to a public address: loopback, private (RFC 1918), link-local (including cloud metadata at `169.254.169.254`), CGNAT, multicast, reserved and private IPv6 ranges are refused. The request goes to an address that passed this check (IPv4 first, then the next address if a connection can't be made), so DNS can't be switched between the check and the request. The receiver's response body is never stored or shown, only its status code.

Up to 3 redirects are followed, and every redirect target goes through the same checks. A `307` or `308` redirect resends the same request (method and body); a `303`, or a `301`/`302` after a POST, is followed with a `GET` without the body, as browsers' `fetch` does. A redirect to another site drops the `Authorization` header. A fourth redirect, or a redirect to a refused address, counts as a failed delivery.

To send webhooks to services on your own network (for example n8n on `localhost` or your LAN), set `ALLOW_PRIVATE_WEBHOOK_URLS=true`. Redirect targets may then be on your network too; the `http`/`https` rule still applies. Leave it unset on any instance other people use: it lets any member make your server send requests to your internal network.

### Firebase App Check

- Variables: `NEXT_PUBLIC_FIREBASE_CAPTCHA_PUBLIC_KEY` (a reCAPTCHA v3 site key, see [App Check docs](https://firebase.google.com/docs/app-check/web/recaptcha-provider))
- Unlocks: App Check in the browser (not on localhost).

### Other optional variables

- `NEXT_PUBLIC_CRISP_WEBSITE_ID`, `NEXT_PUBLIC_COOKIEYES_SITE_ID`, `NEXT_PUBLIC_FACEBOOK_PIXEL_ID`: chat widget, cookie banner and Meta Pixel on the marketing pages.
- `NEXT_PUBLIC_DATABASE_URL`: Realtime Database URL. No feature uses it.
- `NEXT_PUBLIC_MOBILE_NOTICE_VIDEO_URL`: an embeddable video URL (for example a Loom or YouTube embed link) for the "not optimised for mobile" notice. Hidden when empty.

## 14. Instance settings

| Variable                                                                                                                                                          | Default               | Purpose                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_NAME`                                                                                                                                            | `Remention`           | Product name in the UI, emails and page titles.                                                                                           |
| `NEXT_PUBLIC_SUPPORT_EMAIL`                                                                                                                                       | empty (hidden)        | Contact address shown in the app.                                                                                                         |
| `NEXT_PUBLIC_SHOW_LANDING_PAGE`                                                                                                                                   | empty (off)           | `true` shows the original marketing landing page at `/`. Off, `/` sends signed-out visitors to `/login` and signed-in users into the app. |
| `NEXT_PUBLIC_ASSETS_BASE_URL`                                                                                                                                     | empty (same origin)   | Where large media (onboarding video, images, animations) is loaded from. See [Media assets](#media-assets).                               |
| `NEXT_PUBLIC_SOCIAL_X_URL`, `NEXT_PUBLIC_SOCIAL_LINKEDIN_URL`, `NEXT_PUBLIC_SOCIAL_YOUTUBE_URL`, `NEXT_PUBLIC_DISCORD_INVITE_URL`, `NEXT_PUBLIC_DEMO_BOOKING_URL` | empty (hidden)        | Links in the footer and menus.                                                                                                            |
| `ALLOWED_SIGNUP_EMAILS`, `OPEN_SIGNUP`                                                                                                                            | empty (closed)        | See [Sign-up and access](#sign-up-and-access).                                                                                            |
| `OPERATOR_EMAIL`                                                                                                                                                  | empty                 | Where data deletion requests are emailed. See [Data deletion requests](#data-deletion-requests).                                          |
| `SELF_HOSTED_MAX_*`                                                                                                                                               | see [Limits](#limits) | Workspace, project, keyword, automation and member limits.                                                                                |
| `BILLING_ENABLED`                                                                                                                                                 | `false`               | See below.                                                                                                                                |

All `NEXT_PUBLIC_*` values and `BILLING_ENABLED` are baked in at build time: redeploy after changing them.

With the landing page off, a signed-in user who belongs to no workspace (for example, someone whose access was revoked) sees a "No workspace yet" page at `/` instead of being redirected.

### Media assets

Videos, images and Rive animations ship with the app in `public/` (`public/remention/videos`, `public/remention/images`, `public/animations`) and load from the same origin by default. Set `NEXT_PUBLIC_ASSETS_BASE_URL` (no trailing slash) only if you want to serve the same paths from a CDN or bucket instead, then redeploy.

The app serves images as-is (`images.unoptimized` in `next.config.js`), so there are no image domains to configure.

`public/manifest.json` is a static file: if you rename the app, edit its `name` and `short_name` by hand (it doesn't read `NEXT_PUBLIC_APP_NAME`).

### Data deletion requests

The `/data-deletion` page stores each request in the Firestore collection `data_deletion_requests` with status `pending`, and logs a warning with the request ID. If `OPERATOR_EMAIL` is set and the [email feature](#email-postmark) is on, the request is also emailed there. Process requests by hand: delete the account and its data, then set the request's status to `completed`.

### Legal pages

The Privacy Policy (`/privacy-policy`) and Terms of Service (`/terms-of-service`) pages were written for the hosted product and now refer to "the operator of this instance". If anyone other than you uses your instance, you are the operator: review both pages (`features/PrivacyPolicy/index.tsx`, `features/TermsOfService/index.tsx`) and adapt them to your situation, jurisdiction and the services you enabled. They are not legal advice.

### Billing

`BILLING_ENABLED` controls plans, limits and AI credits (`utils/isBillingEnabled.ts`).

- `false` or empty (default): self-hosted mode. There are no plans or credits, pricing, checkout and billing settings are hidden, and every workspace gets the [limits](#limits) below.
- `true`: the original hosted billing with Lemon Squeezy (plans, credits, `LEMONSQUEEZY_WEBHOOK_SECRET`). It depends on the original company's store and product setup and **is not supported for self-hosting**.

Because the app inlines it at build time, a change needs a rebuild.

### Limits

With billing off, every workspace gets the limits of the old paid "max" plan. Raise (or lower) them with these variables and restart the server. They're read on each request and override what is stored on existing workspaces, so no migration is needed.

| Variable                               | Default | Limit                             |
| -------------------------------------- | ------- | --------------------------------- |
| `SELF_HOSTED_MAX_WORKSPACES`           | `1`     | Workspaces one user can create    |
| `SELF_HOSTED_MAX_PROJECTS`             | `6`     | Projects per workspace            |
| `SELF_HOSTED_MAX_KEYWORDS_PER_PROJECT` | `20`    | Keywords per project              |
| `SELF_HOSTED_MAX_AUTOMATIONS`          | `10`    | Published automations per project |
| `SELF_HOSTED_MAX_WORKSPACE_MEMBERS`    | `10`    | Members per workspace             |

- Values must be whole numbers of at least 1; anything else (empty, a typo) keeps the default.
- The app shows the real numbers ("3 / 20" keywords, "up to 10 members"). When a limit is reached, the popup names the variable to raise instead of offering an upgrade.
- The keyword limit is checked on the server when a project is created, when keywords are added to a project and when a keyword is created. A project already above a lowered limit keeps its keywords and can still be edited or trimmed; it just can't add more. Replacing a keyword (one for one) is always allowed.
- Regardless of plan, one API request can send at most 1000 keywords for a project, and the mentions API returns at most 100 mentions per page.

### What it costs and cost settings

Rough **approximate** per-keyword monthly costs at the **default** settings, to help you size an instance. Prices change: check the Exa, Tavily and Gemini pricing pages. Assumptions: Exa search at $5 per 1,000 requests for 1-25 results and $25 per 1,000 for 26-100 results, Exa page text at $1 per 1,000 pages; Tavily basic search at 1 credit (about $0.008 pay-as-you-go); a Flash-class Gemini model at about $0.30 per million input tokens and $2.50 per million output tokens (thinking tokens bill as output).

Each keyword is searched on 7 platforms per run: Facebook, Threads, LinkedIn and YouTube through Exa; X and Reddit through Tavily; Bluesky through its free API (Exa only as a fallback). Follow-up runs happen every 48 hours, so about 15 runs a month.

| Item          | Per keyword per month (approximate)             | How it adds up                                                                                                                                                                         |
| ------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exa           | up to about $4.50                               | 4 searches per run (about 60 a month), each asking for 100 results. LinkedIn and YouTube also fetch page text. Worst case: 2 × 15 × ($0.025 + 100 × $0.001) + 2 × 15 × $0.025 ≈ $4.50. |
| Tavily        | about $0.25 (or free within Tavily's allowance) | 2 searches per run, about 30 credits a month.                                                                                                                                          |
| Gemini rating | typically $1-3, up to about $7                  | Up to 100 new posts per platform per run, rated in batches of 10 (about $0.007 a batch at ~400 tokens per post). Searches rarely return 100 new posts in a 50-hour window.             |
| **Total**     | **about $3-6 typical, about $12 worst case**    | Plus optional BrightData enrichment (billed per record) and whatever AI chats and automations your users run. At the default limits one workspace can hold 6 × 20 = 120 keywords.      |

The defaults are the app's normal behaviour. These settings lower the cost; all are optional and leaving them empty keeps the defaults:

| Variable                                                           | Default                         | Effect                                                                                                                                                                                                      |
| ------------------------------------------------------------------ | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MENTION_FETCH_INTERVAL_HOURS`                                     | `48`                            | Hours between follow-up searches (all platforms but Bluesky). Every cost above scales with runs per month, e.g. `72` cuts them by a third.                                                                  |
| `BLUESKY_FETCH_INTERVAL_HOURS`                                     | `12`                            | The same for Bluesky (its own API is free; this mostly affects Gemini rating).                                                                                                                              |
| `MAX_MENTIONS_FETCH_LIMIT`                                         | `100` (`10` outside production) | Most results per search (Exa, Tavily, Bluesky). `25` or less uses Exa's cheaper tier and means fewer pages and ratings.                                                                                     |
| `MENTION_TEXT_MAX_CHARACTERS`                                      | no cap                          | Most characters of page text Exa returns per result.                                                                                                                                                        |
| `MENTION_RATING_TEXT_MAX_CHARACTERS`                               | no cap                          | Truncates each post's text before AI rating (e.g. `2000`). Helps with long YouTube and LinkedIn pages.                                                                                                      |
| `AI_MODEL_RATING`                                                  | `AI_MODEL_DEFAULT`              | Model for relevance rating, e.g. `gemini-2.5-flash-lite`.                                                                                                                                                   |
| `AI_CLASSIFICATION_THINKING_BUDGET`                                | model default                   | Thinking tokens for rating, guardrails, source formatting, description cleanup and keyword suggestions. `0` turns thinking off where the model allows it (2.5 Pro: min 128).                                |
| `AI_MAX_MEDIA_ITEMS`                                               | no cap                          | Most images/videos from a post sent to the AI in one automation step. `0` sends none.                                                                                                                       |
| `AI_RATE_LIMIT_PER_MINUTE`                                         | `30`                            | Per-user requests per minute across the AI routes (chats, automation test runs and re-runs, prompt refinement, suggested project metadata, tone creation). Over it the API answers `429`. `0` turns it off. |
| `SUBREDDIT_POLL_INTERVAL_MINUTES`                                  | `30`                            | Minutes between subreddit polls for subreddit-triggered automations.                                                                                                                                        |
| `SELF_HOSTED_MAX_PROJECTS`, `SELF_HOSTED_MAX_KEYWORDS_PER_PROJECT` | `6`, `20`                       | Cap how many keywords can be searched. See [Limits](#limits).                                                                                                                                               |

Also: turn off platforms you don't need in each project's settings, and keep sign-up closed or allowlisted (the default) so strangers can't add keywords on your API keys. Numeric settings that are empty or invalid keep their default.

## 15. Admin scripts

`pages/api/__admin_scripts__/` holds maintenance endpoints. They have no UI: call them with `curl` (or any HTTP client) using HTTP basic auth with `ADMIN_USERNAME` and `ADMIN_PASSWORD` (`utils/checkBasicAuth.ts`). When those variables are not set, the endpoints refuse every request.

```bash
curl -X POST "https://my-remention.vercel.app/api/__admin_scripts__/<script>" \
  -u "$ADMIN_USERNAME:$ADMIN_PASSWORD" \
  -H "Content-Type: application/json" \
  -d '{ ... }'
```

These are the scripts:

| Endpoint                 | Method | Body or query                                                                                                                                                                                         | Does                                                                                                                                             |
| ------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `trigger-email-digest`   | POST   | `frequency` (`daily` or `weekly`), optional `workspaceId`, `isTestRun`, `batchSize`                                                                                                                   | Starts an email digest chain. See [Email digests](#email-digests).                                                                               |
| `trigger_mention_tasks`  | POST   | `userId`, optional `workspaceId`, `keywordId`, `platform`                                                                                                                                             | Starts mention fetching for a user's workspaces, or for one keyword (and platform).                                                              |
| `retrigger-app-workflow` | POST   | `workflowName: "process-mentions"`, `type` (`fetch_and_process_keyword_mentions` or `subsequent_keyword_task`), `keywordId`, `projectId`, `workspaceId`, `platform`, optional `skipAgentsAtWorkCheck` | Restarts a mention-fetching chain for one keyword and platform.                                                                                  |
| `get_latest_mentions`    | GET    | optional `?workspaceId=`, `keywordIds=` (comma-separated), `platforms=`, `limit=`                                                                                                                     | Shows the latest mention per keyword and platform. Useful to check that fetching is running.                                                     |
| `manage-x-post-workflow` | POST   | `action` (`cancel`, `retrigger`, `cancel_and_retrigger`) and the fields in the file                                                                                                                   | Cancels or restarts a scheduled X reply.                                                                                                         |
| `add_user_to_workspace`  | PATCH  | `email`, `workspaceId`, optional `role` (`admin` or `member`)                                                                                                                                         | Adds an existing user to a workspace. See [API calls return `401` for a user who can sign in](#api-calls-return-401-for-a-user-who-can-sign-in). |

Read each file before using it; the validation schema at the top lists the exact fields.

To re-run an automation's workflow (for example after a failed run), signed-in users can call `POST /api/automations/<automation-id>/reprocess-workflow` for automations in their own workspaces. It authenticates like the app's other API routes (the session cookie or an `Authorization: Bearer <Firebase ID token>` header), not with basic auth. The body is described at the top of `pages/api/automations/[id]/reprocess-workflow.ts`.

## 16. Local development

Local development runs the app against the **Firebase emulators**, never against your real database. Two guards enforce this:

- In development mode (`npm run dev`), every authenticated API route answers `401` unless `FIRESTORE_EMULATOR_HOST` is set, and the server logs `Please do not call the production database. Set up your local emulator.` (`middleware/validateSecretRequest.ts`).
- On `localhost`, the browser connects to the Auth emulator at `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` (`utils/initializeFirebase.ts`). The browser only uses Firebase Auth; Firestore is used from the server, through `FIRESTORE_EMULATOR_HOST`.

Upstash Redis, Exa and Gemini have no emulators: local development uses real accounts. Use a separate Upstash Redis database for development. QStash has a local development server (below).

The startup summary described in [Check that it works](#11-check-that-it-works) prints in the `npm run dev` terminal.

### Try it locally without a Firebase project

The emulators don't need a real Firebase project. With a project ID that starts with `demo-`, the Firebase CLI runs them without `firebase login` and never contacts a real project. You can skip [section 4](#4-create-the-firebase-project).

1. In `.env.local`, set the Firebase variables of the Core section to placeholders:

   ```bash
   NEXT_PUBLIC_FIREBASE_API_KEY=demo-api-key
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=demo-remention.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-remention
   NEXT_PUBLIC_FIREBASE_APP_ID=1:000000000000:web:0000000000000000
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=000000000000
   FIREBASE_SERVICE_ACCOUNT_CLIENT_EMAIL=fake@demo-remention.iam.gserviceaccount.com
   ```

2. The admin SDK still needs a private key in the right format, but the emulators never check it. Generate a throwaway key; this command writes it into the `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY=` line of `.env.local` (run it from the repository root):

   ```bash
   node -e "const fs=require('fs');const {generateKeyPairSync}=require('crypto');const {privateKey}=generateKeyPairSync('rsa',{modulusLength:2048});const line=\"FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY='\"+JSON.stringify(privateKey.export({type:'pkcs8',format:'pem'}))+\"'\";const env=fs.readFileSync('.env.local','utf8');fs.writeFileSync('.env.local',env.replace(/^FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY=.*$/m,()=>line))"
   ```

3. Fill in the cookie secrets ([Cookie secrets](#cookie-secrets)), Upstash Redis, Exa and Gemini as usual, then follow the steps below. In [Run](#3-run), start the emulators with the demo project instead of `npm run start-emulators`:

   ```bash
   firebase emulators:start --project demo-remention
   ```

### 1. Environment

Fill in the emulator lines at the bottom of `.env.local` (the "Development and emulators" section; `NEXT_PUBLIC_APP_URL` is at the top). They are already in the file, so don't add them again, or the keys are duplicated. The ports come from `firebase.json`:

```bash
NEXT_PUBLIC_APP_URL=http://localhost:3000
FIREBASE_AUTH_EMULATOR_HOST=localhost:9098
NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=localhost:9098
FIRESTORE_EMULATOR_HOST=localhost:8081
```

If you change the emulator ports in `firebase.json`, update these three variables to match. No other port is hard-coded. With a real Firebase project, the admin SDK still initialises with your service account, even with emulators.

### 2. Background jobs: the local QStash server

Every background job goes through QStash, and QStash can't reach `localhost`. Run the QStash development server, which the app talks to when `QSTASH_URL` is set:

```bash
npx @upstash/qstash-cli dev -log-port 8082
```

`-log-port 8082` matters: the server also starts a log server on the port after its own (8081 by default), which is the Firestore emulator's port. Without the flag, whichever of the two starts second fails.

It prints a URL (by default `http://127.0.0.1:8080`), a token and two signing keys. In `.env.local`, fill in `QSTASH_URL` at the bottom and the three QStash values in Core:

```bash
QSTASH_URL=http://127.0.0.1:8080
QSTASH_TOKEN=<token printed by the dev server>
QSTASH_CURRENT_SIGNING_KEY=<printed>
QSTASH_NEXT_SIGNING_KEY=<printed>
```

Keep `QSTASH_URL` exactly as printed (`127.0.0.1` is fine there). Only the app's own address needs to be `localhost` (see the note on redirect URIs below).

Alternative: expose `localhost:3000` with a tunnel (for example `cloudflared` or `ngrok`), set `NEXT_PUBLIC_APP_URL` to the tunnel URL, and use your real QStash credentials with `QSTASH_URL` empty.

Login tracking skips the queue in development and calls its handler directly.

### 3. Run

Start three processes in separate terminals:

```bash
# Terminal 1: Firebase emulators (Auth 9098, Firestore 8081, Storage 9198, UI 4001)
npm run start-emulators
# Without a Firebase project: firebase emulators:start --project demo-remention
```

```bash
# Terminal 2: local QStash
npx @upstash/qstash-cli dev -log-port 8082
```

```bash
# Terminal 3: the app (next dev)
npm run dev
```

- App: http://localhost:3000
- Emulator UI (users, Firestore data): http://localhost:4001

Sign up with any email: accounts live in the Auth emulator, and Google sign-in shows a fake account picker. The first account on an empty emulator is let in even though sign-up is closed; set `OPEN_SIGNUP=true` in `.env.local` if you want to create more test accounts. Emulator data is lost when the emulators stop unless you start them with `firebase emulators:start --import .firebase-emulator-data --export-on-exit` (`.firebase-emulator-data/` is ignored by git).

Open the app at the same host as your redirect URIs (`http://localhost:3000` with the defaults in `.env.example`), or connecting accounts fails (see [Connecting accounts](#connecting-accounts-how-oauth-works-here)).

For tests, linting and code conventions, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## 17. Updating your instance

When you pull new code:

1. Run `npm install` if `package-lock.json` changed.
2. Redeploy the web app (Vercel deploys automatically on push to the production branch).
3. If `firestore.rules` or `firestore.indexes.json` changed, run `firebase deploy --only firestore`.
4. Compare `.env.example` with your settings for new variables.

If you set up an earlier copy of this repository, note that sign-up is now closed by default (set `OPEN_SIGNUP=true` or `ALLOWED_SIGNUP_EMAILS` to keep it open; invite links keep working) and that self-hosted workspaces now have [limits](#limits).

If you deployed an older version that used Firebase Cloud Functions (a `functions/` folder), those functions are no longer needed: their work now runs in the app. Delete them from Firebase console > Functions, or with `firebase functions:delete <name>`, so the same events aren't handled twice.

## 18. Security notes

- **Keep sign-up closed or allowlisted** (the default) unless you really want an open instance. With `OPEN_SIGNUP=true`, anyone who can reach your URL can use your API keys up to the [limits](#limits). Sign up as the owner right after the first deploy. Watch Firebase console > Authentication > Users, disable accounts you don't recognise there, and set spending limits with your API providers.
- Only workspace admins can delete projects, remove members and regenerate the invite link. Regenerate it if a link was shared too widely.
- Leave `ALLOW_PRIVATE_WEBHOOK_URLS` unset unless the instance is yours alone (see [Automation webhooks](#automation-webhooks)).
- `firestore.rules` and `storage.rules` deny all browser access; the app only uses Firestore through the server.
- Keep `ADMIN_USERNAME` and `ADMIN_PASSWORD` long and random. The admin scripts can start background jobs and add users to any workspace.
- Keep the QStash signing keys set. Without them, the workflow and job routes refuse to run outside development.
- Rotate `COOKIE_SECRET_CURRENT` by moving the old value to `COOKIE_SECRET_PREVIOUS`, never by replacing both at once.
- Never commit `.env.local` or the service account JSON file. If a key leaks, rotate it in the provider's dashboard and redeploy.

## 19. Troubleshooting

#### The server log says `Missing required env vars: ...`

A core variable is missing in that environment. On Vercel, check the variable is set for the right environment (Production or Preview), then redeploy.

#### The build fails during "Collecting page data"

Usually `UPSTASH_REDIS_REST_URL is not defined in environment variables`, a Firebase error, or a `JSON.parse` error. The core variables must be available at **build** time. See [Things that are decided at build time](#things-that-are-decided-at-build-time).

#### `SyntaxError: Unexpected token '-', "-----BEGIN "... is not valid JSON`

`FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY` is a raw PEM key instead of a JSON string. Regenerate it with the one-liner in [The private key format](#the-private-key-format-read-this-its-the-most-common-setup-mistake). The value must start with `"-----BEGIN` (with the double quote).

#### `Failed to parse private key`, `Invalid PEM formatted message` or `invalid_grant`

The key is JSON but its line breaks are wrong: the `\n` sequences were turned into real line breaks, or escaped twice (`\\n`). Regenerate the value with the one-liner. In `.env.local` keep the outer single quotes; in Vercel remove them. `invalid_grant` can also mean the key was deleted in Google Cloud; generate a new one.

#### Every API call returns `401` in local development

You are running in development mode (`npm run dev`) without `FIRESTORE_EMULATOR_HOST`; the server log says "Please do not call the production database". Start the emulators and set the emulator variables (see [Local development](#16-local-development)).

#### API calls return `401` for a user who can sign in

Unless sign-up is open (`OPEN_SIGNUP=true` without `ALLOWED_SIGNUP_EMAILS`), accounts that belong to no workspace are refused. Add the user to a workspace with the `add_user_to_workspace` admin script, or send them an invite link.

#### Sign-up says it's "closed" or "limited to approved email addresses"

"Closed" is the default: only the first account and people with an invite link can join. Send the person an invite link, or set `ALLOWED_SIGNUP_EMAILS` (or `OPEN_SIGNUP=true`) and redeploy. See [Sign-up and access](#sign-up-and-access).

"Limited to approved email addresses" means the email isn't in `ALLOWED_SIGNUP_EMAILS`. Add it (or its `@domain`) and redeploy, or invite the person. For Google sign-in, the Google account's email must also be verified.

#### "Limit reached" when adding a project, keyword, automation or member

Self-hosted workspaces have [limits](#limits). Raise the variable the message names (for example `SELF_HOSTED_MAX_PROJECTS`) and restart.

#### Login on localhost fails with `auth/network-request-failed`, or the browser calls `http://undefined`

On `localhost` the browser always connects to the Auth emulator. Start it with `npm run start-emulators` and set `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` and `FIREBASE_AUTH_EMULATOR_HOST`.

#### Signing in works, but every page sends you back to the login page

The session cookie is `Secure`, so the browser only keeps it over HTTPS. `http://localhost` is the exception browsers make for local development; any other plain-HTTP address (a LAN IP, a custom local hostname) loses the cookie. Serve the app over HTTPS, or use `http://localhost` locally.

#### Google sign-in fails with `auth/unauthorized-domain`

Add your domain in Firebase console > Authentication > Settings > Authorized domains.

#### The mentions page says "Mentions can't be rated right now"

Gemini answered `401` or `403`: the API key is wrong, revoked, or the Gemini API is disabled for its Google project. The server log names the variable to check (`GEMINI_API_KEY`, or `GOOGLE_GENERATIVE_AI_API_KEY`). Mentions are still searched but not saved until the key works; the next scheduled fetch picks up automatically after you fix it and redeploy. Onboarding shows "No keyword suggestions" for the same reason.

#### No mentions appear

1. Check the startup log for missing core variables.
2. In the Upstash console, look at Workflow runs or QStash logs for `/api/app-workflows/process-mentions`. If requests fail to deliver, `NEXT_PUBLIC_APP_URL` is wrong, not public, or behind Vercel Deployment Protection. Redeploy after fixing it (it's a build-time value).
3. If requests are delivered but answer `500` with "Workflow signing keys are not configured", set `QSTASH_CURRENT_SIGNING_KEY` and `QSTASH_NEXT_SIGNING_KEY` and redeploy.
4. X and Reddit need `TAVILY_API_KEY`; the other platforms use Exa. Check that your Exa and Gemini keys have credit.
5. If runs fail inside a step, the error is in the Vercel function logs.
6. Each keyword is fetched again only every 12 to 48 hours by default (see [Mention fetching](#mention-fetching)).

#### Workflow requests fail with `Failed to verify that the Workflow request comes from QStash`

The signing keys in the app don't match the QStash account that sent the request. Common causes: the local dev server's keys were copied to production, keys were rotated in the Upstash console, or the token and the keys come from different Upstash accounts. Copy all three values again from the same QStash page and redeploy.

#### Workflow requests fail with `Failed to authenticate Workflow request`

Upstash Workflow raises this when a call can't be matched to the run it belongs to. The link in the message explains the usual cause (code outside `context.run` that behaves differently between calls). If it only affects runs that were in flight during a deploy, restart the affected chains with the `retrigger-app-workflow` admin script.

#### Automations or notifications stopped after rotating the cookie secret

Workflow steps call some API routes with a token derived from the cookie secrets. If you replaced both `COOKIE_SECRET_CURRENT` and `COOKIE_SECRET_PREVIOUS`, runs started before the change fail. Restart them, and next time keep the old value in `COOKIE_SECRET_PREVIOUS`.

#### A Firestore query fails with `FAILED_PRECONDITION: The query requires an index`

`firestore.indexes.json` holds the indexes the app needs, but they only exist in your project after `firebase deploy --only firestore`, and new indexes take a few minutes to build. Run the deploy, wait, and retry. If a query still needs an index that isn't in the file, the error message contains a link to the Firebase console that creates the missing index in one click. Open it, wait a few minutes for the index to build, and retry. You can export the result with `firebase firestore:indexes > firestore.indexes.json` to keep it in the repository.

#### OAuth connection fails with "redirect_uri mismatch" or "invalid redirect"

The redirect URI registered with X, Reddit, Slack or Discord must match the `NEXT_PUBLIC_*_REDIRECT_URI` value exactly: same scheme (`https`), domain, path (`/api/auth/x`, `/api/auth/reddit`, `/api/auth/slack`, `/api/auth/discord`) and no trailing slash. These variables are baked in at build time, so redeploy after changing them.

#### OAuth connection fails with `401` after returning from the provider

The callback couldn't see the cookie set when you clicked "Connect". The `NEXT_PUBLIC_*_REDIRECT_URI` must use the same host as the URL you opened the app on (`localhost` vs `127.0.0.1`, `www` vs bare domain). Also make sure you finished in the same browser you started in. See [Connecting accounts](#connecting-accounts-how-oauth-works-here).

#### An automation webhook step fails with a blocked URL

The webhook URL resolves to a private or internal address, or isn't `http`/`https`. See [Automation webhooks](#automation-webhooks); for services on your own network set `ALLOW_PRIVATE_WEBHOOK_URLS=true`.

#### OAuth connection fails after a long wait on the provider's page

The single-use `state` expires after 15 minutes and can only be used once. Click "Connect" again.

#### A feature still shows "not configured" after adding its variables

The flags are read when the server starts: redeploy. If the panel lists a variable you think you set, check its exact name and that it isn't empty. A feature needs **all** of its variables.

#### Automation preview images never appear

Check the startup log for the "Automation preview images" feature, then the Vercel logs of `/api/jobs/automation-preview-image`. The browser at `BROWSERLESS_URL` must reach `NEXT_PUBLIC_APP_URL` (a Browserless container on your laptop can't open `localhost` of the host without extra network settings).

#### Emails are not sent

Check the email feature is on (startup log), that `EMAIL_FROM_ADDRESS` is verified in Postmark, and that you started the digest chains (see [Email digests](#email-digests)). Users who chose "never" get no digest.
