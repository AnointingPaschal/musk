# MUSK — Development Checklist (spec sections 1–30)

Honest status per section of the 30-section MUSK product specification.
Statuses: **done** = genuinely complete in this repo; **demo-only** = the
frontend works on local sample data (realtime, push, payments, live Postgres
are simulated or absent); **pending external credential** = a real external
service/credential is required before this can be real.

Checked 2026-12-01 against the repo as it stands (`npm test` 56 passing,
`npm run build` passing, live at https://musk-6gh.pages.dev/).

| # | Spec section | Status | Evidence / note |
|---|---|---|---|
| 1 | Technology stack | **done** | Vite 6 + React 18 + TS + Tailwind 3, react-router-dom 6, lucide-react. TanStack Query added for the read path (`src/lib/queries.ts`, `src/lib/api.ts`); zustand present in `package.json`. |
| 2 | Branding | **done** | Navy `#142B4A` / royal `#2864DC`, Inter, light theme default, logo in `public/logo.svg`. Avatar colours verified navy-only 2026-12-01: `src/pages/Profile.tsx:9` lists only navy/grey shades (`#142B4A`, `#2864DC`, `#64748B`, `#1E3A5F`, `#3B5B7A`, `#0B1729`, `#475569`, `#234876`) — no amber/green/red. |
| 3 | Responsive layout | **done** | 250px left nav / 680px feed / 300px right rail (`src/components/Layout.tsx`), mobile bottom nav + floating compose button. |
| 4 | Public website | **demo-only** | Landing + About / Features / Pricing / Contact / Privacy / Terms / Status / Support pages render (`src/pages/Public.tsx`, `src/pages/Landing.tsx`); all copy and numbers are static sample content. |
| 5 | Auth / profiles | **demo-only** | Login / register / forgot / reset / verify flows work end-to-end in the browser (`src/pages/Auth.tsx`, `src/lib/store.tsx`); auth is client-side salted SHA-256 demo hashing with an in-memory session — see `SECURITY.md`. Profiles, follow/block, verification requests work on sample data. |
| 6 | Feed | **demo-only** | Composer (text, image, video, doc, poll, schedule, quote, drafts), likes, reactions, comments, reposts, saves, polls, pins, report, tabs — all working on local state; posts now load through TanStack Query over the demo wrapper (`src/lib/api.ts` `demoFetchFeed`). No server persistence. |
| 7 | Explore / search | **demo-only** / **in progress in this round** | Trending hashtags, popular discussions, suggested accounts, communities, videos, rooms, events, articles, businesses (`src/pages/Explore.tsx`, `src/pages/Search.tsx`). Hashtag derivation: Layout and Explore now share `src/lib/trending.ts` (`getTrendingHashtags`, verified in the files read this round), but Feed's "Trending" is still top-liked posts (`src/pages/Feed.tsx:420`), not hashtags. Unification is in progress in this round — verify before claiming done. |
| 8 | Messaging | **demo-only** | DMs, groups, replies, edits, deletes, reactions, forwards, stars, mute/archive, scheduling, voice notes (local `getUserMedia` recording), GIF/sticker placeholders (`src/pages/Chat.tsx`). No server, no delivery — messages live in local state only. |
| 9 | Voice / video | **done (needs deployed Worker)** | Real `RTCPeerConnection` (STUN-only, no TURN) + signalling over the Durable Object room (`src/lib/calls.ts`, `src/pages/Calls.tsx`, `worker/src/rooms.ts`, `worker/src/signalling.ts`); 18 call tests pass. Honest 'Signalling unavailable' state when the Worker is not deployed. Verified by coordinator 2026-12-01: build + 166 tests green. |
| 10 | Communities / channels | **demo-only** | Create/join/leave communities, channels, roles, rules, join questions, moderation, broadcast channels (`src/pages/Communities.tsx`, `src/pages/Channels.tsx`). All local state. |
| 11 | Live / events | **demo-only** | Live audio/video rooms, raise hand, room chat, scheduled rooms, events with RSVP (`src/pages/Live.tsx`, `src/pages/Events.tsx`). Worker has a Durable Object room skeleton (`worker/src/rooms.ts`) but it is not deployed or wired to the frontend. |
| 12 | Moments / publishing | **demo-only** | 24h moments with audience controls; articles with drafts, scheduling, publishing, likes (`src/pages/Moments.tsx`, `src/pages/Articles.tsx`). Local state only. |
| 13 | Bookmarks / lists | **demo-only** | Saved posts, collections, account lists (`src/pages/Bookmarks.tsx`, `src/pages/Lists.tsx`). Local state only. |
| 14 | Workspace | **demo-only** | Teams, projects, tasks (todo/doing/done), files, notes (`src/pages/Workspace.tsx`). Local state only. |
| 15 | Business | **demo-only** | Business profiles, catalogue, announcements, team, verification flow (`src/pages/Business.tsx`). Local state only. |
| 16 | MUSK AI | **demo-only** / **pending external credential** | Local in-browser assistant genuinely works without a key: extractive summaries, EN→ES/FR/DE phrase translation, rewrite (`src/lib/ai.ts`). Full model answers need the user's own OpenRouter key (entered in Settings → AI, kept in memory only, never persisted); no server-side key is configured. |
| 17 | Developer ecosystem | **demo-only** | Dev apps, OAuth-style client IDs, webhooks, API-key generation (shown once, prefix stored) (`src/pages/Developer.tsx`). Keys are local demo values; no live API enforces them. |
| 18 | Bots / automation | **demo-only** | Welcome Bot and FAQ Bot are static seed data with command lists; installing/removing them in a community only flips local state. No bot runtime, no automation engine. |
| 19 | Media | **demo-only** | Media library lists files with kind/size (`src/pages/Media.tsx`); uploads are metadata + local data URLs only. R2 bucket `musk-media` is documented (`.env.example`) but not wired — **pending external credential** (R2 account + keys). |
| 20 | Security / privacy | **demo-only** | Frontend: salted SHA-256 demo hashing, in-memory reset/verify codes, role gate on `/admin`, audit log in local state. Worker: per-IP rate limit (100 req/min), input validation, admin-only routes returning 403. Full details and production gaps in `SECURITY.md`. |
| 21 | Notifications | **done (needs VAPID keys for delivery)** | In-app notifications + real push client: service worker (`public/sw.js`), subscription flow in Settings, Worker storage + RFC 8291 delivery (`worker/src/push.ts`, verified by encrypt/decrypt round-trip tests). Without `VAPID_PRIVATE_KEY` the send endpoint honestly returns 501. |
| 22 | Admin portal | **demo-only** / **in progress in this round** | Overview, users, content, reports, verification, billing, analytics (real counts from local state), audit log, API keys, feature flags, AI settings, announcements (`src/pages/Admin.tsx`). Role-gated in the frontend; the Worker admin routes are a skeleton returning sample-shaped data. Admin Analytics range: the range state in the file read this round already honours 7/30/90 days (`src/pages/Admin.tsx:236`, `days = range` at `:256`), but the fix is owned by work in progress in this round — verify before claiming done. |
| 23 | Support centre | **demo-only** | Contact form, FAQ, ticket list + replies + status (`src/pages/Public.tsx`, tickets in store). Local state only; no mailbox or helpdesk behind it. |
| 24 | Monetization | **demo-only** | Free / Pro $9 / Business $19 plans, subscribers, invoices, plan switching (`src/lib/seed.ts`, store `selectPlan`). No payment provider is integrated — no Stripe/PayPal/Flutterwave code exists in the repo. |
| 25 | Database | **pending external credential** / **in progress in this round** | Schema is the source of truth and is complete on paper: `db/schema.sql` (69 `CREATE TABLE` statements) + versioned migrations `db/migrations/001_initial.sql`, `002_spec.sql`. No live Postgres exists; nothing has been run against a hosted database. D1 is now wired: `[[d1_databases]]` binding `MUSK_DB` in `wrangler.toml`, D1 store in `worker/src/db.ts` (schema auto-created + seeded on first request, in-memory fallback when unbound). The database itself still has to be created (`wrangler d1 create musk-db`) and its real id pasted into `wrangler.toml` before deploy. Live Postgres remains pending external credential. |
| 26 | API architecture | **demo-only** / **in progress in this round** | Worker is a full typed skeleton: routing, CORS, rate limiting, auth parsing, validated request shapes, admin routes, Durable Object rooms, shared contracts (`worker/src/contracts.ts`, 120 exports). List endpoints return sample-shaped (empty) data until wired to the database. Frontend typed client in `src/lib/api.ts`. Live-API wiring is in progress in this round — verification is pending the parent's build/test run; do not claim live endpoints until then. |
| 27 | Routes | **done** | 51 `path=` matches in `src/App.tsx` (spec: 48 routes) including public, auth, app, `/admin/*` and a 404 page. |
| 28 | Engineering quality | **done** | `npm test` 166/166 passing (13 files), `npm run build` passing, Worker typecheck passing — all verified by the coordinator 2026-12-01 after integration (the earlier `src/lib/modules.ts` build failure was fixed during this round by renaming it to `.tsx`). CI is configured: `.github/workflows/ci.yml` runs on push and pull_request to `main` — Node 20, `npm ci`, `npm test`, `npm run build`, Worker typecheck. No CI run has been observed yet (no push made in this round), so the badge in README is unproven until the first run goes green. |
| 29 | Cloudflare deployment | **demo-only** | Frontend live on Cloudflare Pages (`musk-6gh.pages.dev`, GitHub-connected, `npm run build` → `dist`). Worker deploy is documented in README (`wrangler deploy`, secrets via `wrangler secret put`) but no Worker deployment has been verified from this repo. |
| 30 | Development execution | **in progress** | Core product built and verified in the browser; this checklist, `SECURITY.md` and the test suite are the current step. Remaining before a real launch: live Postgres, Worker deploy + wiring, real auth/sessions, payments, push, R2, and a production security pass (see `SECURITY.md`). |

## Test suite

- `tests/utils.test.ts` — 25 tests: `timeAgo`, `initials`, `formatDuration`,
  `passwordStrength`, `isValidEmail`, `sha256Hex` (including reproducing both
  stored demo credential hashes), `extractHashtags`, `uid`, relative-date helpers.
- `tests/store.test.tsx` — 17 tests: seed state, demo login (good/bad/unknown),
  logout, register (incl. duplicate email/username), follow/unfollow,
  like toggle, poll vote moves, create post + save, plan change, messaging,
  `resetDemoData`.
- `tests/auth-validation.test.tsx` — 10 tests: login/register validation exactly
  as implemented in `Auth.tsx` (email, password, username 3–20 + charset,
  password 8+ with a number, strength meter, register → verify flow).
- `tests/feed.test.tsx` — 4 tests: seed posts render, composer posts a new post,
  Post button disabled while empty, like updates the store.

Run with `npm test` (`vitest run`). Setup in `tests/setup.ts` (jest-dom matchers,
per-test cleanup, Node WebCrypto polyfill for `crypto.subtle` under jsdom).
Config in `vitest.config.ts`.

## Small-gap audit (2026-12-01)

Full findings are in the handoff report to the parent agent. Summary:

- **Fixed:** `src/lib/seed.ts:95` — Indie Builders community colour was amber
  `#F59E0B`; changed to navy `#1E3A5F`.
- **Fixed (verified 2026-12-01):** ~~`src/pages/Profile.tsx:9` offered
  amber/green/red avatar colours~~ — the file now lists only navy/grey
  shades (`#142B4A`, `#2864DC`, `#64748B`, `#1E3A5F`, `#3B5B7A`, `#0B1729`,
  `#475569`, `#234876`); no amber, green or red remains.
- **In progress in this round, verify before claiming done:** trending
  hashtags are derived three different ways (Layout vs Explore vs Search)
  and Feed's "Trending" is top-liked posts, not hashtags. Layout and
  Explore now share `src/lib/trending.ts` (`getTrendingHashtags`, verified
  in the files read this round); Feed (`src/pages/Feed.tsx:420`) still
  sorts top-liked posts, and Search's use of the shared helper was not
  verified. Do not claim unification is done until all four agree.
- **In progress in this round, verify before claiming done:** Admin range
  select offers 30/90 days but charts cap at 14 days
  (`src/pages/Admin.tsx:252`, `Admin.tsx:973`). The range state in the
  file read this round already honours 7/30/90 days (`Admin.tsx:236`,
  `days = range` at `:256`), but the fix is owned by work in progress in
  this round — re-check the chart cap before claiming done.
- **Verified OK in code:** chat composer wraps (`Chat.tsx:801` `flex flex-wrap`,
  textarea `max-h-28 flex-1`); admin bar-chart labels are 2-letter weekday
  abbreviations at fontSize 9 (`Admin.tsx:114-141`, labels at `:261` / `:977`),
  no clipping in the SVG geometry; demo banner sits above the sticky header
  and scrolls away (`Layout.tsx` banner div, header `sticky top-0`).

## What still needs the user's credentials

Nothing in this section can be completed from the repo alone — each item
needs a value only the user can supply. No real values are recorded here;
placeholders only.

1. **Live Postgres + Hyperdrive connection string**
   - Unlocks: real database behind the Worker (users, posts, messages,
     sessions) instead of sample-shaped empty lists; the Hyperdrive
     binding is how production reads Postgres.
   - Secret / env name: `DATABASE_URL` (the connection string itself; it
     is **not** read by the Worker at runtime — it is used to create the
     Hyperdrive config and for local `psql` / migrations).
   - Exact command / place: `wrangler hyperdrive create musk-db --connection-string "$DATABASE_URL"`, then paste the returned id into
     `wrangler.toml` (`[[hyperdrive]] id = "..."`), uncomment that block,
     and redeploy with `wrangler deploy`. Apply the schema first:
     `psql "$DATABASE_URL" -f db/schema.sql` (or the versioned migrations
     in `db/migrations/`).
2. **OpenRouter key**
   - Unlocks: real AI answers (assistant, summaries, translation,
     rewriting) server-side through the Worker; without it the app falls
     back to local in-browser helpers.
   - Secret / env name: `OPENROUTER_API_KEY` (Worker secret).
   - Exact command / place: `wrangler secret put OPENROUTER_API_KEY`.
     Never put it in the frontend bundle, Pages env, or `localStorage`.
3. **Payment provider keys**
   - Unlocks: charging for Plus/Pro plans, invoices that reflect real
     payments, refunds. Plans and invoices currently exist as data only;
     no payment code exists in the repo.
   - Secret / env name: no provider chosen yet — Stripe, PayPal or
     Flutterwave keys (provider secret key + webhook signing secret).
   - Exact command / place: once a provider is chosen, the secret key and
     webhook secret go in as Worker secrets (`wrangler secret put
     <PROVIDER>_SECRET_KEY`, `wrangler secret put <PROVIDER>_WEBHOOK_SECRET`),
     and the provider is selected/configured in the admin portal
     (Admin → Billing). Do not invent keys or a provider choice here.
4. **Transactional email keys**
   - Unlocks: real password-reset / email-verification codes, ticket
     replies and notification emails. Today the 6-digit codes are shown
     on screen in the demo because there is no email service.
   - Secret / env name: provider API key (provider not chosen yet — e.g.
     Resend, SendGrid, Mailgun).
   - Exact command / place: Worker secret (`wrangler secret put
     EMAIL_API_KEY` or the provider's named secret), consumed by the
     Queue `email` job handler in `worker/src/index.ts`. The Queue
     consumer currently only logs the job; the mail send is still to be
     written.
5. **FCM / VAPID keys (Web Push)**
   - Unlocks: real push delivery for notifications (likes, follows,
     messages, mentions, live-room alerts) instead of seeded in-app
     notifications.
   - Secret / env name: private key `VAPID_PRIVATE_KEY` (Worker secret);
     public key `VITE_VAPID_PUBLIC_KEY` (public-safe, Pages env — see
     `.env.example`).
   - Exact command / place: generate a VAPID key pair, then
     `wrangler secret put VAPID_PRIVATE_KEY` and set
     `VITE_VAPID_PUBLIC_KEY` to the public key in the Cloudflare Pages
     project environment variables. The private key must never appear in
     the repo, the frontend bundle, or Pages env.
6. **TURN server credentials (calls behind strict NATs)**
   - Unlocks: voice/video calls that connect when both peers are behind
     strict NATs/firewalls. Until then calls are STUN-only and will fail
     for those networks.
   - Secret / env name: TURN URL + username/credential (provider not
     chosen yet — e.g. Cloudflare Calls TURN, Twilio, or a self-hosted
     coturn).
   - Exact command / place: TURN URL goes in a Worker var / frontend
     config (public-safe URL only — it is not a secret); the username and
     credential go in as Worker secrets (`wrangler secret put
     TURN_USERNAME`, `wrangler secret put TURN_CREDENTIAL`) and are served
     to authenticated clients via the Worker, never hardcoded in the
     frontend. STUN-only until then.
