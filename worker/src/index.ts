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

const VERSION = "1.0.0";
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
];

function matchRoute(method: string, pathname: string): Route | null {
  for (const route of routes) {
    if (route.method === method && route.pattern.test(pathname)) return route;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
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
};
