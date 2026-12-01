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
| 2 | Branding | **done** | Navy `#142B4A` / royal `#2864DC`, Inter, light theme default, logo in `public/logo.svg`. Remaining: one amber community colour fixed in seed (see Small-gap audit); `src/pages/Profile.tsx:9` still lists amber/green/red avatar colours. |
| 3 | Responsive layout | **done** | 250px left nav / 680px feed / 300px right rail (`src/components/Layout.tsx`), mobile bottom nav + floating compose button. |
| 4 | Public website | **demo-only** | Landing + About / Features / Pricing / Contact / Privacy / Terms / Status / Support pages render (`src/pages/Public.tsx`, `src/pages/Landing.tsx`); all copy and numbers are static sample content. |
| 5 | Auth / profiles | **demo-only** | Login / register / forgot / reset / verify flows work end-to-end in the browser (`src/pages/Auth.tsx`, `src/lib/store.tsx`); auth is client-side salted SHA-256 demo hashing with an in-memory session — see `SECURITY.md`. Profiles, follow/block, verification requests work on sample data. |
| 6 | Feed | **demo-only** | Composer (text, image, video, doc, poll, schedule, quote, drafts), likes, reactions, comments, reposts, saves, polls, pins, report, tabs — all working on local state; posts now load through TanStack Query over the demo wrapper (`src/lib/api.ts` `demoFetchFeed`). No server persistence. |
| 7 | Explore / search | **demo-only** | Trending hashtags, popular discussions, suggested accounts, communities, videos, rooms, events, articles, businesses (`src/pages/Explore.tsx`, `src/pages/Search.tsx`). Hashtag derivation is NOT shared between Layout / Explore / Search — see Small-gap audit. |
| 8 | Messaging | **demo-only** | DMs, groups, replies, edits, deletes, reactions, forwards, stars, mute/archive, scheduling, voice notes (local `getUserMedia` recording), GIF/sticker placeholders (`src/pages/Chat.tsx`). No server, no delivery — messages live in local state only. |
| 9 | Voice / video | **demo-only** | Calls page uses local `getUserMedia` for camera/mic (`src/pages/Calls.tsx:88`); there is no signalling server and no `RTCPeerConnection` anywhere in the repo. |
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
| 21 | Notifications | **demo-only** | In-app notifications, preferences, quiet hours (`src/pages/Notifications.tsx`). Simulated/seeded; no push delivery — **pending external credential** (VAPID keys, push service). |
| 22 | Admin portal | **demo-only** | Overview, users, content, reports, verification, billing, analytics (real counts from local state), audit log, API keys, feature flags, AI settings, announcements (`src/pages/Admin.tsx`). Role-gated in the frontend; the Worker admin routes are a skeleton returning sample-shaped data. |
| 23 | Support centre | **demo-only** | Contact form, FAQ, ticket list + replies + status (`src/pages/Public.tsx`, tickets in store). Local state only; no mailbox or helpdesk behind it. |
| 24 | Monetization | **demo-only** | Free / Pro $9 / Business $19 plans, subscribers, invoices, plan switching (`src/lib/seed.ts`, store `selectPlan`). No payment provider is integrated — no Stripe/PayPal/Flutterwave code exists in the repo. |
| 25 | Database | **pending external credential** | Schema is the source of truth and is complete on paper: `db/schema.sql` (69 `CREATE TABLE` statements) + versioned migrations `db/migrations/001_initial.sql`, `002_spec.sql`. No live Postgres exists; nothing has been run against a hosted database. |
| 26 | API architecture | **demo-only** | Worker is a full typed skeleton: routing, CORS, rate limiting, auth parsing, validated request shapes, admin routes, Durable Object rooms, shared contracts (`worker/src/contracts.ts`, 120 exports). List endpoints return sample-shaped (empty) data until wired to the database. Frontend typed client in `src/lib/api.ts`. |
| 27 | Routes | **done** | 51 `path=` matches in `src/App.tsx` (spec: 48 routes) including public, auth, app, `/admin/*` and a 404 page. |
| 28 | Engineering quality | **done** | `npm test` (Vitest + Testing Library, 56 tests: utils, store, auth validation, Feed component) passing; `npm run build` (`tsc -b && vite build`) passing. No CI pipeline configured yet. |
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
- **Not fixed (other agents own the files):** trending hashtags are derived
  three different ways (Layout vs Explore vs Search) and Feed's "Trending" is
  top-liked posts, not hashtags; `src/pages/Profile.tsx:9` still offers
  amber/green/red avatar colours; Admin range select offers 30/90 days but
  charts cap at 14 days (`src/pages/Admin.tsx:252`, `Admin.tsx:973`).
- **Verified OK in code:** chat composer wraps (`Chat.tsx:801` `flex flex-wrap`,
  textarea `max-h-28 flex-1`); admin bar-chart labels are 2-letter weekday
  abbreviations at fontSize 9 (`Admin.tsx:114-141`, labels at `:261` / `:977`),
  no clipping in the SVG geometry; demo banner sits above the sticky header
  and scrolls away (`Layout.tsx` banner div, header `sticky top-0`).
