# DeMonaco — platform

The **product brain + shared library** for DeMonaco. This repo (`demonaco-platform`)
holds everything that belongs to the whole product rather than one app team:

- **`shared/`** — the `@demonacoapp/shared` npm package: domain enums (the app↔server
  contract) and the EN/FR/ES i18n catalog. Published to GitHub Packages.
- **`docs/`** — ADRs (`docs/adr/`) and converted spec material.
- **`ARCHITECTURE.md`** — design goals, divergence map, `tick()`, state machines, modules.
- **`CLAUDE.md`** — the master build contract (each app repo has its own shorter one).
- **`.claude/agents/`** — canonical agent definitions (doc 34 §5.2).
- **`scripts/`** — the backlog generator + verifiers.

> **The safety rule:** an alert is never lost, delayed, or closed by voice alone. The
> server decides; the phone only records, displays, and caches.

Legal entity **Solidyty LLC** (Nevada) · brand **DeMonaco** · owner **Clifford Tsewole**.

## The four repositories

| Repo | Team | Contains |
|---|---|---|
| **demonaco-platform** (this) | tech lead / all | `@demonacoapp/shared`, specs, ADR, agents, scripts |
| **demonaco-mobile** | mobile | Expo React Native app (dev client) → EAS |
| **demonaco-server** | backend | Express API + `tick()` worker + Drizzle/Postgres → DigitalOcean |
| **demonaco-web** | web | Next.js site + admin/partner console → Vercel |

Each app repo installs **`@demonacoapp/shared`** like any dependency. Shared code is never
copied by hand between repos — change it here, publish a new version, bump it downstream.

## Stack

Mobile: React Native + Expo (dev client). API: Node + Express (TS). DB: Postgres +
Drizzle. Scheduler: Node worker + BullMQ + Redis. Web: Next.js on Vercel. Auth: phone
OTP via **Sent** → JWT. Push: Expo Push. SMS/WhatsApp/voice: **Sent**. Payments:
RevenueCat (Stripe for website). Monitoring: Sentry + heartbeat. Hosting: DigitalOcean
(api/worker/Postgres/Redis) + Vercel (web). See `docs/adr/0001-platform-stack.md`.

## The shared package (`@demonacoapp/shared`)

```
cd shared
pnpm install
pnpm run build     # tsup → dist/ (ESM + CJS + .d.ts)
pnpm typecheck     # strict; EN/FR/ES parity is enforced at compile time
```

**Publishing** (to GitHub Packages, private to the org):

1. Bump `version` in `shared/package.json`.
2. Tag and push: `git tag shared-v1.0.1 && git push --tags`.
3. The `publish-shared` workflow builds and publishes it.

The npm scope `@demonacoapp` must match the GitHub org that owns the package. If your org
is not literally `demonaco`, change the scope in `shared/package.json` and in each app
repo's `.npmrc` + `package.json`.

## Consuming it in an app repo

Each app repo has an `.npmrc` with `@demonacoapp:registry=https://npm.pkg.github.com`. To
install, developers and CI need a GitHub token with `read:packages`, e.g. in `~/.npmrc`:

```
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

**Local dev before anything is published** (or when iterating on shared + an app at once):
use a workspace link instead of the registry —

```
cd platform/shared && pnpm run build && pnpm link --global
cd ../../mobile && pnpm link --global @demonacoapp/shared
```

— or temporarily point the app's dependency at `file:../platform/shared`. Switch back to
the `^1.x` version before committing.

## Where the truth is

User Stories doc 04 (`US-###`, acceptance criteria win) · Gap Stories doc 05 · UAT Plan
doc 06 (610 cases) · screens doc 08 + `prototype/` · Technical Spec doc 03 · Build Guide
doc 30 (M-01…M-16) · Dev Handoff doc 13 · Roadmap doc 16. When documents disagree,
**doc 04 acceptance criteria win and the product owner decides.**

## Non-negotiables

- No agent deploys to production, submits to a store, rotates keys, or talks to members/partners.
- Every alert path is tested end-to-end on staging with real phones before a release.
- No real member data in prompts, logs, or fixtures.
- Every user-facing string in EN/FR/ES, native-speaker reviewed before release (G-268).
- Scheduler / escalation / routing / entitlements / privacy-gate changes need a human
  design note + simulation tests + tech-lead review.
