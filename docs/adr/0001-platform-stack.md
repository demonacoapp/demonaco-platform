# ADR 0001 — Platform & technology stack

- **Status:** Accepted
- **Date:** 2026-12-19 (amended 2026-12-25: four separate repos + published `@demonacoapp/shared`)
- **Deciders:** Clifford Tsewole (owner) + dev team
- **Context docs:** Technical Specification (doc 03 §2), Developer Build Guide (doc 30 §7), Claude Code build guide (doc 34 §5.2)

## Context

Doc 03 specifies a **service-neutral** design with a **Supabase-based default** (Postgres,
Supabase Auth, Edge Functions on Deno, `pg_cron`, Storage, RLS) and React Native + Expo,
and explicitly allows alternatives ("Firebase works the same way; Flutter is an acceptable
alternative; the design below is service-neutral"). We confirmed the concrete platform
choices for the build.

## Decision

| Concern | Choice |
|---|---|
| Mobile | **React Native + Expo (dev client)**, TypeScript — repo `demonaco-mobile` |
| API server | **Node.js + Express**, TypeScript — repo `demonaco-server` (`src/api`) |
| Database | **Postgres** + **Drizzle ORM**; schema + migrations in `demonaco-server` (`src/db`) |
| Scheduler / escalation | **Dedicated Node worker** + **BullMQ** + **Redis** — `demonaco-server` (`src/worker`) |
| Auth | Phone OTP over SMS (sent **via Sent**, verified in our API) → app-issued JWTs |
| Web (site, contact pages, admin, partner console) | **Next.js on Vercel** — repo `demonaco-web` |
| Shared code | **`@demonacoapp/shared`** npm package (domain enums + EN/FR/ES i18n), published from repo `demonaco-platform` to GitHub Packages |
| Push | **Expo Push** → APNs / FCM |
| SMS / WhatsApp / voice | **Sent** behind a provider interface |
| Payments / entitlements | **RevenueCat** unifying Apple IAP, Google Play, Stripe (website), pawaPay / Flutterwave |
| Object storage (visit photos) | Object store (DigitalOcean Spaces / S3-compatible) with signed URLs |
| Monitoring | **Sentry** (app + web + api + worker) + external heartbeat monitor |
| Hosting | **DigitalOcean** (api, worker, Postgres, Redis) + **Vercel** (web) |

### Decisions that differ from doc 03's default, and why

- **Self-hosted Node/Express + Postgres/Drizzle instead of Supabase.** Team preference for
  an owned, portable backend with a typed SQL ORM. Postgres (the spec's database) is kept.
- **Sent for all messaging instead of Twilio.** Sent is the single SMS / WhatsApp / voice
  provider behind the provider interface. Doc 03 assumed Twilio (incl. Twilio Verify for
  OTP and Twilio Advanced Opt-Out). Replacements: OTP is generated and verified in our API
  and delivered as an SMS via Sent; delivery receipts and STOP/START/HELP are handled via
  Sent webhooks. **A2P 10DLC US campaign registration still applies** — it is a carrier
  requirement, independent of the provider.
- **React Native + Expo dev client, not bare RN CLI.** Keeps full native-module access
  while retaining Expo Push, EAS Build, and OTA updates — all of which doc 03 relies on
  (doc 03 §6 push categories; §10 `GitHub Actions → EAS Build`).
- **Dedicated worker (BullMQ + Redis) for `tick()`, not `pg_cron` or in-process cron.**
  The one-minute escalation engine is the safety-critical core; a separate worker is the
  most reliable option and survives API restarts. Idempotency via
  `SELECT … FOR UPDATE SKIP LOCKED` and provider-event-id de-duplication is unchanged.
- **Four separate git repos, one per team (decided Dec 23; finalized as separate repos Dec 25, 2026).**
  `demonaco-mobile`, `demonaco-server`, `demonaco-web` and `demonaco-platform` are each a
  standalone repo with its own `package.json` and `node_modules`, installed / built /
  deployed on its own. Different teams own each. This avoids toolchain conflicts (Expo/Metro
  vs Next/webpack) and keeps deploys isolated (EAS / Vercel / DigitalOcean). Doc 30 §7
  assumed a single monorepo; this supersedes it. (Earlier, Dec 23, these were three folders
  in one repo; splitting to per-team repos on Dec 25 made that obsolete.)
- **Shared code is the published `@demonacoapp/shared` package, not a copied-in folder.** The
  only genuinely shared code is the domain value-lists (doc 03 §3.1 — the app↔server
  contract) and the EN/FR/ES i18n catalog; server *message templates* live in the DB
  (M-13), so they are not shared code. It lives in `demonaco-platform/shared`, is built by
  tsup (ESM + CJS + types) and published to GitHub Packages; the three app repos install it
  as a normal dependency and bump its version. EN/FR/ES parity is enforced at compile time
  by typing the fr/es tables as `Record<keyof typeof en, string>`. (Considered: one monorepo
  with a copied-in `shared/` folder + a `sync.mjs` — used Dec 23–25 while everything was one
  repo, dropped once separate per-team repos meant copy-in no longer worked across repos;
  plain duplication — rejected for drift risk on the alert path; a git submodule — rejected
  as error-prone to keep updated.)

## Divergence map (doc 03 → this stack)

Doc 03 remains the source of truth for *behaviour*. Where it names a Supabase primitive,
read the equivalent below. **Behaviour, data model, and invariants do not change.**

| Doc 03 / spec primitive | This stack |
|---|---|
| `pg_cron` minute cron | `server/src/worker` BullMQ repeatable job (every minute) |
| Edge Functions (Deno/TS) | Express routes / services (Node/TS) in `server/src/api` |
| Supabase Auth (phone OTP) / Twilio Verify | OTP generated + verified in our API, delivered as SMS via Sent, then app-issued JWT |
| Twilio Messaging + Advanced Opt-Out | Sent (SMS/WhatsApp/voice) + Sent delivery/opt-out webhooks |
| `/webhooks/twilio/status`, `/webhooks/twilio/inbound` | `/webhooks/sent/status`, `/webhooks/sent/inbound` |
| Row Level Security (RLS) | Row scoping enforced in the API/query layer (every query scoped by member/role); optionally also enforced with Postgres RLS |
| Supabase Storage | Object storage (Spaces / S3) with 60-second signed URLs for the visit-photo viewer |
| `pgsodium` column encryption | App-layer / Postgres column encryption for `access_notes`, `responder_notes` |
| Supabase daily backups + PITR | DigitalOcean Managed Postgres backups + PITR |

## Consequences

- We own three pieces Supabase provided managed: the scheduler, phone-OTP auth, and
  row-level access enforcement. Each is **safety- or privacy-critical** and therefore a
  **protected area** (see `CLAUDE.md`): human design note + simulation tests + tech-lead
  review before any change.
- `src/db` (Drizzle schema + migrations) is used by both the api and the worker within the
  one `demonaco-server` repo; every migration is human-approved.
- Shared code now crosses repos: a `@demonacoapp/shared` change ships from `demonaco-platform`
  (publish a new version) before the app repos can adopt it. The npm scope `@demonacoapp` must
  match the GitHub org that owns the package.
- All other doc 03 feature sections (12.x), the 16 modules, state machines, and
  non-functional targets apply unchanged.

## Follow-ups

- ~~Confirm the GitHub org name so the npm scope matches it.~~ Resolved 2026-12-25: org is
  **`demonacoapp`** (github.com/demonacoapp); scope is `@demonacoapp`. Still TODO: set up
  GitHub Packages auth tokens (a `read:packages` token for installs, publish via CI).
- Confirm DigitalOcean shape (App Platform vs Droplets; Managed Postgres + Managed Redis).
- Confirm object-storage provider for visit photos (Spaces assumed).
- Decide JWT/session library and token-rotation approach for the API.
- Confirm Sent covers all needed channels/countries (SMS + WhatsApp templates + voice) and
  its delivery-receipt / inbound (STOP/START/HELP) webhook contract; confirm the OTP
  send+verify flow and rate limits (5 OTP/hour/number per doc 03 §5).
