# DeMonaco — Architecture

Condensed from the Technical Specification (doc 03) and the Developer Build Guide (doc 30).
Those documents are authoritative; this is the map.

## Design goals (doc 03 §1)

1. **Reliability first.** A missed alert is the only truly bad failure. Everything time-critical runs on the server, never only on the phone.
2. **Light.** Managed services, one mobile codebase, no app needed for contacts' alerts, no location tracking (one-off pass/fail only), no hardware.
3. **Cheap to run.** Push first, SMS when needed; short messages; no always-on servers.
4. **Private by default.** Minimum data; sensitive details shown only during an active alert.
5. **Configurable without releases.** Payments switch, prices, timings, templates live in the database.

## Three rules that hold everything together (doc 30 §2)

1. **The server decides, the phone asks.** The one-minute `tick()` on the server owns reminders, alerts, rounds, deletions. The app records, displays, caches; it never decides an alert is closed.
2. **Every request passes two checks:** `gate_check(jurisdiction, purpose)` (M-11) and `has_access(member)` (M-08). A failed gate blocks the action and logs why.
3. **Configuration, not releases.** Prices, timings, templates, and all switches live in the DB (M-13). The app re-reads `GET /public/config` at launch and on foreground (cache ≤ 15 min).

## Stack (confirmed Dec 19, 2026 — see `docs/adr/0001-platform-stack.md`)

Self-hosted (Node + Postgres) rather than doc 03's Supabase default. The design stays
service-neutral, so doc 03's feature sections apply; only the platform choices below differ.

**Four separate repos, one per team:** `demonaco-mobile`, `demonaco-server` (api + worker +
db), `demonaco-web`, and `demonaco-platform` (specs, ADR, agents, and the `@demonacoapp/shared`
package — domain enums + EN/FR/ES i18n — which the three app repos install from GitHub
Packages). Paths like `server/src/worker` below are repo-internal to `demonaco-server`.

| Layer | Choice | Why |
|---|---|---|
| Member app | React Native + Expo (dev client), TypeScript, iOS & Android | One codebase; Expo Push; EAS Build; OTA updates for non-native changes; full native-module access |
| API server | Node.js + Express, TypeScript (`server/src/api`) | Standard, owned, portable |
| Database | Postgres + Drizzle ORM; schema + migrations in `server/src/db` | Typed schema, SQL, same DB the spec's data model assumes |
| Scheduler / escalation | Dedicated Node worker + BullMQ + Redis (`server/src/worker`); `SELECT … FOR UPDATE SKIP LOCKED` | Reliable one-minute `tick()` independent of the API; idempotent, survives API restarts |
| Auth | Phone OTP over SMS (via Sent), verified in our API → app-issued JWTs | Replaces Supabase Auth / Twilio Verify |
| Web | Next.js on Vercel (contacts, admin, subscribe, partner console) | Server-rendered pages for SMS links; admin in same project |
| SMS | Sent (A2P 10DLC registration still required in US) | Delivery callbacks, STOP handling, US carrier compliance |
| Push | Expo Push → APNs / FCM, actionable notifications | "I'm OK" / "Remind me" actions on the notification |
| Payments | Apple IAP, Google Play Billing, Stripe (website only), pawaPay / Flutterwave (mobile money); unified by **RevenueCat** | Store rules worldwide; sponsors pay outside the app |
| Messaging | Sent behind a provider interface; SMS + WhatsApp + voice | International routing and fallback |
| Website / PWA | Static site + manifest + service worker | Download page, story, sponsor requests, org seats |
| Monitoring | Sentry (app + web + api + worker) + external heartbeat monitor | Detect silent failures |
| Hosting | DigitalOcean (api, worker, Postgres, Redis); Vercel (web) | — |

**Divergence map from doc 03:** `pg_cron` → `server/src/worker` (BullMQ); Edge Functions →
Express routes; Supabase Auth → OTP via Sent + JWT; **Twilio → Sent** (SMS/WhatsApp/voice,
delivery receipts, STOP/START/HELP; webhook paths become `/webhooks/sent/*`); Supabase RLS
→ row scoping enforced in the API/query layer (optionally backed by Postgres RLS); Supabase
Storage → object storage (e.g. DigitalOcean Spaces / S3) with signed URLs for the
visit-photo pipeline.

## The scheduler (doc 03 §4)

A single `tick()` runs **every minute** in the dedicated worker (`server/src/worker`, BullMQ +
Redis repeatable job) — doc 03 specifies `pg_cron`; see the divergence map above. It is
idempotent — each step updates a row's status in the same transaction that queues the
message, using `SELECT … FOR UPDATE SKIP LOCKED` so overlapping runs never double-send.

```
every minute:
  heartbeat_ping()                 # external monitor; pages on-call after 3 misses
  materialize_windows(next 48h)    # create windows from schedules (DST via IANA tz)
  reminders → second reminders → missed → open alert(round 1) → rounds → support hand-off
  catch_up(): anything overdue > 2 min processed oldest-first, flagged "delayed"
```

## State machines — keep exactly as specified (doc 30 §5)

| Object | States |
|---|---|
| Window | `scheduled → reminded → second_reminded → satisfied \| missed \| skipped_away` |
| Alert | `open → contact_checking → reached → resolved_in_person \| member_checked_in \| handled_by_contact \| closed_support \| disputed` (disputed re-opens) |
| Trip | `planned → active → ended` |
| Trip contact | `invited → accepted → active → switched_off → saved → re-invited \| deleted` |
| Wellness Watch | `started → active → ended_by_member` |
| Subscription | `trialing → active → past_due → paused \| canceled` |
| Contact | `pending → accepted \| declined \| expired \| opted_out \| delivery_failing \| blocked` |
| Country gate | `withheld → in_review → approved (ON) \| restricted_contacts_only → suspended` |
| Welfare request | `queued → paged → acknowledged → requested → outcome_logged \| cancelled` |
| Partner case | `created → acknowledged → in_progress → closed \| cancelled → deletion_confirmed` |

## Modules (doc 30 §3)

| Module | Owns |
|---|---|
| M-01 | Identity, consent, language — sign-up, profile, legal acceptance, age gate, deletion |
| M-02 | Check-in, schedule, nap, away, travel, trips — windows, reminders, check-ins |
| M-03 | Circle, invites, trip contacts — contacts, invitations, contact-app sign-in |
| M-04 | **Escalation engine** — the one-minute tick; rounds, SOS, disputes, hand-offs *(protected)* |
| M-05 | Visits, visit photos, live selfies — claims, confirmations, encrypted photo pipeline |
| M-06 | Wellness Watch — "I'm not feeling well": consents, daily visits, missed-day escalation |
| M-07 | **Messaging gateway** — push/SMS/WhatsApp/voice behind one interface; templates, opt-out, caps *(human-led integrations)* |
| M-08 | **Billing & entitlements** — IAP, sponsors, org seats, mobile money, taxes, Payments switch *(protected)* |
| M-09 | Gifts & codes — gift areas, location pass/fail checks, promo codes/redemptions |
| M-10 | Tribute, remembrance, legacy reserve — tribute switches (default OFF), Nov 27, 5% legacy reserve |
| M-11 | **Privacy & country gate** — country switch, `gate_check()`, consents, rights requests, retention/deletion *(protected)* |
| M-12 | Admin, support, on-call, audit — console, queues, on-call rota/paging, hash-chained audit |
| M-13 | Content & configuration — templates, prices, timings, flags, switches; website/PWA |
| M-14 | DeMonaco for Work — business accounts, seats, shifts, supervisor board, private/work firewall |
| M-15 | Observability & reliability — heartbeat, error tracking, dashboards, missed-tick alarms |
| M-16 | **Safety Team partner gateway** — hand-off of unclaimed alerts to the licensed 24/7 partner *(protected)* |

## Main flows (doc 30 §4)

- **Daily check-in:** M-02 → M-04 → M-07. `materialize_windows()` → `tick()` reminders → member taps "I'm OK" → `POST /checkin` satisfies the window; all-clear to any alerted contacts.
- **Missed → in-person visit:** M-04 → M-07 → M-03 → M-05 → M-04. Missed at `grace_ends_at` → alert round 1 with single-use responder links → a contact claims and visits → visit photo confirms → resolved in person. No claim → rounds repeat → round 3 opens a support item.
- **Missed-check-in plan / Safety Team:** M-04 → M-16 → partner → M-16 → M-04. Round 2 with no claim → `createCase` to partner; no ack in 60 s → retries then `page_oncall('partner_down')`; the plan route is never suppressed while the partner is degraded.
- **Trip, Wellness Watch, Paying, Country switch, Tribute switches, DeMonaco for Work:** see doc 30 §4.

## Data model

Postgres (via Drizzle), all timestamps `timestamptz` UTC; local schedule times stored
with an IANA time zone. Core tables and the consolidated value lists (v3.11) are in doc 03
§3 / §3.1. Access is scoped by member/role in the API layer so a member touches only
their own rows (optionally backed by Postgres RLS); contacts reach alert data only through
API endpoints that validate a hashed single-use token.

## Non-functional targets (doc 03 §9)

- Reminders within **60 s** of due time for 99% of windows; alerts within 60 s of grace end.
- **99.9%** monthly availability for check-in API and scheduler.
- SMS delivery **≥ 98%** (from Sent delivery callbacks).
- App cold start < 2 s mid-range; check-in round trip < 1 s on 4G.
- Scale (MVP): 50,000 members, 100,000 windows/day on a single managed Postgres instance without redesign.
- Offline check-ins queued and synced.

## Build plan (doc 03 §11, doc 16)

Phase 0 set-up (Dec 2026) → Phase 1 launch build **S0–S9** (Dec 14, 2026 – May 7, 2027)
→ store review May 10–14 → **launch May 17, 2027** → Phase 2 (stabilize + Wellness Watch)
→ Phase 3 (payments + legacy reserve) → Phase 4 (tribute switches) → Phase 4b (local
payments by country) → Phase 6 (DeMonaco for Work, S21–S24) → Phase 5 (growth & scale).
Team: 3 developers (mobile, backend, web/admin) + part-time QA and designer.

**CI/CD:** GitHub Actions → EAS Build (app), Vercel (web), DigitalOcean deploy (api +
worker), Drizzle migrations.

**Sprint S0:** re-estimate every story (doc 30 §9); stand up `scripts/data.py` and the
verifiers (`verify_all.py`, `check_roadmap.py`, `audit_gaps.py`, `deep_audit.py`).
