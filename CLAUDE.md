# CLAUDE.md — DeMonaco (platform / master contract)

Read this every session. It is the product-wide contract for how DeMonaco code is
built. This is the `demonaco-platform` repo: it holds the specs, the ADR, the agent
definitions, and the `@demonacoapp/shared` package. Each app repo
(`demonaco-mobile`, `demonaco-server`, `demonaco-web`) has its own shorter `CLAUDE.md`
for its surface and points back here.
(Required contents per doc 34 "Building DeMonaco with Claude Code Agent Teams" §5.2.)

## Repositories (4 separate git repos, one team each)

| Repo | Owner | Contains |
|---|---|---|
| `demonaco-platform` | tech lead / all | `shared/` → publishes **`@demonacoapp/shared`**; specs, ADR, `ARCHITECTURE.md`, `.claude/agents/`, `scripts/` |
| `demonaco-mobile` | mobile team | Expo React Native app; installs `@demonacoapp/shared` |
| `demonaco-server` | backend team | Express API + `tick()` worker + Drizzle DB; installs `@demonacoapp/shared` |
| `demonaco-web` | web team | Next.js site + admin/partner console; installs `@demonacoapp/shared` |

Paths like `server/src/worker` below mean that path **inside the `demonaco-server` repo**.

## The product in five lines

1. DeMonaco keeps a scheduled "I'm OK" check-in going for each member.
2. When a check-in is missed, the **server** escalates: reminders → alert to the member's circle → in-person visit → (where certified) a licensed 24/7 Safety Team partner.
3. It is light, cheap to run, and private by default; no location tracking (one-off pass/fail checks only), no hardware.
4. Prices, timings, templates, and feature/country switches live in the database — configurable without a release.
5. **The safety rule: an alert is never lost, delayed, or closed by voice alone.** The server decides; the phone only records, displays, and caches.

Legal entity: **Solidyty LLC** (Nevada). Brand/app: **DeMonaco**. Owner: **Clifford Tsewole** (use this name everywhere for DeMonaco).

## Stack (confirmed Dec 19, 2026 — see `docs/adr/0001-platform-stack.md`)

- **Structure:** **four separate git repos** (above), one per team. Shared code lives **only here** in `shared/src` and is published as the npm package **`@demonacoapp/shared`** (GitHub Packages); the three app repos install it like any dependency. Never copy shared code between repos by hand — change it here, publish a new version, bump it where it's used.
- **Mobile:** React Native + Expo (dev client), TypeScript — `demonaco-mobile`
- **API:** Node.js + Express, TypeScript — `demonaco-server` (`src/api`)
- **DB:** Postgres + Drizzle ORM (schema + migrations in `demonaco-server` `src/db`)
- **Scheduler/escalation:** dedicated Node worker + BullMQ + Redis — `demonaco-server` (`src/worker`)
- **Web:** Next.js on Vercel — `demonaco-web`
- **Auth:** phone OTP over SMS (via Sent), verified in our API → app-issued JWTs · **Push:** Expo Push · **SMS/WhatsApp/voice:** Sent (provider interface) · **Payments/entitlements:** RevenueCat · **Monitoring:** Sentry + heartbeat
- **Hosting:** API + worker + Postgres + Redis on DigitalOcean; web on Vercel

> This is self-hosted rather than doc 03's Supabase default. Where doc 03 says
> `pg_cron`, read `server/src/worker`; Edge Functions → Express routes; Supabase Auth →
> OTP via Sent + JWT; Supabase RLS → API-layer row scoping; **Twilio → Sent**
> (SMS/WhatsApp/voice, delivery receipts, STOP/START/HELP). The ADR has the full map.

## Where the truth is

| Need | Source |
|---|---|
| What to build (acceptance criteria win) | User Stories — doc 04 (`US-###`) |
| Loopholes and the rule that closes each | Gap Stories — doc 05 (`G-###` / `GS-###`) |
| How "done" is proven | UAT Plan — doc 06 (610 cases) |
| Screens (129) and design system | doc 08 + `prototype/index.html` |
| Stack, data model, scheduler, APIs, feature sections `12.x`, diagrams (§14) | Technical Specification — doc 03 |
| Modules M-01 … M-16, flows, build order | Developer Build Guide — doc 30 |
| Switch inventory, tables & APIs per feature | Dev Handoff — doc 13 |
| Phases, sprints, launch-critical list | Roadmap — doc 16 |

When documents disagree, **doc 04 acceptance criteria win and the product owner decides.**
Backlog docs 04/05/06 are generated from one data file (`scripts/data.py`) — edit the
data, regenerate, then run the verifiers.

## Coding rules

- **TypeScript strict. No `any`.**
- Every **story ID** (`US-###` / gap ID) appears in the **branch name and the pull request**.
- **Tests are named after the UAT case IDs** they cover, and are written **before** the code.
- **All user-facing text goes through the i18n files** (English, French, Spanish) — never hard-code strings.
- **No secrets in code.** Never call production. Agents work only against `dev`/`staging` with synthetic data.
- Pull requests stay **under ~400 changed lines** and link to the story.
- After every edit: formatter → type check → linter. Before a session ends: run the touched module's tests. CI re-runs everything on every PR.

## Cross-cutting invariants (doc 03 §8, doc 30 §6) — always hold

- **Idempotency:** update a row's status in the same transaction that queues its message; use `SELECT … FOR UPDATE SKIP LOCKED`; store each provider webhook's event id.
- **Time:** timestamps are `timestamptz` UTC; schedules carry an IANA time zone; **never trust the phone clock** for a decision — server time wins.
- **Privacy:** addresses, entry notes, and stay details are shown only during an active alert; precise location is **never stored** (pass/fail only); photos never leave the in-app viewer; **no face recognition** anywhere.
- **Security:** every DB query is **scoped by member/role in the API layer** (a member touches only their own rows; optionally backed by Postgres RLS); contacts reach alert data only via **hashed single-use tokens**; admin is email + password + **TOTP**, roles, masked PII with logged reveal; sensitive columns encrypted; **hash-chained** append-only audit log.
- **Fail closed:** if config / gate / entitlement can't be read, apply the safe default (country withheld, backup content, monitoring continues for already-entitled members).
- **Two checks on every request:** `gate_check(jurisdiction, purpose)` (M-11 — is this country+feature ON, is there consent?) and `has_access(member)` (M-08 — is the member entitled?).
- **Accessibility:** WCAG 2.2 AA; 200% dynamic type; screen-reader labels; main button ≥ 200 px.

## 🔒 Protected areas — a human design note is required before ANY change

No change here merges without a **human design note**, **property-based or simulation
tests**, and the **tech lead's review**:

- `server/src/worker` — the one-minute `tick()` scheduler/escalation worker (M-04)
- Escalation: rounds, SOS, disputes, support hand-off, Safety Team hand-off (M-04, M-16)
- Routing (Safety Team partner network / country routing)
- Entitlements — `has_access()` and billing state (M-08)
- `gate_check()` — the privacy / country gate (M-11)
- Database schema + **migrations** in `server/src/db` (a human approves every migration)

Keep the state machines **exactly** as doc 30 §5 specifies (Window, Alert, Trip, Trip
contact, Wellness Watch, Subscription, Contact, Country gate, Welfare request, Partner case).

## Rules that never change (doc 34 §5.5)

1. No change to scheduler / escalation / routing / entitlements / privacy gate merges without a human design note, simulation tests, and tech-lead review.
2. Every alert path is tested end-to-end on staging with **real phones** before a release.
3. **No agent** deploys to production, submits to a store, rotates keys, or talks to members/partners.
4. **No real member data** in prompts, logs, or test fixtures.
5. Every user-facing text in EN/FR/ES, native-speaker reviewed before release (G-268).

## Naming & conventions

- Customer-facing name for the partner feature: **"DeMonaco 24/7 Safety Team"**; the internal code name stays `backup`.
- Safety Team stays hidden until the partner is certified (`settings.backup_live`).
- Cancelling must never take more than **two taps** from the Subscription screen.
- DeMonaco **Plus** is never switched by hand — a daily job does it once its four checks pass.
- App re-reads `GET /public/config` at launch and on foreground (cache ≤ 15 minutes).

## How one story is built (doc 34 §5.3)

1. **Plan** — `planner` agent writes a plan citing the story's acceptance criteria, related gap stories, and UAT IDs.
2. **Approve plan** — human lane owner; protected areas need a design note first.
3. **Tests first** — `test-writer` writes failing tests named after the UAT IDs.
4. **Build** — builder agent(s), each in its own git worktree, until tests pass.
5. **Review** — `reviewer`, `security-reviewer`, `i18n-checker`; builder fixes findings.
6. **Human review** — lane owner (tech lead for protected areas) reads every line of business rules and checks screens on a real device.
7. **Merge** — CI green + human approval; PR < ~400 lines, linked to the story.

Canonical agent definitions live here in `.claude/agents/`; each app repo carries the
subset it needs. A story that spans surfaces becomes one PR per repo (e.g. a
`@demonacoapp/shared` enum change, published, then consumed in `demonaco-server` and
`demonaco-mobile`). Keep agent teams to 3–4 teammates on independent work (never two
agents on the same file); a human watches each team.
