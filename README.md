# Remention

Remention is an AI social-listening app. You give it keywords, it searches social platforms for conversations that match them, rates each mention for relevance, and helps you write replies.

Remention was a commercial hosted product built by BestRegards, Inc. The company is winding down and has released the full source code under the MIT license so that existing customers, and anyone else, can run their own copy.

There is no hosted version and no official support. This repository is provided as is.

## What it does

- **Keyword monitoring.** Tracks your keywords on X, Reddit, LinkedIn, Facebook, Bluesky and Threads. Each keyword is searched on a schedule in the background, and new mentions are rated high, medium or low relevance.
- **AI replies.** Generates a reply to any mention, based on your project description and the conversation.
- **Mention chat.** Ask the AI follow-up questions about a mention, or ask it to rework a reply.
- **Custom tone.** Teach the AI your writing style from pasted text or from articles you link.
- **Labels.** Tag and filter mentions.
- **Knowledge sources.** Add text or crawl your website so replies are grounded in your own content.
- **Automations.** A visual editor for flows such as "new mention or new subreddit post → generate a reply → check it with a guardrail → humanise it → post it or send it to a webhook".
- **Integrations.** Connect X, Reddit and Bluesky accounts to post replies in one click, and Slack or Discord channels to get notified about new mentions.
- **Email digests.** Daily or weekly summaries of new mentions.
- **Workspaces and teams.** Projects grouped in workspaces, team invites by link, admin and member roles.

## Tech stack

| Part            | Technology                                                       |
| --------------- | ---------------------------------------------------------------- |
| Web app         | Next.js 13 (Pages Router), React 18, Mantine 6, TypeScript       |
| Auth            | Firebase Authentication (email and password, Google)             |
| Database        | Cloud Firestore                                                  |
| Background jobs | Upstash Workflow and QStash                                      |
| Cache           | Upstash Redis                                                    |
| Mention search  | Exa (optionally Tavily for X and Reddit)                         |
| AI              | Google Gemini through the Vercel AI SDK                          |
| Hosting         | Vercel (or any Node.js 24 host); Firebase for Auth and Firestore |

## Services you need

Four services are required. Everything else is optional: when a feature's environment variables are missing, the feature switches off, the server logs which features are off when it starts, and the app shows a "not configured" panel that names the variables to set.

| Service                         | Required | Used for                                                            |
| ------------------------------- | -------- | ------------------------------------------------------------------- |
| Firebase                        | Yes      | Sign-in, Firestore database                                         |
| Upstash (Redis and QStash)      | Yes      | Cache, rate limits, background jobs                                 |
| Exa                             | Yes      | Mention search on every platform except X and Reddit, AI web search |
| Google Gemini                   | Yes      | All AI features                                                     |
| Tavily                          | No       | X and Reddit mentions, website sources, tone from URLs              |
| BrightData                      | No       | Extra author and engagement details on mentions                     |
| Bluesky account                 | No       | Bluesky search through its own API (Exa is used otherwise)          |
| Reddit app                      | No       | Reddit enrichment, subreddit triggers, posting to Reddit            |
| Upstash Vector                  | No       | Knowledge sources                                                   |
| X developer app                 | No       | Posting replies to X                                                |
| Slack app, Discord app          | No       | Mention notifications                                               |
| Postmark                        | No       | Email digests and notifications                                     |
| AI-Text-Humanizer.com           | No       | Automatic humanising of replies                                     |
| Axiom, Tinybird, PostHog        | No       | Analytics                                                           |
| S3-compatible storage (e.g. R2) | No       | Large workflow payloads, automation preview images                  |
| Browserless                     | No       | Automation preview images (with object storage)                     |
| Google Cloud Tasks              | No       | Login tracking queue on Vercel (QStash is used otherwise)           |

The full list of variables, with links to where each key comes from, is in [`.env.example`](.env.example).

Every paid service bills you directly. Some optional features (X and LinkedIn data through BrightData, searches through Tavily) rely on third-party scraping or search providers. Check their pricing and the terms of the platforms involved before you turn them on: using them is your responsibility.

## Quick start

Follow the step-by-step guide in [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md). To try it on your machine first, without deploying or creating a Firebase project, see [Local development](docs/SELF_HOSTING.md#16-local-development): it runs on the Firebase emulators and a local QStash server, and still needs an Upstash Redis database, an Exa key and a Gemini key.

To deploy it, in short:

1. Create a Firebase project, an Upstash account, an Exa key and a Gemini key.
2. Copy `.env.example` to `.env.local` and fill in the "Core" section.
3. Deploy the Firestore rules with the Firebase CLI.
4. Deploy the web app to Vercel with the same environment variables.
5. Sign up right away: sign-up is closed by default, and the first account on a fresh install becomes the owner. Invite your team with the workspace invite link, or open sign-up with `ALLOWED_SIGNUP_EMAILS` (an allowlist) or `OPEN_SIGNUP=true`.

Billing is off by default (`BILLING_ENABLED=false`): there are no plans or credits, and each workspace gets generous limits (6 projects, 20 keywords per project, 10 automations per project, 10 members) that you can raise with the `SELF_HOSTED_MAX_*` variables. The original Lemon Squeezy billing is still in the code but is not supported for self-hosting.

Every keyword is searched on a schedule with your own Exa, Tavily and Gemini keys. At the default settings expect roughly $3-6 per keyword per month (approximate; see [What it costs](docs/SELF_HOSTING.md#what-it-costs-and-cost-settings) for the breakdown and the settings that lower it).

## Documentation

- [Self-hosting guide](docs/SELF_HOSTING.md)
- [Contributing](CONTRIBUTING.md)
- [General architecture](docs/GENERAL_ARCHITECTURE.md)
- [Frontend architecture](docs/FRONTEND_ARCHITECTURE.md)

## License

[MIT](LICENSE). Copyright (c) 2026 BestRegards, Inc.

If you run a public instance, you are its operator: review the Privacy Policy and Terms of Service pages (`features/PrivacyPolicy`, `features/TermsOfService`) and adapt them to your situation.
