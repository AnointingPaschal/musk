# MUSK

[![CI](https://github.com/AnointingPaschal/musk/actions/workflows/ci.yml/badge.svg)](https://github.com/AnointingPaschal/musk/actions/workflows/ci.yml)

MUSK is a premium communication + social app: messaging, a social feed,
communities, live audio/video rooms, moments, a team workspace, business
pages, calls, and an admin portal — in one product.

Branding: white dominant, Navy `#142B4A`, Deep Navy `#0B1729`, Royal Blue
`#2864DC`, Light Blue `#EAF2FF`, Soft Grey `#F3F5F8`, Border `#E3E8EF`, Text
Grey `#64748B`, Success `#16865B`. Inter only. Light theme by default, with a
deep-navy dark theme. No violet, cyan, gradients or glass in the admin portal
or Developer Centre. The logo lives at `public/logo.svg`.

Live site: https://musk-6gh.pages.dev/ — Cloudflare Pages, GitHub-connected
(`AnointingPaschal/musk`, `main` branch, `npm run build` → `dist`).

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | Vite + React 18 + TypeScript + Tailwind CSS 3 + react-router-dom 6 + lucide-react |
| API | Cloudflare Worker, plain `fetch` handler, zero dependencies (`worker/src/index.ts` + `worker/src/db.ts` D1 store + `worker/src/rooms.ts` Durable Object + `worker/src/push.ts` Web Push) |
| Database | Cloudflare D1 (SQLite, binding `MUSK_DB`, database `musk-db`) — the live store; schema + seed are created on first request by `worker/src/db.ts`. PostgreSQL (`db/schema.sql`, via Hyperdrive) remains the long-term schema reference. |
| Media storage | Cloudflare R2 (bucket `musk-media`, binding `MUSK_MEDIA`) |
| Live rooms | Cloudflare Durable Objects (`RoomDurableObject`, binding `MUSK_ROOMS`) |
| Background jobs | Cloudflare Queues (`musk-jobs`, binding `MUSK_JOBS`) |
| AI | OpenRouter (server-side only, key never leaves the server) |
| Auth (production) | JWT sessions backed by the `sessions` table; salted password hashes |

## Project structure

```
musk/
├── README.md                 # This file
├── STORE_API.md              # Shared contract for page builders (read first)
├── package.json              # Frontend scripts and dependencies
├── index.html                # App entry
├── vite.config.ts            # Vite config
├── tailwind.config.js        # Tailwind config (navy / royal / mist)
├── wrangler.toml             # Worker config (musk-api, R2 binding, vars)
├── .env.example              # Environment variable template (no real secrets)
├── public/
│   └── logo.svg              # MUSK logo
├── src/
│   ├── main.tsx              # React entry
│   ├── App.tsx               # Router
│   ├── index.css             # Tailwind + global styles
│   ├── lib/                  # Store, types, AI helpers, utils
│   ├── components/           # Shared UI (Avatar, Modal, Btn, Card, ...)
│   ├── pages/                # App pages (feed, chat, communities, ...)
│   └── admin/                # Admin portal pages
├── db/
│   ├── schema.sql            # Full PostgreSQL schema (source of truth)
│   └── migrations/
│       └── 001_initial.sql   # Versioned initial migration (identical content)
└── worker/
    ├── tsconfig.json         # Strict TS config for the Worker
    └── src/
        ├── index.ts          # Cloudflare Worker API (zero dependencies)
        ├── db.ts             # D1 store (SQLite) + in-memory fallback
        ├── rooms.ts          # Live-room Durable Object (WebSocket rooms)
        ├── signalling.ts     # Live-room signalling validation
        └── push.ts           # Web Push storage + RFC 8291 delivery
```

## Local development

```bash
npm install
npm run dev        # Vite dev server (frontend only, demo data in the browser)
npm run build      # tsc + vite build — must pass before any deploy
npm run preview    # Preview the production build locally on port 4173
```

The frontend runs entirely on demo data stored locally in the browser. The
Worker in `worker/` is the API contract for the production backend; it is
not required to run the frontend demo.

### Connection status

The frontend currently reads demo data locally: the TanStack Query hooks
in `src/lib/queries.ts` use the `demoFetch*` wrappers over the local store,
so the app works with no server at all. The typed API client
(`src/lib/api.ts`) points at `VITE_API_URL` when it is set, and falls back
to same-origin `/api/...` when it is unset — there is no hardcoded
localhost URL. Until the live Worker is wired in, setting `VITE_API_URL`
does not switch the app to live data: reads stay on demo data, and a
`VITE_API_URL` that points at an unreachable Worker simply means live
calls fail while the demo data keeps showing. No live-connection indicator
exists in Settings in the files read this round — a Settings → Connection
indicator is in progress, so verify it exists before relying on it.

### CI

Every push and pull request to `main` runs the CI workflow
(`.github/workflows/ci.yml`): Node 20, `npm ci`, `npm test`,
`npm run build`, and the Worker typecheck
(`npx tsc -p worker/tsconfig.json --noEmit`). No deploy step and no
secrets are involved. The badge at the top of this file reflects the
latest run on `main`; no CI run has been observed yet from this repo copy,
so the badge is unproven until the first run goes green.

### Demo accounts (demo-only)

These accounts exist only in the frontend demo store. They are **not**
real accounts, they have no backend, and they must never be used as
production credentials.

| Account | Email | Password |
| --- | --- | --- |
| Demo user | `demo@musk.app` | `Demo1234!` |
| Demo admin | `admin@musk.app` | `Admin1234!` |

## Features

### Chat
Direct messages and group chats, text / image / file / voice messages,
replies, reactions, read receipts, editing and deletion, mute and archive,
message forwarding, and group creation.

### Feed
Posts with text and images, likes, emoji reactions, reposts, saves,
comments, polls with timed voting, reporting, and community/channel posts.

### Communities
Create and join communities, member roles (owner / admin / member),
text and announcement channels, and member management.

### Live rooms
Audio and video rooms, scheduled or live now, with hosts, speakers and
audience, hand-raising, and in-room chat.

### Moments
Ephemeral posts (text or image) that expire after 24 hours, with an
audience of everyone, followers, or close friends.

### Workspace
Teams, projects, kanban tasks (todo / doing / done), assignees and due
dates, project notes, and team files stored in R2.

### Business
Business pages with categories, member teams, announcements, and a
verification flow (`none` → `pending` → `verified` / `rejected`).

### Calls
Audio and video calls (via `getUserMedia` in the demo), call history with
direction, duration, and missed-call flags.

### Notifications
Likes, follows, messages, mentions, announcements, and live-room alerts,
with per-user notification preferences.

### Admin
White/navy admin portal at `/admin` (role-gated: admin / moderator /
support in `RequireAdmin`, plus role-based visibility inside — Super Admin
sees everything; Moderator sees Overview / Content / Communities / Audit;
Support sees Overview / Users / Tickets; Billing, AI, Integrations,
Settings and Roles are Super Admin only). Sub-routes: `/admin/users`,
`/admin/content`, `/admin/communities`, `/admin/businesses`,
`/admin/tickets`, `/admin/billing`, `/admin/ai`, `/admin/integrations`,
`/admin/analytics`, `/admin/settings`, `/admin/roles`, `/admin/audit-logs`
(legacy `/admin/moderation`, `/admin/reports`, `/admin/subscriptions`,
`/admin/api-keys`, `/admin/features`, `/admin/notifications`,
`/admin/health`, `/admin/setup` still resolve). Every sub-page uses live
store data only — no fake analytics; numbers are labelled as live store
data and zero states are honest. Overview has date filters, period-over-period
comparisons, SVG charts from real counts and CSV export. Users covers
search/filter, suspend/reinstate, verification decisions and per-user audit
history. Content covers posts, articles, media, events, broadcast channels
and appeals. Billing covers plan pricing, entitlements, invoices, refunds
(recorded as a refund invoice — invoices have no update method), failed
payments and local discount codes; no card details anywhere. AI covers
OpenRouter config, usage/cost estimates (labelled estimates — no token
counter exists in the store) and local quota drafts; secrets are never
shown. Settings covers theme, feature flags (which gate the user app via
Layout), announcements, broadcasts and local drafts for platform name,
maintenance mode, registration, email, file limits and terms/privacy
versions — each draft is labelled, with the full gap list on the page.
Roles & permissions documents all eight roles and custom roles (local
only). Integrations covers API keys (shown once), developer apps and
webhooks. Audit logs list every `adminAction` with filter/search and CSV
export. See [Admin provisioning](#admin-provisioning) below.

### Developer Centre
`/developer` (gated by the `developer` feature flag): developer
registration, app registration (client ID, redirect URIs, scopes), OAuth
info, a real API-docs table that mirrors `worker/src/index.ts` (also at
`GET /api/docs`), API keys and scoped tokens (shown once), webhooks with
delivery logs, usage analytics from store counts, rate limits (100
req/min per IP) and a sandbox note. No secrets are exposed in browser code.

### AI
An in-app assistant, post summaries, translation, and rewriting. In the
demo these run locally in the browser; in production they call OpenRouter
server-side through the Worker, using the model configured in `ai_config`.

### Subscriptions
Plans seeded by the schema: **Free $0**, **Plus $9/month**, **Pro
$19/month**. Subscriptions link a user to a plan; billing itself is not
implemented — integrate a payment provider before charging anyone.

## Database setup

PostgreSQL 14+ is required (`pgcrypto`, `citext`).

```bash
# Fresh database — apply the schema (source of truth):
psql "$DATABASE_URL" -f db/schema.sql

# …or apply the versioned migration instead (identical content).
# Do not apply both to the same database for the initial load.
psql "$DATABASE_URL" -f db/migrations/001_initial.sql

# Then apply the spec-features migration (also reflected in schema.sql):
psql "$DATABASE_URL" -f db/migrations/002_spec.sql
```

The schema covers: `users`, `sessions`, `conversations`,
`conversation_members`, `messages`, `message_reactions`, `message_reads`,
`posts`, `post_likes`, `post_reactions`, `post_reposts`, `post_saves`,
`comments`, `polls`, `poll_options`, `poll_votes`, `communities`,
`community_members`, `channels`, `live_rooms`, `live_room_participants`,
`live_room_messages`, `moments`, `teams`, `team_members`, `projects`,
`tasks`, `team_files`, `businesses`, `business_members`,
`business_announcements`, `notifications`, `notification_preferences`,
`calls`, `reports`, `audit_logs`, `api_keys`, `announcements`,
`feature_flags`, `ai_config`, `plans`, `subscriptions`,
`verification_requests`, `follows`, and `blocks`.

It includes `updated_at` triggers, indexes on every foreign key plus
`created_at DESC`, a `(user_id, read)` index for notifications, a
`(conversation_id, created_at)` index for messages, and a GIN full-text
index on posts. Migration `002_spec.sql` adds `articles`,
`article_likes`, `events`, `event_rsvps`, `broadcast_channels`,
`broadcast_channel_subscribers`, `broadcast_posts`, `account_lists`,
`account_list_members`, `bookmark_collections`,
`bookmark_collection_posts`, `bookmark_collection_articles`,
`developer_apps`, `api_scopes`, `webhooks`, `webhook_deliveries`, `bots`,
`bot_installations`, `media_files`, `support_tickets`, `ticket_messages`,
`invoices`, `cases` and `appeals`, plus the eight newer feature flags
(`articles`, `events`, `channels`, `developer`, `bots`, `media`, `lists`,
`bookmarks`). Row Level Security is documented as commented SQL in
`db/schema.sql`: RLS is **not** enabled by default because the Worker
connects with a single service role and enforces authorisation in
application code. If Postgres is ever exposed directly to clients, enable
RLS and add the example policies from the schema comments first.

Seed data applied by the schema: the three plans (Free $0, Plus $9,
Pro $19), all fifteen default feature flags (`liveRooms`, `moments`,
`aiAssistant`, `business`, `workspace`, `calls`, `polls`, `articles`,
`events`, `channels`, `developer`, `bots`, `media`, `lists`,
`bookmarks`), the seven API scopes, and a single `ai_config` row
(default model `anthropic/claude-3.5-sonnet`, AI disabled by default).

### Migrations

New schema changes go in `db/migrations/NNN_description.sql` in order,
and the change is also reflected in `db/schema.sql` so a fresh install
stays equivalent to a migrated one. Never edit `001_initial.sql` after it
has been applied to a shared database — write a new migration instead.

### D1 setup (alternative to Postgres)

`worker/src/index.ts` names Cloudflare D1 as an alternative database for
the Worker. To use it:

```bash
npx wrangler d1 create musk-db
# ^ copy the returned database id into wrangler.toml under [[d1_databases]]
#   (binding name MUSK_DB — no such block exists in wrangler.toml yet),
#   then deploy:
npx wrangler deploy
```

Caveat, stated plainly: `db/schema.sql` is written for PostgreSQL
(`pgcrypto`, `citext`, Postgres-specific syntax) and does **not** apply
to D1's SQLite as-is. A SQLite-adapted migration for D1 has not been
written yet, and the Worker has no D1 queries — D1 is a documented option,
not a wired store. Until that migration and wiring exist, Postgres via
Hyperdrive (above) is the only database path with a schema.

## Worker deploy (API)

The Worker is a zero-dependency TypeScript `fetch` handler. It provides
CORS with preflight, JSON body parsing, a `{ ok: false, error }` error
envelope, in-memory per-IP rate limiting (100 req/min, `429` with
`Retry-After`), request logging, and Bearer-token auth parsing.

Routes: `GET /health`, `GET /api/docs`, `GET /api/feed`,
`GET /api/conversations`, `POST /api/messages`, `GET /api/posts`,
`POST /api/posts`, `GET /api/communities`, `POST /api/communities`,
`GET /api/live`, `GET /api/live/:id/ws` (WebSocket, Durable Object),
`GET /api/notifications`, `GET /api/articles`,
`POST /api/articles`, `GET /api/events`, `POST /api/events`,
`GET /api/channels`, `POST /api/channels`, `GET /api/developer/apps`,
`POST /api/developer/apps`, `POST /api/developer/apps/:id/suspend`,
`GET /api/tickets`, `POST /api/tickets`, `POST /api/tickets/:id/replies`,
`GET /api/media`, `POST /api/media` (metadata only — no real R2 upload in
the Worker stub), `GET /api/admin/overview`, `GET /api/admin/users`,
`GET /api/admin/reports`, `POST /api/admin/announcements`,
`GET /api/admin/audit-log`, `POST /api/push/subscriptions`,
`POST /api/push/send` (admin only; `501` until `VAPID_PRIVATE_KEY` is
set). Unknown routes return `404` JSON. List endpoints accept
`?page&limit` (max `limit` 100) and return
`{ ok: true, data, page, limit, total }`. All writes are validated (lengths,
ISO dates, https redirect URIs, known scopes, media kind/size).

### D1 persistence (Cloudflare SQLite)

The Worker persists posts, messages, conversations, notifications,
communities, articles, events, tickets (+ replies), push subscriptions
and the audit log in D1 (`worker/src/db.ts`, binding `MUSK_DB`). On the
first request it runs `CREATE TABLE IF NOT EXISTS` for every table and,
when the posts table is empty, seeds 6 sample posts (hashtags
`#Photography` `#DesignSystems` `#Music` `#AI` `#Product`), 3
communities, 2 articles and 2 events — so `GET /api/v1/feed` returns
real rows immediately after deploy. No migration files are needed for
D1. `GET /api/admin/overview` counts real D1 rows (users = distinct
authors/senders/ticket owners, posts, open tickets, communities);
`/api/admin/users` derives users from real activity and
`/api/admin/reports` honestly returns an empty list (no reports table
yet). `POST /api/admin/announcements` writes a row to `audit_log`.
If the `MUSK_DB` binding is absent the Worker uses a module-level
in-memory store with the same interface and logs
`MUSK_DB binding absent — using in-memory fallback (data will not persist)`;
it never crashes and never pretends that data persists.

```bash
# From the repo root. Requires Wrangler (npx wrangler) and a Cloudflare login.

# One-time D1 setup — run in this order:
npx wrangler d1 create musk-db
# ^ copy the returned database id into wrangler.toml ([[d1_databases]]
#   database_id), replacing REPLACE_WITH_D1_ID. Do NOT invent an id.
# No migrations to apply: the schema is created on first request via
# ensureSchema — `wrangler d1 migrations apply` is not needed.

# Deploy the Worker (also applies the Durable Object migration, tag "v1"):
npx wrangler deploy
```

### API versioning

Every `/api/...` route is also served under `/api/v1/...` — same
handlers, same validation, pagination, rate limiting and auth; the
Worker strips the `/api/v1` prefix before routing. `GET /api/docs`
(and `GET /api/v1/docs`) lists every route under both prefixes, with
`version` and `apiVersion: "v1"` in the response. New routes must be
added once (under `/api/...`) — the `/api/v1/...` mirror is automatic.
`/api/...` stays working unchanged; clients should move to `/api/v1/...`.

### Live rooms (Durable Objects)

`GET /api/live/:id/ws` (and `/api/v1/live/:id/ws`) forwards to the
`RoomDurableObject` (`worker/src/rooms.ts`, binding `MUSK_ROOMS`) via
`idFromName(roomId)` — one object instance per room. A WebSocket upgrade
returns `101` and joins the room; a plain `GET` returns a presence
snapshot `{ ok: true, room, connections, peers }`. Client frames are JSON text,
validated by `validateSignallingMessage` in `worker/src/signalling.ts`:
`{ "type": "ping" }` → `pong` (sender only),
`{ "type": "message", "text": "..." }` (1–5000 chars) → broadcast to all
connected sockets, `{ "type": "join", "peerId", "name" }` → the joiner
gets `{ "type": "joined", "room", "connections", "peers" }` and everyone
else gets a `{ "type": "presence", ... }` broadcast,
`{ "type": "offer" | "answer", "to", "from", "sdp" }` and
`{ "type": "ice-candidate", "to", "from", "candidate" }` are relayed to
the socket whose `peerId` matches `to` (sender gets
`{ "type": "error", "error": "Peer not in room." }` when it does not),
`{ "type": "leave", "peerId" }` removes the peer and broadcasts
presence, anything else → `{ "type": "error", ... }` (sender only).
Join/leave/close broadcasts `{ "type": "presence", "room", "connections", "peers" }`.
Rooms are public to join; if they ever become members-only, enforce the
session in the Worker route before forwarding. Messages are not persisted
by the object — append chat lines to `live_room_messages` from the Worker
or a queue consumer. The `[[migrations]] tag = "v1"` entry in
`wrangler.toml` registers the class (`new_sqlite_classes`); bump the tag
whenever a new Durable Object class is added.

### Background jobs (Queues)

Producers send jobs with `env.MUSK_JOBS.send({ type, ... })` to the
`musk-jobs` queue; the Worker's `queue(batch, env)` handler consumes
them. Job types: `email`, `notification`, `media` — each is logged and
marked processed (`batch.ackAll()`); **no external send happens in the
stub**. Unknown types are logged as `unknown-type` and acked so a bad
producer cannot poison the queue. The queue must exist before deploy
(see commands below). Real per-type work (mail provider, notification
fan-out, R2 post-upload steps) goes in the `queue()` handler — see the
comments there.

### Push notifications (Web Push)

Subscriptions are stored in D1 (`push_subscriptions`) via
`POST /api/push/subscriptions` (auth required; `endpoint` must be
`https://`, `p256dh` a 65-byte uncompressed P-256 key, `auth` 16 bytes,
both base64url). `POST /api/v1/push/send` (admin only,
`{ userId?, title, body }`) delivers with real RFC 8291 `aes128gcm`
encryption (ECDH P-256 + HKDF + AES-128-GCM) and a VAPID JWT signed
ES256 (`worker/src/push.ts`, Web Crypto only), and returns
`{ ok, sent, failed, errors[] }` counted from the actual delivery
attempts — it never claims a delivery that failed. Without
`VAPID_PRIVATE_KEY` it returns `501` (`Push delivery not configured —
set VAPID_PRIVATE_KEY.`); `VAPID_PUBLIC_KEY` is optional and is derived
from the private key when missing. Set both with
`wrangler secret put VAPID_PRIVATE_KEY` / `VAPID_PUBLIC_KEY` (the
public key is also the `VITE_VAPID_PUBLIC_KEY` value the frontend uses
to subscribe). The encryption round-trip is covered by
`tests/push.test.ts`.

### Hyperdrive (Postgres) and DATABASE_URL

`DATABASE_URL` is the PostgreSQL connection string: it is used to create
the Hyperdrive config and for local `psql` / migrations, and it is **not**
a Worker secret the code reads at runtime in production. Production reads
go through the Hyperdrive binding `HYPERDRIVE` (`env.HYPERDRIVE` in
`worker/src/index.ts`, currently optional). The binding is commented out
in `wrangler.toml` until a real config exists — create it, paste the
returned id, uncomment the block, redeploy. Until then the Worker
persists to D1 (see [D1 persistence](#d1-persistence-cloudflare-sqlite)
above), not Postgres.

```bash
# From the repo root. Requires Wrangler (npx wrangler) and a Cloudflare login.

# One-time setup — run in this order:
npx wrangler r2 bucket create musk-media
npx wrangler queues create musk-jobs
npx wrangler d1 create musk-db
# ^ copy the returned D1 database id into wrangler.toml ([[d1_databases]]
#   database_id), replacing REPLACE_WITH_D1_ID. Do NOT invent an id.
#   No D1 migrations to apply — schema is created on first request.
npx wrangler hyperdrive create musk-db --connection-string "$DATABASE_URL"
# ^ copy the returned Hyperdrive id into wrangler.toml ([[hyperdrive]] id),
#   uncomment that block, then deploy. Do NOT invent an id.

# Deploy the Worker (also applies the Durable Object migration, tag "v1"):
npx wrangler deploy

# Type-check the Worker (no install needed — TypeScript is already a devDependency):
npx tsc -p worker/tsconfig.json --noEmit
```

### Secrets

Set every secret with `wrangler secret put <NAME>` — never put real values
in `wrangler.toml`, `.env`, or the repo.

| Secret / var | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string (via Hyperdrive in production) |
| `OPENROUTER_API_KEY` | OpenRouter API key (server-side AI only) |
| `JWT_SECRET` | Secret used to sign/verify session JWTs |
| `ADMIN_SETUP_TOKEN` | One-time token for first-admin provisioning (see below) |
| `DEMO_MODE` | `vars` value, `"false"` in production; `"true"` only for local demo |
| `MUSK_MEDIA` | R2 binding, bucket `musk-media` (already in `wrangler.toml`) |
| `MUSK_ROOMS` | Durable Object binding, class `RoomDurableObject` (already in `wrangler.toml`, migration tag `v1`) |
| `MUSK_JOBS` | Queue binding, queue `musk-jobs` — create the queue first: `wrangler queues create musk-jobs` |
| `HYPERDRIVE` | Hyperdrive binding — TO-BE-CREATED: `wrangler hyperdrive create musk-db --connection-string "$DATABASE_URL"`, then paste the real id into `wrangler.toml` and uncomment the block |

## Cloudflare Pages deploy (frontend)

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Framework preset:** Vite (or none, with the command above)
- **Environment variables:** copy the public-safe values from
  `.env.example` as needed. Do **not** put `DATABASE_URL`,
  `OPENROUTER_API_KEY`, `JWT_SECRET`, or `ADMIN_SETUP_TOKEN` in Pages
  environment variables — those belong to the Worker as secrets.

## R2 setup

1. In the Cloudflare dashboard, create an R2 bucket named `musk-media`.
2. The binding is already declared in `wrangler.toml`:
   `[[r2_buckets]] binding = "MUSK_MEDIA", bucket_name = "musk-media"`.
3. Uploads go through the Worker, which stores the object under a
   generated key and records only that key (`team_files.r2_key`,
   `messages.attachment_url`, `posts.image_url`) in the database.
4. If public reads are needed, serve media through a Worker route or a
   public R2 domain — do not hand out raw R2 credentials to the frontend.

## Admin provisioning

There is **no hardcoded admin password** anywhere in this repo. The demo
admin credentials (`admin@musk.app` / `Admin1234!`) work only in the
frontend demo store and must never be treated as a production admin.

To create the first real admin:

1. Set `ADMIN_SETUP_TOKEN` as a Worker secret to a long random value:
   `wrangler secret put ADMIN_SETUP_TOKEN`.
2. Use the one-time `/admin/setup` flow with that token to create the
   first admin account (the endpoint validates the token, creates the
   admin user, and the token should then be rotated / removed).
3. All later admin changes (role changes, suspension, verification) happen
   through the admin portal by an existing admin, and every action is
   written to `audit_logs`.

If the setup token is lost or leaked, rotate it with
`wrangler secret put ADMIN_SETUP_TOKEN` and re-run provisioning.

## Security notes

- Passwords are stored as hashes only (`users.password_hash`). In the
  frontend demo, hashing is salted SHA-256 for illustration; production
  must use a slow password hash (bcrypt / argon2 / scrypt) — never plain
  SHA-256 and never plaintext.
- Production sessions are JWTs verified server-side (`JWT_SECRET`) and
  backed by the `sessions` table (refresh-token hashes, expiry, device,
  IP, location). Sessions can be revoked per device.
- No secrets in the frontend or `localStorage`. The OpenRouter key is
  session-only in the demo (kept in memory, never persisted) and
  server-side only in production.
- The Worker rate-limits per IP (100 req/min) and validates every write:
  message/post text is 1–5000 characters, `conversationId` is required,
  community names are 1–100 characters, and so on. Validate again at the
  database layer (the schema has matching `CHECK` constraints).
- Admin routes require a session whose role is `admin`; other roles get
  `403`. Audit every admin action.
- Never log tokens, passwords, or API keys. API keys are shown once at
  creation and stored only as hashes (`api_keys.key_hash`).
- Keep `DEMO_MODE="false"` in every deployed environment. Demo mode
  accepts the literal token `demo-session` and must never be enabled
  outside local development.

## Environment variables

| Variable | Where | Required | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | Worker secret / local | Yes (prod) | PostgreSQL connection string |
| `R2_ACCOUNT_ID` | Local / deploy tooling | For R2 uploads | See `.env.example` |
| `R2_ACCESS_KEY_ID` | Secret | For R2 uploads | Server-side only |
| `R2_SECRET_ACCESS_KEY` | Secret | For R2 uploads | Server-side only |
| `R2_BUCKET` | Var | Yes | `musk-media` |
| `R2_PUBLIC_URL` | Var | Optional | Public media base URL, if used |
| `OPENROUTER_API_KEY` | Worker secret | For AI | Server-side only |
| `OPENROUTER_DEFAULT_MODEL` | Var | Optional | Default `anthropic/claude-3.5-sonnet` |
| `JWT_SECRET` | Worker secret | Yes (prod) | Long random secret |
| `ADMIN_SETUP_TOKEN` | Worker secret | First admin only | One-time, rotate after use |
| `DEMO_MODE` | Worker var | No | `"false"` in production |
| `MUSK_JOBS_QUEUE` | Var | No | `musk-jobs` (Queue name; binding `MUSK_JOBS`) |
| `HYPERDRIVE_ID` | Deploy tooling | For Hyperdrive | Placeholder `REPLACE_WITH_HYPERDRIVE_ID` until created — paste the real id into `wrangler.toml`, never invent one |
| `MUSK_DB` | D1 binding, database `musk-db` — create first: `wrangler d1 create musk-db`, then paste the real id into `wrangler.toml` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Secrets | For push | Only if push is enabled; private key is the base64url P-256 scalar, public key optional (derived from private when missing). Frontend also needs `VITE_VAPID_PUBLIC_KEY` (same public value) |
| `VITE_API_URL` | Pages var | Frontend | Deployed Worker URL (e.g. `https://musk-api.<subdomain>.workers.dev`); unset = same-origin `/api` |
| `VITE_API_URL` | Pages env | No | Worker base URL for the frontend client, e.g. `https://musk-api.<subdomain>.workers.dev` (placeholder only — no real Worker URL exists yet). Unset → same-origin `/api/...`. Public-safe; it is only a URL, never a secret |
| `VITE_VAPID_PUBLIC_KEY` | Pages env | For push | Public VAPID key for Web Push (same value as `VAPID_PUBLIC_KEY`; public-safe). The private key (`VAPID_PRIVATE_KEY`) is a Worker secret only and must never appear here |

Copy `.env.example` to `.env` for local values. Never commit a real
`.env` — it is gitignored.

## Known demo limitations

- All data in the frontend demo is local sample data in the browser.
  Nothing is saved to a server, and refreshing / resetting demo data
  restores the seed state.
- The OpenRouter key is session-only in the demo: it is kept in memory,
  never persisted, and AI calls fall back to local in-browser helpers
  without a key.
- Calls use `getUserMedia` for local camera/microphone; there is no real
  signalling server or peer connection in the demo.
- Real-time updates (new messages, live rooms, notifications) are
  simulated in the demo; production live rooms now have a real transport
  (Durable Object WebSockets via `GET /api/v1/live/:id/ws` — see
  [Live rooms](#live-rooms-durable-objects)), but message/notification
  fan-out still needs the database wiring + queue consumers.
- The Worker persists to D1 and seeds sample content on first use —
  `GET /api/v1/feed` returns real rows after deploy. Without the
  `MUSK_DB` binding it falls back to in-memory data that does not
  survive a redeploy (and logs that fact). Auth is still demo-only
  (`demo-session` with `DEMO_MODE="true"`); production JWT sessions are
  not wired yet.
- Subscriptions exist as data only; no payment provider is integrated.

## Troubleshooting

| Symptom | Likely cause / fix |
| --- | --- |
| `npm run build` fails on types | Run `npx tsc -b` and fix the reported file; do not skip the type-check |
| Worker returns `401` | No (or an invalid) `Authorization: Bearer <token>` header; in demo mode use `demo-session` only with `DEMO_MODE="true"` |
| Worker returns `403` on `/api/admin/*` | The session user is not an admin |
| Worker returns `429` | Per-IP rate limit (100 req/min) — wait for the `Retry-After` seconds |
| `psql: extension "citext" does not exist` | The Postgres user lacks permission to create extensions; ask the DB admin or use a managed Postgres that allows it |
| Schema apply fails on a re-run | Re-running `schema.sql` is mostly idempotent (`IF NOT EXISTS` / `ON CONFLICT`), but enum creation and triggers are guarded — check the first error line, not the last |
| Pages build succeeds but the app is blank | Check the build output is `dist` and that `npm run build` passes locally first |
| Media uploads fail | Check the `MUSK_MEDIA` R2 binding and that the bucket `musk-media` exists |
| Live-room WebSocket returns `503` | The `MUSK_ROOMS` Durable Object binding is missing — check `[durable_objects]` and the `[[migrations]]` entry in `wrangler.toml`, then redeploy |
| Queue jobs never run | The queue does not exist yet — run `wrangler queues create musk-jobs`, then redeploy so the `[[queues.consumers]]` entry binds |
| Deploy fails on the Hyperdrive block | The id is still the `REPLACE_WITH_HYPERDRIVE_ID` placeholder — create the config (`wrangler hyperdrive create musk-db --connection-string "$DATABASE_URL"`) and paste the real id, or leave the block commented out |
| Demo login fails | Demo accounts only work in the frontend demo; check the exact email/password, including case |
