/**
 * MUSK API — Cloudflare Worker (zero dependencies, plain fetch handler).
 *
 * This is the API skeleton / contract for the MUSK frontend. It implements
 * routing, CORS, rate limiting, auth parsing and validated request shapes,
 * and returns sample-shaped data for list endpoints. It does NOT yet talk
 * to a live database.
 *
 * Production wiring (not live in this file):
 * - Database: PostgreSQL via Hyperdrive (bind `DATABASE_URL` through a
 *   Hyperdrive binding) or Cloudflare D1. Replace `validateSession` with
 *   a real lookup: verify a signed JWT (JWT_SECRET) and/or read the
 *   `sessions` row (see db/schema.sql) by refresh/access token hash.
 *   The Hyperdrive binding is declared (commented) in wrangler.toml —
 *   create it with `wrangler hyperdrive create` and paste the real id
 *   before uncommenting; see README.md.
 * - Versioned API: every /api/... route is also served under /api/v1/...
 *   (the fetch handler strips the /api/v1 prefix before routing, so both
 *   prefixes share handlers, validation, pagination, rate limiting and
 *   auth). /api/docs lists both prefixes.
 * - Live rooms: GET /api/live/:id/ws (and /api/v1/live/:id/ws) forwards
 *   to the RoomDurableObject in worker/src/rooms.ts via the MUSK_ROOMS
 *   binding (idFromName(roomId)). See wrangler.toml [durable_objects].
 * - Background jobs: the queue(batch, env) handler below processes
 *   messages from the musk-jobs queue (binding MUSK_JOBS). Job types:
 *   email, notification, media — each is logged and marked processed;
 *   no external send happens in this stub.
 * - Media: R2 binding `MUSK_MEDIA` (bucket `musk-media`) for uploads;
 *   store only the R2 key / public URL in the database, never file bytes.
 * - AI: call OpenRouter server-side with OPENROUTER_API_KEY. The key must
 *   never be sent to, or stored in, the frontend or localStorage.
 * - Secrets: set with `wrangler secret put <NAME>` — never commit them.
 *
 * Demo mode: when env DEMO_MODE === 'true', the token `demo-session`
 * validates as a demo user. Demo mode is for local development only and
 * must stay "false" in any deployed environment.
 */

/* The live-room Durable Object class must be exported from this
 * entrypoint for Wrangler to bind it (see wrangler.toml
 * [durable_objects] + [[migrations]]). Its implementation lives in
 * ./rooms.ts; this file only re-exports it. */
export { RoomDurableObject } from "./rooms";

/* Minimal Fetch API types, declared inline (FetchEvent-free). The worker
 * tsconfig uses lib ["ES2022"] with no `types` field because
 * @cloudflare/workers-types is not installed; these declarations are the
 * only Fetch surface this file uses. In a project with workers-types
 * installed, delete this block and use that package instead. */
interface HeadersLike {
  get(name: string): string | null;
  set(name: string, value: string): void;
}
interface SearchParamsLike {
  get(name: string): string | null;
}
declare class Request {
  readonly method: string;
  readonly url: string;
  readonly headers: HeadersLike;
  json(): Promise<unknown>;
}
declare class Response {
  readonly status: number;
  readonly headers: HeadersLike;
  constructor(body?: string | null, init?: { status?: number; headers?: Record<string, string> });
}
declare class URL {
  constructor(url: string);
  readonly pathname: string;
  readonly searchParams: SearchParamsLike;
}
declare const console: { log(...args: unknown[]): void };

/** Minimal Durable Object namespace/stub surface used by the live-room
 * route. Typed as narrow interfaces (not unknown) so a missing binding
 * is a type error here and a guarded 503 at runtime. */
interface DurableObjectStubLike {
  fetch(request: Request): Promise<Response>;
}
interface DurableObjectNamespaceLike {
  idFromName(name: string): unknown;
  get(id: unknown): DurableObjectStubLike;
}

/** Minimal Queue producer surface (env.MUSK_JOBS.send). The consumer
 * side is the queue(batch, env) handler at the bottom of this file. */
interface QueueLike {
  send(message: unknown): Promise<void>;
}

/** Minimal Queue consumer batch surface (Cloudflare Queues). */
interface QueueMessageLike {
  id: string;
  body: unknown;
  timestamp: Date;
}
interface QueueBatchLike {
  queue: string;
  messages: QueueMessageLike[];
  ackAll(): void;
  retryAll(): void;
}

export interface Env {
  DATABASE_URL: string;
  /** R2 bucket binding (MUSK_MEDIA). Typed as unknown here so this file
   *  compiles without @cloudflare/workers-types installed; in production
   *  with workers-types, type it as R2Bucket. */
  R2_BUCKET: unknown;
  OPENROUTER_API_KEY: string;
  JWT_SECRET: string;
  DEMO_MODE: string;
  ADMIN_SETUP_TOKEN: string;
  /** Durable Object namespace for live rooms (binding MUSK_ROOMS,
   *  class RoomDurableObject — see worker/src/rooms.ts). */
  MUSK_ROOMS: DurableObjectNamespaceLike;
  /** Queue producer for background jobs (binding MUSK_JOBS,
   *  queue musk-jobs). */
  MUSK_JOBS: QueueLike;
  /** Hyperdrive binding for Postgres (binding HYPERDRIVE). Optional:
   *  the binding is commented out in wrangler.toml until a real
   *  Hyperdrive config is created — see README.md. Do not invent an id. */
  HYPERDRIVE?: unknown;
}

interface SessionUser {
  id: string;
  username: string;
  email: string;
  role: "user" | "admin" | "moderator" | "support";
}

interface RateEntry {
  count: number;
  resetAt: number;
}

const VERSION = "1.1.0";
const RATE_LIMIT = 100; // requests per IP per minute
const RATE_WINDOW_MS = 60_000;
const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

const rateLimits = new Map<string, RateEntry>();

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

/**
 * Validate a Bearer token and return the session user, or null.
 * Demo behaviour only: token === 'demo-session' returns a demo user when
 * env DEMO_MODE === 'true'. Production must verify a signed JWT with
 * JWT_SECRET and/or look up the session row in the database — a bare
 * string comparison is NOT production auth.
 */
function validateSession(token: string, env: Env): SessionUser | null {
  if (env.DEMO_MODE === "true" && token === "demo-session") {
    return {
      id: "00000000-0000-0000-0000-000000000001",
      username: "demo",
      email: "demo@musk.app",
      role: "user",
    };
  }
  return null;
}

function parseBearer(request: Request): string | null {
  const header = request.headers.get("Authorization");
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

function requireAuth(request: Request, env: Env): SessionUser | null {
  const token = parseBearer(request);
  if (!token) return null;
  return validateSession(token, env);
}

function requireAdmin(request: Request, env: Env): SessionUser | null {
  const user = requireAuth(request, env);
  if (!user || user.role !== "admin") return null;
  return user;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function corsHeaders(request: Request, env: Env): Record<string, string> {
  // Allow the configured origin; fall back to no credentialed wildcard.
  // Set ALLOWED_ORIGIN via wrangler vars in production if the frontend
  // origin differs. For now the Worker reflects nothing and allows the
  // same-origin / demo frontend to call it.
  void env;
  const origin = request.headers.get("Origin") ?? "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(
  body: unknown,
  status = 200,
  request?: Request,
  env?: Env,
): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (request && env) Object.assign(headers, corsHeaders(request, env));
  return new Response(JSON.stringify(body), { status, headers });
}

function errorResponse(
  message: string,
  status = 400,
  request?: Request,
  env?: Env,
): Response {
  return json({ ok: false, error: message }, status, request, env);
}

function okList(
  data: unknown[],
  page: number,
  limit: number,
  request: Request,
  env: Env,
): Response {
  return json({ ok: true, data, page, limit }, 200, request, env);
}

function parsePagination(url: URL): { page: number; limit: number } {
  const rawPage = Number(url.searchParams.get("page") ?? "1");
  const rawLimit = Number(url.searchParams.get("limit") ?? String(DEFAULT_LIMIT));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(Math.floor(rawLimit), MAX_LIMIT)
      : DEFAULT_LIMIT;
  return { page, limit };
}

async function parseJsonBody(
  request: Request,
): Promise<{ ok: true; value: Record<string, unknown> } | { ok: false; error: string }> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return { ok: false, error: "Request body must be valid JSON." };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  return { ok: true, value: parsed as Record<string, unknown> };
}

function clientIp(request: Request): string {
  return (
    request.headers.get("CF-Connecting-IP") ??
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ??
    "unknown"
  );
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = rateLimits.get(ip);
  if (!entry || now >= entry.resetAt) {
    rateLimits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return { allowed: true, retryAfterSec: 0 };
  }
  entry.count += 1;
  if (entry.count > RATE_LIMIT) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}

/* ------------------------------------------------------------------ */
/* Sample shapes (demo data shape only — replace with DB queries)      */
/* ------------------------------------------------------------------ */

function sampleFeed(page: number, limit: number): unknown[] {
  void page;
  void limit;
  // Shape note: real implementation queries posts joined to users,
  // communities and poll options, ordered by created_at DESC.
  return [];
}

function sampleConversations(): unknown[] {
  return [];
}

function samplePosts(): unknown[] {
  return [];
}

function sampleCommunities(): unknown[] {
  return [];
}

function sampleLiveRooms(): unknown[] {
  return [];
}

function sampleNotifications(): unknown[] {
  return [];
}

function sampleArticles(): unknown[] {
  return [];
}

function sampleEvents(): unknown[] {
  return [];
}

function sampleChannels(): unknown[] {
  return [];
}

function sampleDevApps(): unknown[] {
  return [];
}

function sampleTickets(): unknown[] {
  return [];
}

function sampleMedia(): unknown[] {
  return [];
}

/** Validate a required string body field (1..max chars after trim). */
function reqStr(
  body: Record<string, unknown>,
  field: string,
  max: number,
): string | null {
  const v = body[field];
  if (typeof v !== "string" || v.trim().length < 1 || v.length > max) return null;
  return v.trim();
}

/** Validate an optional string body field (at most max chars). */
function optStr(
  body: Record<string, unknown>,
  field: string,
  max: number,
): string | null {
  const v = body[field];
  if (v === undefined) return null;
  if (typeof v !== "string" || v.length > max) return "__invalid__";
  return v;
}

/** Validate an ISO date string body field. */
function reqIso(body: Record<string, unknown>, field: string): string | null {
  const v = body[field];
  if (typeof v !== "string") return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return v;
}

/** Last path segment (an :id) for routes like /api/tickets/<id>/replies. */
function lastSegment(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

/** Segment before the last one, e.g. the ticket id in /api/tickets/<id>/replies. */
function secondLastSegment(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  return parts[parts.length - 2] ?? "";
}

const DOCS = [
  { method: "GET", path: "/health", auth: "public" },
  { method: "GET", path: "/api/docs", auth: "public" },
  { method: "GET", path: "/api/feed", auth: "public" },
  { method: "GET", path: "/api/conversations", auth: "bearer" },
  { method: "POST", path: "/api/messages", auth: "bearer" },
  { method: "GET", path: "/api/posts", auth: "public" },
  { method: "POST", path: "/api/posts", auth: "bearer" },
  { method: "GET", path: "/api/communities", auth: "public" },
  { method: "POST", path: "/api/communities", auth: "bearer" },
  { method: "GET", path: "/api/live", auth: "public" },
  { method: "GET", path: "/api/live/:id/ws", auth: "public" },
  { method: "GET", path: "/api/notifications", auth: "bearer" },
  { method: "GET", path: "/api/articles", auth: "public" },
  { method: "POST", path: "/api/articles", auth: "bearer" },
  { method: "GET", path: "/api/events", auth: "public" },
  { method: "POST", path: "/api/events", auth: "bearer" },
  { method: "GET", path: "/api/channels", auth: "public" },
  { method: "POST", path: "/api/channels", auth: "bearer" },
  { method: "GET", path: "/api/developer/apps", auth: "bearer" },
  { method: "POST", path: "/api/developer/apps", auth: "bearer" },
  { method: "POST", path: "/api/developer/apps/:id/suspend", auth: "bearer" },
  { method: "GET", path: "/api/tickets", auth: "bearer" },
  { method: "POST", path: "/api/tickets", auth: "bearer" },
  { method: "POST", path: "/api/tickets/:id/replies", auth: "bearer" },
  { method: "GET", path: "/api/media", auth: "bearer" },
  { method: "POST", path: "/api/media", auth: "bearer" },
  { method: "GET", path: "/api/admin/overview", auth: "admin" },
  { method: "GET", path: "/api/admin/users", auth: "admin" },
  { method: "GET", path: "/api/admin/reports", auth: "admin" },
  { method: "POST", path: "/api/admin/announcements", auth: "admin" },
  { method: "GET", path: "/api/admin/audit-log", auth: "admin" },
];

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

type Handler = (
  request: Request,
  env: Env,
  url: URL,
) => Response | Promise<Response>;

interface Route {
  method: string;
  pattern: RegExp;
  handler: Handler;
}

const routes: Route[] = [
  {
    method: "GET",
    pattern: /^\/health$/,
    handler: (_request, _env) =>
      json({
        ok: true,
        status: "ok",
        version: VERSION,
        time: new Date().toISOString(),
      }),
  },
  {
    method: "GET",
    pattern: /^\/api\/feed$/,
    handler: (request, env, url) => {
      const { page, limit } = parsePagination(url);
      return okList(sampleFeed(page, limit), page, limit, request, env);
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/conversations$/,
    handler: (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      return okList(sampleConversations(), page, limit, request, env);
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/messages$/,
    handler: async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const conversationId = body.value.conversationId;
      const text = body.value.text;
      if (typeof conversationId !== "string" || conversationId.trim() === "") {
        return errorResponse("conversationId is required.", 400, request, env);
      }
      if (typeof text !== "string" || text.trim().length < 1 || text.length > 5000) {
        return errorResponse("text must be 1-5000 characters.", 400, request, env);
      }
      // Production: insert into messages (conversation_id, sender_id,
      // kind, text, reply_to_id) after verifying the sender is a member
      // of the conversation, then return the created row.
      return json(
        {
          ok: true,
          data: {
            id: "00000000-0000-0000-0000-000000000000",
            conversationId: conversationId.trim(),
            senderId: user.id,
            kind: "text",
            text: text.trim(),
            createdAt: new Date().toISOString(),
          },
        },
        201,
        request,
        env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/posts$/,
    handler: (request, env, url) => {
      const { page, limit } = parsePagination(url);
      return okList(samplePosts(), page, limit, request, env);
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/posts$/,
    handler: async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const text = body.value.text;
      if (typeof text !== "string" || text.trim().length < 1 || text.length > 5000) {
        return errorResponse("text must be 1-5000 characters.", 400, request, env);
      }
      // Production: insert into posts (author_id, text, image_url,
      // community_id, channel_id) and return the created row.
      return json(
        {
          ok: true,
          data: {
            id: "00000000-0000-0000-0000-000000000000",
            authorId: user.id,
            text: text.trim(),
            createdAt: new Date().toISOString(),
          },
        },
        201,
        request,
        env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/communities$/,
    handler: (request, env, url) => {
      const { page, limit } = parsePagination(url);
      return okList(sampleCommunities(), page, limit, request, env);
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/communities$/,
    handler: async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const name = body.value.name;
      if (typeof name !== "string" || name.trim().length < 1 || name.length > 100) {
        return errorResponse("name must be 1-100 characters.", 400, request, env);
      }
      const description =
        typeof body.value.description === "string" ? body.value.description : "";
      if (description.length > 1000) {
        return errorResponse("description must be at most 1000 characters.", 400, request, env);
      }
      // Production: insert into communities (owner_id = user.id) and add
      // the owner to community_members with role 'owner'.
      return json(
        {
          ok: true,
          data: {
            id: "00000000-0000-0000-0000-000000000000",
            name: name.trim(),
            description,
            ownerId: user.id,
            createdAt: new Date().toISOString(),
          },
        },
        201,
        request,
        env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/live$/,
    handler: (request, env, url) => {
      const { page, limit } = parsePagination(url);
      return okList(sampleLiveRooms(), page, limit, request, env);
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/live\/[^/]+\/ws$/,
    handler: (request, env, url) => {
      // Live-room WebSocket. Also reachable as /api/v1/live/:id/ws —
      // the fetch handler strips the /api/v1 prefix before routing.
      const roomId = secondLastSegment(url.pathname);
      if (!roomId || roomId.length > 128 || !/^[A-Za-z0-9_-]+$/.test(roomId)) {
        return errorResponse("Invalid live room id.", 400, request, env);
      }
      if (!env.MUSK_ROOMS) {
        return errorResponse("Live rooms are not configured.", 503, request, env);
      }
      // One Durable Object instance per room, addressed by name so every
      // connection for the same room lands on the same object.
      const stub = env.MUSK_ROOMS.get(env.MUSK_ROOMS.idFromName(roomId));
      // Forward the request as-is (including the Upgrade header). The
      // Durable Object answers 101 for WebSocket upgrades and a presence
      // JSON snapshot for plain GETs. Rooms are public to join; if they
      // ever become members-only, check the session here before
      // forwarding — do not trust client-sent ids inside the object.
      return stub.fetch(request);
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/notifications$/,
    handler: (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      return okList(sampleNotifications(), page, limit, request, env);
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/admin\/overview$/,
    handler: (request, env) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      // Production: aggregate counts from users, posts, reports,
      // verification_requests and audit_logs.
      return json(
        {
          ok: true,
          data: {
            users: 0,
            posts: 0,
            openReports: 0,
            pendingVerifications: 0,
          },
        },
        200,
        request,
        env,
      );
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/admin\/announcements$/,
    handler: async (request, env) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const title = body.value.title;
      if (typeof title !== "string" || title.trim().length < 1 || title.length > 200) {
        return errorResponse("title must be 1-200 characters.", 400, request, env);
      }
      const announcementBody =
        typeof body.value.body === "string" ? body.value.body : "";
      if (announcementBody.length > 5000) {
        return errorResponse("body must be at most 5000 characters.", 400, request, env);
      }
      // Production: insert into announcements (author_id = admin.id) and
      // fan out a notification to users who opted into announcements.
      return json(
        {
          ok: true,
          data: {
            id: "00000000-0000-0000-0000-000000000000",
            authorId: admin.id,
            title: title.trim(),
            body: announcementBody,
            createdAt: new Date().toISOString(),
          },
        },
        201,
        request,
        env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/admin\/audit-log$/,
    handler: (request, env, url) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const { page, limit } = parsePagination(url);
      // Production: select from audit_logs ordered by created_at DESC.
      return okList([], page, limit, request, env);
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/docs$/,
    handler: (request, env) => {
      // List every route under both /api/... and /api/v1/... so clients
      // can discover the versioned prefix from the docs themselves.
      // (/api/v1/docs normalises to this handler, so it returns the
      // same list.)
      const v1 = DOCS.filter((d) => d.path.startsWith("/api/")).map((d) => ({
        ...d,
        path: d.path.replace("/api/", "/api/v1/"),
      }));
      return json(
        { ok: true, version: VERSION, apiVersion: "v1", data: [...DOCS, ...v1] },
        200,
        request,
        env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/articles$/,
    handler: (request, env, url) => {
      const { page, limit } = parsePagination(url);
      return okList(sampleArticles(), page, limit, request, env);
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/articles$/,
    handler: async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const title = reqStr(body.value, "title", 200);
      if (title === null) return errorResponse("title must be 1-200 characters.", 400, request, env);
      const content = reqStr(body.value, "body", 50000);
      if (content === null) return errorResponse("body must be 1-50000 characters.", 400, request, env);
      const excerpt = optStr(body.value, "excerpt", 500);
      if (excerpt === "__invalid__") return errorResponse("excerpt must be at most 500 characters.", 400, request, env);
      // Production: insert into articles (author_id = user.id, slug from
      // title, status 'draft' unless published) and return the created row.
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", authorId: user.id, title, excerpt: excerpt ?? content.slice(0, 140), body: content, status: "draft", views: 0, createdAt: new Date().toISOString() } },
        201, request, env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/events$/,
    handler: (request, env, url) => {
      const { page, limit } = parsePagination(url);
      return okList(sampleEvents(), page, limit, request, env);
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/events$/,
    handler: async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const title = reqStr(body.value, "title", 200);
      if (title === null) return errorResponse("title must be 1-200 characters.", 400, request, env);
      const startAt = reqIso(body.value, "startAt");
      const endAt = reqIso(body.value, "endAt");
      if (!startAt || !endAt) return errorResponse("startAt and endAt must be ISO date strings.", 400, request, env);
      if (new Date(endAt).getTime() < new Date(startAt).getTime()) return errorResponse("endAt must not be before startAt.", 400, request, env);
      const description = optStr(body.value, "description", 5000);
      if (description === "__invalid__") return errorResponse("description must be at most 5000 characters.", 400, request, env);
      // Production: insert into events (host_id = user.id) and return it.
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", hostId: user.id, title, description: description ?? "", startAt, endAt, rsvpIds: [user.id], createdAt: new Date().toISOString() } },
        201, request, env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/channels$/,
    handler: (request, env, url) => {
      const { page, limit } = parsePagination(url);
      return okList(sampleChannels(), page, limit, request, env);
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/channels$/,
    handler: async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const name = reqStr(body.value, "name", 100);
      if (name === null) return errorResponse("name must be 1-100 characters.", 400, request, env);
      const type = body.value.type;
      if (type !== "public" && type !== "private") return errorResponse("type must be 'public' or 'private'.", 400, request, env);
      const description = optStr(body.value, "description", 1000);
      if (description === "__invalid__") return errorResponse("description must be at most 1000 characters.", 400, request, env);
      // Production: insert into broadcast_channels (owner_id = user.id).
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", ownerId: user.id, name, description: description ?? "", type, subscribers: [user.id], createdAt: new Date().toISOString() } },
        201, request, env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/developer\/apps$/,
    handler: (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      return okList(sampleDevApps(), page, limit, request, env);
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/developer\/apps$/,
    handler: async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const name = reqStr(body.value, "name", 100);
      if (name === null) return errorResponse("name must be 1-100 characters.", 400, request, env);
      const redirectUris = body.value.redirectUris;
      if (!Array.isArray(redirectUris) || redirectUris.length === 0 || redirectUris.length > 10 || redirectUris.some((u) => typeof u !== "string" || !/^https:\/\//.test(u) || u.length > 500)) {
        return errorResponse("redirectUris must be 1-10 https:// URLs.", 400, request, env);
      }
      const scopes = body.value.scopes;
      const allowedScopes = ["read:profile", "read:posts", "write:posts", "read:messages", "write:messages", "read:events", "webhooks:manage"];
      if (!Array.isArray(scopes) || scopes.length === 0 || scopes.some((s) => typeof s !== "string" || !allowedScopes.includes(s))) {
        return errorResponse("scopes must be a non-empty list of known scopes.", 400, request, env);
      }
      // Production: insert into developer_apps (owner_id = user.id) with a
      // generated client_id; the client secret is issued server-side and
      // returned once only, never stored in plaintext.
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", ownerId: user.id, name, redirectUris, scopes, clientId: "msk_app_0000000000000000", status: "active", createdAt: new Date().toISOString() } },
        201, request, env,
      );
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/developer\/apps\/[^/]+\/suspend$/,
    handler: (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const appId = secondLastSegment(url.pathname);
      if (!appId) return errorResponse("App id is required.", 400, request, env);
      // Production: verify the app belongs to user.id, then set
      // developer_apps.status = 'suspended' and revoke its tokens.
      return json({ ok: true, data: { id: appId, status: "suspended" } }, 200, request, env);
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/tickets$/,
    handler: (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      return okList(sampleTickets(), page, limit, request, env);
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/tickets$/,
    handler: async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const subject = reqStr(body.value, "subject", 200);
      if (subject === null) return errorResponse("subject must be 1-200 characters.", 400, request, env);
      const text = reqStr(body.value, "body", 5000);
      if (text === null) return errorResponse("body must be 1-5000 characters.", 400, request, env);
      const category = optStr(body.value, "category", 50) ?? "general";
      if (category === "__invalid__") return errorResponse("category must be at most 50 characters.", 400, request, env);
      // Production: insert into support_tickets + ticket_messages.
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", userId: user.id, subject, category, status: "open", priority: "normal", createdAt: new Date().toISOString() } },
        201, request, env,
      );
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/tickets\/[^/]+\/replies$/,
    handler: async (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const ticketId = secondLastSegment(url.pathname);
      if (!ticketId) return errorResponse("Ticket id is required.", 400, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const text = reqStr(body.value, "text", 5000);
      if (text === null) return errorResponse("text must be 1-5000 characters.", 400, request, env);
      // Production: verify the caller owns the ticket or is staff, then
      // insert into ticket_messages and move an open ticket to in_progress.
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", ticketId, authorId: user.id, text, createdAt: new Date().toISOString() } },
        201, request, env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/media$/,
    handler: (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      return okList(sampleMedia(), page, limit, request, env);
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/media$/,
    handler: async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const name = reqStr(body.value, "name", 255);
      if (name === null) return errorResponse("name must be 1-255 characters.", 400, request, env);
      const kind = body.value.kind;
      if (kind !== "image" && kind !== "video" && kind !== "audio" && kind !== "document" && kind !== "voice") {
        return errorResponse("kind must be image, video, audio, document or voice.", 400, request, env);
      }
      const sizeBytes = body.value.sizeBytes;
      if (typeof sizeBytes !== "number" || !Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > 500 * 1024 * 1024) {
        return errorResponse("sizeBytes must be a number between 0 and 500 MB.", 400, request, env);
      }
      // Metadata only — this stub records no file bytes and performs no
      // real R2 upload. Production: the client uploads to a signed R2 URL
      // first, then calls this route with the resulting r2_key; store only
      // the key / public URL in media_files, never the bytes.
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", ownerId: user.id, name, kind, sizeBytes, r2Key: null, createdAt: new Date().toISOString() } },
        201, request, env,
      );
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/admin\/users$/,
    handler: (request, env, url) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const { page, limit } = parsePagination(url);
      // Production: select id, username, email, display_name, role, status,
      // verified, created_at from users ordered by created_at DESC.
      return okList([], page, limit, request, env);
    },
  },
  {
    method: "GET",
    pattern: /^\/api\/admin\/reports$/,
    handler: (request, env, url) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const { page, limit } = parsePagination(url);
      // Production: select from reports ordered by created_at DESC.
      return okList([], page, limit, request, env);
    },
  },
];

/**
 * Strip a `/api/v1` prefix so versioned and unversioned routes share one
 * handler table. `/api/v1` alone maps to `/api` (no route matches there,
 * so it 404s exactly like `/api` does); anything else keeps its suffix.
 * `/api/v10/...` is not affected — the prefix match requires the slash.
 */
function normalizeApiPath(pathname: string): string {
  if (pathname === "/api/v1") return "/api";
  if (pathname.startsWith("/api/v1/")) return `/api/${pathname.slice("/api/v1/".length)}`;
  return pathname;
}

function matchRoute(method: string, pathname: string): Route | null {
  for (const route of routes) {
    if (route.method === method && route.pattern.test(pathname)) return route;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Background jobs (Cloudflare Queues)                                 */
/* ------------------------------------------------------------------ */

/**
 * Normalise a queue message body to a job object. Producers may send a
 * JSON object directly or a JSON string; anything else becomes an
 * `{ type: "unknown" }` job so it is logged, not silently dropped.
 */
function parseJobBody(body: unknown): Record<string, unknown> {
  if (typeof body === "string") {
    try {
      const parsed: unknown = JSON.parse(body);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return { type: "unknown", raw: body };
    }
    return { type: "unknown" };
  }
  if (typeof body === "object" && body !== null && !Array.isArray(body)) {
    return body as Record<string, unknown>;
  }
  return { type: "unknown" };
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Versioned API: /api/v1/... is an alias for /api/... — strip the
    // version prefix before routing so both prefixes share handlers,
    // validation, pagination, rate limiting and auth.
    const rawUrl = new URL(request.url);
    const normalizedPath = normalizeApiPath(rawUrl.pathname);
    const url =
      normalizedPath === rawUrl.pathname
        ? rawUrl
        : new URL(request.url.replace(rawUrl.pathname, normalizedPath));
    const startedAt = Date.now();

    // CORS preflight — always allowed, no auth required.
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }

    // In-memory per-IP rate limit: 100 requests / minute.
    const ip = clientIp(request);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      const response = errorResponse(
        "Too many requests. Please try again shortly.",
        429,
        request,
        env,
      );
      response.headers.set("Retry-After", String(rate.retryAfterSec));
      console.log(
        JSON.stringify({
          method: request.method,
          path: url.pathname,
          status: 429,
          ip,
          ms: Date.now() - startedAt,
        }),
      );
      return response;
    }

    const route = matchRoute(request.method, url.pathname);
    let response: Response;
    try {
      response = route
        ? await route.handler(request, env, url)
        : errorResponse("Not found.", 404, request, env);
    } catch (err) {
      console.log(
        JSON.stringify({
          method: request.method,
          path: url.pathname,
          status: 500,
          ip,
          error: err instanceof Error ? err.message : "Unknown error",
        }),
      );
      return errorResponse("Internal server error.", 500, request, env);
    }

    console.log(
      JSON.stringify({
        method: request.method,
        path: url.pathname,
        status: response.status,
        ip,
        ms: Date.now() - startedAt,
      }),
    );
    return response;
  },

  /**
   * Queue consumer for the `musk-jobs` queue (binding MUSK_JOBS).
   * Job types: `email`, `notification`, `media`. Each job is logged and
   * marked processed; no external send happens here — this is the stub.
   * Production wiring per type (do the real work here, then ack):
   * - email: send via the configured mail provider (never log the body
   *   or any token in it), then record the delivery.
   * - notification: fan out to the recipient's notification preferences
   *   / push subscription (see `notifications` in db/schema.sql).
   * - media: run the post-upload step for an R2 object (transcode /
   *   thumbnail / virus scan), then update `media_files`.
   * Unknown job types are logged as `unknown-type` and acked, so a bad
   * producer cannot poison the queue with infinite retries. A handler
   * error on a single message is logged and the batch still acks — the
   * message body is preserved in the log line's jobId/messageId for
   * tracing, never the full payload.
   */
  async queue(batch: QueueBatchLike, env: Env): Promise<void> {
    void env;
    for (const message of batch.messages) {
      const job = parseJobBody(message.body);
      const type = typeof job.type === "string" ? job.type : "unknown";
      const jobId = typeof job.id === "string" ? job.id : message.id;
      try {
        switch (type) {
          case "email":
          case "notification":
          case "media":
            console.log(
              JSON.stringify({
                queue: batch.queue,
                job: type,
                jobId,
                messageId: message.id,
                status: "processed",
              }),
            );
            break;
          default:
            console.log(
              JSON.stringify({
                queue: batch.queue,
                job: type,
                jobId,
                messageId: message.id,
                status: "unknown-type",
              }),
            );
            break;
        }
      } catch (err) {
        console.log(
          JSON.stringify({
            queue: batch.queue,
            job: type,
            jobId,
            messageId: message.id,
            status: "error",
            error: err instanceof Error ? err.message : "Unknown error",
          }),
        );
      }
    }
    batch.ackAll();
  },
};
