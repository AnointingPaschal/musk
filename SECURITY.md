# MUSK — Security Notes

Applies to the demo build in this repo (frontend in `src/`, Worker skeleton in
`worker/`, schema in `db/`). Read alongside `DEVELOPMENT_CHECKLIST.md`.

## 1. Authentication (demo)

- **Demo credentials are salted SHA-256 hashes, never plaintext.**
  `src/lib/utils.ts` (`DEMO_CREDENTIALS`, `sha256Hex`) stores only
  `hash = SHA-256(password + salt)` for `demo@musk.app` / `Demo1234!`
  (`userId: u-demo`) and `admin@musk.app` / `Admin1234!` (`userId: u-admin`).
  The test suite (`tests/utils.test.ts`) reproduces both hashes from the
  passwords, proving the stored values are real hashes of the demo passwords.
- **Login** (`src/lib/store.tsx` `login`) hashes the attempt with the stored
  salt and compares hashes; it never sees or stores a plaintext password.
  Suspended accounts are refused at login.
- **Registration** (`store.tsx` `register`) generates a fresh random salt per
  account, hashes with SHA-256, and keeps the credential **in memory only**
  (module-level `registeredCreds` map) — it is never written to `localStorage`.
- **Password reset / email verification codes** are 6-digit codes kept in
  memory-only maps (`resetCodes`, `verifyCodes`) and deleted after use. In
  this demo build the code is shown on screen (`src/pages/Auth.tsx` `codeBox`)
  because there is no email service; the UI says so explicitly.
- **Sessions are in-memory + localStorage state only.** Signing in sets
  `currentUserId` in the store, which is persisted to `localStorage` under
  `musk-state-v2` (`store.tsx` `loadState` / persist effect). There is no
  token, no expiry, no server-side session. The persisted state contains no
  passwords, hashes, tokens or keys (comment in `store.tsx`).
- **Role gate.** `/admin/*` is wrapped in `RequireAdmin` (`src/App.tsx`) and
  the admin page itself guards sections by role (`Admin.tsx` `Guard`,
  roles `admin` / `moderator` / `support`). The demo admin account is the only
  seeded admin. The role check is client-side only — see §6.
- **Password rules as implemented** (`Auth.tsx`): username 3–20 chars,
  `[a-zA-Z0-9_]` only (with a live availability check); password ≥ 8 chars
  with at least one digit; display name ≥ 2 chars. `passwordStrength`
  (`utils.ts`) scores length, case mix, digits and symbols (5-point scale).
  Changing a password requires the current password (`store.tsx`
  `changePassword`); demo-account passwords cannot be changed through that
  path.
- **Sessions list / revoke** (`Settings.tsx`, store `revokeSession`) and
  **two-factor flag** (`setTwoFactor`) are UI + local state only; no real
  second factor exists yet.

## 2. Rate limiting (Worker)

- `worker/src/index.ts:140` — `RATE_LIMIT = 100` requests per IP per minute;
  over-limit requests get `429` with a `retryAfterSec` (`:283-286`).
  `MAX_LIMIT = 100` caps paginated list sizes (`:142`).
- This is an in-memory per-isolate counter in the Worker skeleton. It is not
  a substitute for Cloudflare's edge rate limiting in production.
- The frontend has **no** login rate limiting: demo login attempts are
  unlimited. Production must add server-side throttling / lockout for
  sign-in (see §6).

## 3. Validation

- **Worker** validates every write before handling it (`worker/src/index.ts`):
  message/post text 1–5000 chars (`:485`, `:526`); community name 1–100 chars,
  description ≤ 1000 (`:564-570`); room ids alphanumeric + `-_`, ≤ 128 chars
  (`:606`). Helpers `requireString` / `optionalString` (`:355`, `:367`) reject
  wrong types and over-long values.
- **Frontend** validates auth forms (above), post composer (empty post is
  blocked; the Post button is disabled), and community/channel names.
- **Database layer** mirrors the same limits with `CHECK` constraints in
  `db/schema.sql` (validate again at the DB layer — the schema is the
  backstop if the Worker is bypassed).
- API keys (`store.tsx` `generateApiKey`, `Admin.tsx` / `Developer.tsx`) are
  shown **once** at creation and only a prefix is stored afterwards
  (`msk_live_…`, `hash: sha256:…` placeholder in the demo); the full secret is
  never persisted.

## 4. Audit logging

- **Frontend (demo):** every admin role/price change goes through
  `adminAction` (`store.tsx`), which prepends to `state.auditLog`
  (`{ id, adminId, action, detail, createdAt }`) and is shown in the admin
  Audit Log section. Reports, verification decisions and user
  suspend/activate are also recorded in local state.
- **Worker (skeleton):** `GET /api/admin/audit-log` (`worker/src/index.ts:423`)
  is an admin-only route returning sample-shaped data; the production comment
  at `:700` says to select from `audit_logs` ordered by `createdAt DESC`.
  No audit rows are written anywhere yet.
- **Never log secrets.** The codebase never logs tokens, passwords or API
  keys (grep-verified 2026-12-01). The OpenRouter key is kept in memory only
  (`store.tsx` `aiKey`, never persisted) and sent only to OpenRouter from the
  browser in demo mode.

## 5. What is demo-only (do not mistake for production security)

- **Client-side demo auth.** Anyone can read the salted hashes and the demo
  passwords from this repo; the "admin" is whoever knows `Admin1234!`. The
  role gate, audit log, sessions and plan/billing state all live in the
  browser and can be edited by the user in DevTools.
- **Simulated realtime / push / payments.** Messages, notifications, live
  rooms and calls are local state or local `getUserMedia`; there is no
  signalling server, no WebSocket connection from the frontend, no push
  delivery (no VAPID keys), and no payment provider. Plans and invoices are
  data only.
- **No live Postgres.** `db/schema.sql` and the migrations exist but have
  never been applied to a hosted database; the Worker returns sample-shaped
  (empty) lists until wired to the DB.
- **Worker demo mode.** When env `DEMO_MODE === 'true'`, the literal token
  `demo-session` validates as a demo user (`worker/src/index.ts:153-159`).
  Demo mode is for local development only and must stay `"false"` in any
  deployed environment.
- **AI key in the browser.** In demo mode the user's OpenRouter key is typed
  into the browser and sent directly to `openrouter.ai` (`src/lib/ai.ts`
  `callOpenRouter`). That is acceptable for a personal demo; it must never be
  the production design.

## 6. What a production deployment must change

1. **Server-side auth.** Replace SHA-256 demo hashing with a slow password
   hash (bcrypt / argon2 / scrypt) — never plain SHA-256 and never plaintext.
   Sessions must be JWTs verified server-side (`JWT_SECRET`) and backed by
   the `sessions` table (refresh-token hashes, expiry, device, IP, location),
   revocable per device. Set `DEMO_MODE="false"` everywhere deployed.
2. **HTTP-only cookies.** Do not store session tokens in `localStorage` (XSS
   can read it). Use `HttpOnly`, `Secure`, `SameSite` cookies issued by the
   Worker.
3. **Real Postgres via Hyperdrive — or D1.** Apply `db/schema.sql` (or the versioned
   migrations) to a hosted Postgres, bind `DATABASE_URL` through a Hyperdrive
   binding, and replace the Worker's `validateSession` and sample list
   handlers with real queries. Keep the `CHECK` constraints as the validation
   backstop. The alternative named in `worker/src/index.ts` is Cloudflare
   D1: create it with `wrangler d1 create musk-db` and paste the returned id
   into `wrangler.toml` under `[[d1_databases]]` (no such binding exists in
   `wrangler.toml` yet). Whichever store is chosen, create it and paste the
   id before the first real deploy — see §8.
4. **Secrets in Workers secrets only.** `JWT_SECRET`, `ADMIN_SETUP_TOKEN`,
   `OPENROUTER_API_KEY`, `DATABASE_URL`, R2 keys, VAPID keys — set with
   `wrangler secret put <NAME>`; never commit them, never ship them in the
   frontend bundle, never put them in `localStorage`. The OpenRouter key must
   be server-side only in production.
5. **Enforce auth server-side.** The Worker's admin routes already return 403
   for non-admin sessions (`worker/src/index.ts:638` etc.) — keep that, and
   never rely on the frontend role gate alone. Add server-side login
   throttling / lockout and audit-log writes to `audit_logs` on every admin
   action.
6. **Media via R2.** Wire the `MUSK_MEDIA` R2 binding (bucket `musk-media`);
   store only the R2 key / public URL in the database, never file bytes;
   validate content type and size server-side.
7. **Realtime via Durable Objects.** Finish `worker/src/rooms.ts` (WebSocket
   presence/chat) and point the frontend at it instead of simulated rooms;
   add a real push service (VAPID keys) for notifications — see §9 and §10.
   Set the keys explicitly: `wrangler secret put VAPID_PRIVATE_KEY` for the
   private key, and `VITE_VAPID_PUBLIC_KEY` in the Pages environment
   variables for the public key. No push delivery exists until both are set.
8. **Create the Cloudflare resources before the first deploy.** R2 bucket
   `musk-media` (`wrangler r2 bucket create musk-media`), queue `musk-jobs`
   (`wrangler queues create musk-jobs`), and either a Hyperdrive config
   (`wrangler hyperdrive create musk-db --connection-string "$DATABASE_URL"`,
   paste the id into `wrangler.toml`) or a D1 database (`wrangler d1 create
   musk-db`, paste the id into `wrangler.toml` `[[d1_databases]]`). The
   Worker deploy binds these names; a missing resource fails the deploy or
   leaves the Worker serving empty data.
9. **Rotate the admin setup token.** `ADMIN_SETUP_TOKEN` is a one-time
   token for first-admin provisioning (`wrangler secret put
   ADMIN_SETUP_TOKEN`). After the first admin exists, rotate it (set a new
   random value) or remove it — a leaked setup token lets anyone create an
   admin. Set `JWT_SECRET` to a long random value at the same time, and keep
   `DEMO_MODE="false"` in every deployed environment.
10. **Security headers + edge rate limiting.** Add Cloudflare edge rate-limit
    rules (the Worker's in-memory 100 req/min is per-isolate), CSP, and
    `X-Content-Type-Options` / `Referrer-Policy` headers on Pages + Worker.
11. **Payments via a real provider.** Integrate Stripe (or equivalent) with
    server-side webhook verification before charging; never trust plan state
    from the client.

## 7. Environment variables

See `.env.example` and `README.md` (Environment variables). Required for
production: `DATABASE_URL`, `JWT_SECRET`, `ADMIN_SETUP_TOKEN`,
`OPENROUTER_API_KEY` (server-side), R2 credentials, VAPID keys. Copy
`.env.example` to `.env` for local values; never commit a real `.env`
(it is gitignored).

## 8. D1-backed Worker (when D1 is the chosen store)

- **Status: not wired.** `worker/src/index.ts` names Cloudflare D1 as an
  alternative to Postgres-via-Hyperdrive, but no `[[d1_databases]]`
  binding exists in `wrangler.toml` yet and the Worker returns
  sample-shaped data. Do not claim D1 is live until the binding exists,
  the id is pasted, and a query has been observed against it.
- **Data at rest.** D1 is SQLite on Cloudflare's storage; data at rest is
  encrypted by the platform. That does not make application-level
  protection unnecessary: passwords must still be slow hashes (bcrypt /
  argon2 / scrypt — see §6.1), API keys stored as hashes only
  (`api_keys.key_hash`), and refresh tokens stored as hashes in the
  `sessions` table, never plaintext.
- **Per-route auth.** The same rules apply whichever store backs the
  Worker: every route checks the session before touching the database
  (`validateSession` in `worker/src/index.ts`), admin routes require a
  session whose role is `admin` and return `403` otherwise, and writes
  are validated (lengths, types, known scopes) before any query runs.
  A D1 binding changes where the data lives, not who may read it — never
  add a route that queries D1 without going through the session check.
- **Least privilege.** The Worker is the only writer: D1 is never exposed
  to the browser, and the frontend must never receive a D1 credential or
  connection string. Migrations (`db/migrations/`) are applied with
  `wrangler d1 migrations apply` / `wrangler d1 execute` from a trusted
  machine, never from client code.
- **Backups.** D1 has no automatic user-managed backup in this setup:
  export the data (`wrangler d1 export`) on a schedule before any
  destructive migration, and test restoring it.

## 9. WebRTC signalling (calls and live rooms)

- **Status: demo-only.** Calls use local `getUserMedia` only; there is no
  signalling server and no `RTCPeerConnection` in the repo. Live rooms
  have a Durable Object transport (`worker/src/rooms.ts`) that is not yet
  wired to the frontend.
- **Room codes are not secrets.** A live-room id / join code is an
  address, not a credential: anyone who has the code can join the room
  (the Durable Object forwards WebSocket upgrades by room id with no
  membership check today). Rooms are public to join by design in this
  build — never share a room code expecting it to stay private, and never
  discuss sensitive matters in a room whose code has been shared widely.
- **Private rooms need session checks before forwarding.** Before any
  room becomes members-only, enforce the session in the Worker route
  (`GET /api/live/:id/ws`) before forwarding to the Durable Object:
  verify the Bearer token, load the room's membership (host / speaker /
  audience) from the database, and reject non-members with `403`. The
  Durable Object itself must not become the authorisation layer — it
  cannot verify JWTs against the sessions table on its own.
- **Media is peer-to-peer.** Signalling carries only session descriptions
  and ICE candidates, never audio/video. Do not log SDP or ICE candidates
  (they can contain local IP addresses), and require DTLS-SRTP (the
  WebRTC default) — never send media over plain RTP.
- **TURN credentials are short-lived.** When TURN is added for strict
  NATs, issue time-limited credentials from the Worker to authenticated
  users only; never ship a long-lived TURN username/credential in the
  frontend bundle.

## 10. Web Push (VAPID)

- **Status: not configured.** No VAPID keys exist, no push subscription is
  stored, and notifications are seeded in-app data only.
- **Keys.** Web Push uses a VAPID key pair: the **private key**
  (`VAPID_PRIVATE_KEY`) is a Worker secret only — set with
  `wrangler secret put VAPID_PRIVATE_KEY`, never in the repo, never in
  the frontend bundle, never in Pages environment variables, never in
  `localStorage`. The **public key** (`VITE_VAPID_PUBLIC_KEY`) is
  public-safe by design and is the only push value the frontend may hold
  (Pages env, see `.env.example`).
- **Subscriptions are stored server-side.** A push subscription (endpoint
  + keys) lets the server wake a browser, so it is sensitive: store
  subscriptions in the database, tied to the owning user, and never expose
  one user's subscriptions to another user. The Worker must check the
  session before returning or deleting a subscription, and must delete
  subscriptions the push service reports as expired/gone (`410`).
- **Rotation.** If the private key leaks, generate a new VAPID pair,
  rotate the Worker secret, update `VITE_VAPID_PUBLIC_KEY`, and expect
  existing subscriptions to stop working until users re-subscribe — that
  is the correct failure mode, not a reason to keep a leaked key.
- **Content.** Never put message text, names, or other personal content in
  a push payload unless it is encrypted for the subscriber; send a minimal
  "you have a new message" signal and let the app fetch the content over
  an authenticated request.
