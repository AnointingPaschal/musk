/**
 * MUSK D1 store — persistence layer for the Cloudflare Worker.
 *
 * Two backends behind one `MuskStore` interface:
 * - D1 (Cloudflare SQLite) when `env.MUSK_DB` is bound — data persists.
 * - A module-level in-memory store when the binding is absent — same
 *   interface, same seed data, but data lives only for the isolate's
 *   lifetime. `getStore` logs a clear line in that case and never crashes.
 *
 * Schema is created on first use (`ensure()` runs CREATE TABLE IF NOT
 * EXISTS for every table, then seeds sample rows when the posts table
 * is empty). No migration files are needed for D1.
 *
 * Zero dependencies. The D1 surface is declared inline so the worker
 * tsconfig keeps passing without @cloudflare/workers-types.
 */

declare const console: { log(...args: unknown[]): void };
declare const crypto: { randomUUID(): string };

/* ------------------------------------------------------------------ */
/* Minimal D1 surface                                                  */
/* ------------------------------------------------------------------ */

export interface D1PreparedStatementLike {
  bind(...args: unknown[]): {
    run(): Promise<{ success: boolean }>;
    all(): Promise<{ results: unknown[] }>;
    first(): Promise<unknown | null>;
  };
}

export interface D1DatabaseLike {
  prepare(sql: string): D1PreparedStatementLike;
}

/* ------------------------------------------------------------------ */
/* Row shapes returned to callers (camelCase, frontend-shaped)         */
/* ------------------------------------------------------------------ */

export interface PostOut {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  imageUrl?: string;
  communityId?: string;
  likes: string[];
  reactions: { emoji: string; userIds: string[] }[];
  reposts: string[];
  savedBy: string[];
  comments: { id: string; postId: string; authorId: string; text: string; createdAt: string }[];
  reported: boolean;
  createdAt: string;
}

export interface MessageOut {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  text: string;
  kind: string;
  createdAt: string;
}

export interface ConversationOut {
  id: string;
  type: string;
  name?: string;
  memberIds: string[];
  createdAt: string;
}

export interface NotificationOut {
  id: string;
  userId: string;
  kind: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

export interface CommunityOut {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  memberCount: number;
  createdAt: string;
}

export interface ArticleOut {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  authorId: string;
  authorName: string;
  status: string;
  views: number;
  createdAt: string;
}

export interface EventOut {
  id: string;
  title: string;
  description: string;
  location: string;
  startAt: string;
  endAt: string;
  hostId: string;
  rsvpIds: string[];
  createdAt: string;
}

export interface TicketMessageOut {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
}

export interface TicketOut {
  id: string;
  userId: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  messages: TicketMessageOut[];
  createdAt: string;
}

export interface AuditOut {
  id: string;
  actorId: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface AdminUserOut {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: string;
  status: string;
  verified: boolean;
  createdAt: string;
}

export interface PushSubscriptionRow {
  endpoint: string;
  userId: string;
  p256dh: string;
  auth: string;
  createdAt: string;
}

export interface OverviewCounts {
  users: number;
  posts: number;
  openTickets: number;
  communities: number;
  openReports: number;
  pendingVerifications: number;
}

/* ------------------------------------------------------------------ */
/* Store interface                                                     */
/* ------------------------------------------------------------------ */

export interface MuskStore {
  /** Create tables if missing and seed sample rows when posts is empty. */
  ensure(): Promise<void>;
  listPosts(page: number, limit: number): Promise<{ rows: PostOut[]; total: number }>;
  createPost(input: {
    authorId: string;
    authorName: string;
    text: string;
    imageUrl?: string;
    communityId?: string;
  }): Promise<PostOut>;
  listConversations(userId: string, page: number, limit: number): Promise<{ rows: ConversationOut[]; total: number }>;
  createMessage(input: {
    conversationId: string;
    senderId: string;
    senderName: string;
    text: string;
    kind?: string;
  }): Promise<MessageOut>;
  listNotifications(userId: string, page: number, limit: number): Promise<{ rows: NotificationOut[]; total: number }>;
  createNotification(input: { userId: string; kind: string; title: string; body: string }): Promise<NotificationOut>;
  listCommunities(page: number, limit: number): Promise<{ rows: CommunityOut[]; total: number }>;
  createCommunity(input: { name: string; slug: string; description: string; category: string }): Promise<CommunityOut>;
  listArticles(page: number, limit: number): Promise<{ rows: ArticleOut[]; total: number }>;
  createArticle(input: {
    authorId: string;
    authorName: string;
    slug: string;
    title: string;
    excerpt: string;
    body: string;
    status: string;
  }): Promise<ArticleOut>;
  listEvents(page: number, limit: number): Promise<{ rows: EventOut[]; total: number }>;
  createEvent(input: {
    hostId: string;
    title: string;
    description: string;
    location: string;
    startAt: string;
    endAt: string;
  }): Promise<EventOut>;
  listTickets(userId: string | null, page: number, limit: number): Promise<{ rows: TicketOut[]; total: number }>;
  createTicket(input: { userId: string; subject: string; category: string; body: string }): Promise<TicketOut>;
  getTicket(id: string): Promise<TicketOut | null>;
  addTicketReply(ticketId: string, authorId: string, text: string): Promise<TicketMessageOut | null>;
  overview(): Promise<OverviewCounts>;
  listAdminUsers(page: number, limit: number): Promise<{ rows: AdminUserOut[]; total: number }>;
  addAudit(actorId: string, action: string, detail: string): Promise<AuditOut>;
  listAuditLog(page: number, limit: number): Promise<{ rows: AuditOut[]; total: number }>;
  upsertPushSubscription(sub: PushSubscriptionRow): Promise<void>;
  listPushSubscriptions(userId?: string): Promise<PushSubscriptionRow[]>;
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `id-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  }
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function slugify(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return slug.length > 0 ? slug : "item";
}

function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter((v): v is string => typeof v === "string");
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === "string");
    } catch {
      return [];
    }
  }
  return [];
}

function parseJsonObjectArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as T[];
    } catch {
      return [];
    }
  }
  return [];
}

function asRecord(row: unknown): Record<string, unknown> {
  return (row ?? {}) as Record<string, unknown>;
}

function asString(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function asNumber(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}

function asBool(v: unknown): boolean {
  return v === 1 || v === true;
}

function displayNameFromId(id: string): string {
  return id.replace(/^(seed-|u-)/, "").replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "Musk user";
}

/* ------------------------------------------------------------------ */
/* Schema + seed                                                       */
/* ------------------------------------------------------------------ */

const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, author_id TEXT NOT NULL, author_name TEXT NOT NULL DEFAULT '', text TEXT NOT NULL, image_url TEXT, community_id TEXT, likes_json TEXT NOT NULL DEFAULT '[]', comments_json TEXT NOT NULL DEFAULT '[]', reposts_json TEXT NOT NULL DEFAULT '[]', saved_by_json TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, sender_id TEXT NOT NULL, sender_name TEXT NOT NULL DEFAULT '', text TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'text', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS conversations (id TEXT PRIMARY KEY, type TEXT NOT NULL DEFAULT 'dm', name TEXT, member_ids_json TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS notifications (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS communities (id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '', member_count INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS articles (id TEXT PRIMARY KEY, slug TEXT NOT NULL, title TEXT NOT NULL, excerpt TEXT NOT NULL DEFAULT '', body TEXT NOT NULL, author_id TEXT NOT NULL, author_name TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'draft', views INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '', start_at TEXT NOT NULL, end_at TEXT NOT NULL, host_id TEXT NOT NULL, rsvp_ids_json TEXT NOT NULL DEFAULT '[]', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, subject TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'general', status TEXT NOT NULL DEFAULT 'open', priority TEXT NOT NULL DEFAULT 'normal', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS ticket_messages (id TEXT PRIMARY KEY, ticket_id TEXT NOT NULL, author_id TEXT NOT NULL, text TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_subscriptions (endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)`,
];

interface SeedPost {
  authorId: string;
  authorName: string;
  text: string;
}

const SEED_POSTS: SeedPost[] = [
  { authorId: "seed-maya", authorName: "Maya Chen", text: "Golden hour over the harbour never gets old. Took this on my walk home tonight and it still stopped me in my tracks. #Photography" },
  { authorId: "seed-ken", authorName: "Ken Okafor", text: "Shipping a small update to our design system today: clearer tokens, fewer one-off colours, and docs that match the code. #DesignSystems" },
  { authorId: "seed-sara", authorName: "Sara Lindqvist", text: "Sunday playlist is ready: three hours of calm piano and strings for deep work sessions. What are you listening to this week? #Music" },
  { authorId: "seed-ana", authorName: "Ana Ruiz", text: "We tried an AI-assisted draft for the community newsletter and it cut editing time in half. Still needs a human eye, but the first pass is real. #AI" },
  { authorId: "seed-demo", authorName: "Demo User", text: "Welcome to MUSK. Say hello, share something you made, and find your people. This is the start of something good. #Product" },
  { authorId: "seed-priya", authorName: "Priya Nair", text: "Prototype v2 is live for testers. The onboarding flow is half the length it was, and early feedback is encouraging. #Product" },
];

const SEED_COMMUNITIES: { name: string; slug: string; description: string; category: string; memberCount: number }[] = [
  { name: "Photography Circle", slug: "photography-circle", description: "Share your shots, get honest feedback, and learn from photographers at every level.", category: "Photography", memberCount: 128 },
  { name: "Design Systems", slug: "design-systems", description: "Tokens, components, and the craft of building interfaces that scale.", category: "Design", memberCount: 86 },
  { name: "Music Makers", slug: "music-makers", description: "Producers, players, and listeners sharing what they are working on.", category: "Music", memberCount: 214 },
];

const SEED_ARTICLES: { slug: string; title: string; excerpt: string; body: string; authorId: string; authorName: string; views: number }[] = [
  {
    slug: "design-critiques-that-help",
    title: "How we run design critiques that actually help",
    excerpt: "A critique should leave the designer with a clearer next step, not a longer list of doubts.",
    body: "A good critique starts with the problem, not the pixels. Before anyone comments on a screen, the designer states what they are trying to solve and what feedback would help most. That one habit keeps the room focused and keeps opinions tied to outcomes. We timebox each piece, we name one thing that works before naming what to change, and the designer leaves with a written next step, not a vague feeling. Critiques are a skill, and like any skill they improve with a repeatable structure.",
    authorId: "seed-ken",
    authorName: "Ken Okafor",
    views: 342,
  },
  {
    slug: "beginners-guide-home-recording",
    title: "A beginner's guide to home recording",
    excerpt: "You do not need a studio to make recordings you are proud of. You need a quiet room and a plan.",
    body: "Start with the room, not the gear. Soft furnishings, a closed door, and a recording spot away from the window will do more for your sound than any new microphone. Record a short test, listen back on headphones, and fix the loudest problem first — usually room echo or background hum. Keep takes short, label everything, and finish one song before starting the next. The gear can grow later; the habit of finishing is what matters.",
    authorId: "seed-sara",
    authorName: "Sara Lindqvist",
    views: 187,
  },
];

const SEED_EVENTS: { title: string; description: string; location: string; startAt: string; endAt: string; hostId: string }[] = [
  { title: "Community photo walk — Saturday morning", description: "A slow walk along the riverside with the Photography Circle. All cameras and all skill levels welcome.", location: "Riverside Park", startAt: "2026-12-05T09:00:00.000Z", endAt: "2026-12-05T12:00:00.000Z", hostId: "seed-maya" },
  { title: "Design systems office hours", description: "Bring your tokens, components, and naming questions. An open hour with the Design Systems community.", location: "Online", startAt: "2026-12-09T17:00:00.000Z", endAt: "2026-12-09T18:00:00.000Z", hostId: "seed-ken" },
];

/* ------------------------------------------------------------------ */
/* Row mapping (storage row -> frontend-shaped row)                    */
/* ------------------------------------------------------------------ */

function mapPost(row: unknown): PostOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    authorId: asString(r.author_id),
    authorName: asString(r.author_name) || displayNameFromId(asString(r.author_id)),
    text: asString(r.text),
    imageUrl: asString(r.image_url) || undefined,
    communityId: asString(r.community_id) || undefined,
    likes: parseJsonArray(r.likes_json),
    reactions: [],
    reposts: parseJsonArray(r.reposts_json),
    savedBy: parseJsonArray(r.saved_by_json),
    comments: parseJsonObjectArray<PostOut["comments"][number]>(r.comments_json),
    reported: false,
    createdAt: asString(r.created_at),
  };
}

function mapMessage(row: unknown): MessageOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    conversationId: asString(r.conversation_id),
    senderId: asString(r.sender_id),
    senderName: asString(r.sender_name) || displayNameFromId(asString(r.sender_id)),
    text: asString(r.text),
    kind: asString(r.kind, "text"),
    createdAt: asString(r.created_at),
  };
}

function mapConversation(row: unknown): ConversationOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    type: asString(r.type, "dm"),
    name: asString(r.name) || undefined,
    memberIds: parseJsonArray(r.member_ids_json),
    createdAt: asString(r.created_at),
  };
}

function mapNotification(row: unknown): NotificationOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    userId: asString(r.user_id),
    kind: asString(r.kind),
    title: asString(r.title),
    body: asString(r.body),
    read: asBool(r.read),
    createdAt: asString(r.created_at),
  };
}

function mapCommunity(row: unknown): CommunityOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    name: asString(r.name),
    slug: asString(r.slug),
    description: asString(r.description),
    category: asString(r.category),
    memberCount: asNumber(r.member_count),
    createdAt: asString(r.created_at),
  };
}

function mapArticle(row: unknown): ArticleOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    slug: asString(r.slug),
    title: asString(r.title),
    excerpt: asString(r.excerpt),
    body: asString(r.body),
    authorId: asString(r.author_id),
    authorName: asString(r.author_name) || displayNameFromId(asString(r.author_id)),
    status: asString(r.status, "draft"),
    views: asNumber(r.views),
    createdAt: asString(r.created_at),
  };
}

function mapEvent(row: unknown): EventOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    title: asString(r.title),
    description: asString(r.description),
    location: asString(r.location),
    startAt: asString(r.start_at),
    endAt: asString(r.end_at),
    hostId: asString(r.host_id),
    rsvpIds: parseJsonArray(r.rsvp_ids_json),
    createdAt: asString(r.created_at),
  };
}

function mapTicket(row: unknown, messages: TicketMessageOut[]): TicketOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    userId: asString(r.user_id),
    subject: asString(r.subject),
    category: asString(r.category, "general"),
    status: asString(r.status, "open"),
    priority: asString(r.priority, "normal"),
    messages,
    createdAt: asString(r.created_at),
  };
}

function mapTicketMessage(row: unknown): TicketMessageOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    authorId: asString(r.author_id),
    text: asString(r.text),
    createdAt: asString(r.created_at),
  };
}

function mapAudit(row: unknown): AuditOut {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    actorId: asString(r.actor_id),
    action: asString(r.action),
    detail: asString(r.detail),
    createdAt: asString(r.created_at),
  };
}

function mapPushSub(row: unknown): PushSubscriptionRow {
  const r = asRecord(row);
  return {
    endpoint: asString(r.endpoint),
    userId: asString(r.user_id),
    p256dh: asString(r.p256dh),
    auth: asString(r.auth),
    createdAt: asString(r.created_at),
  };
}

/* ------------------------------------------------------------------ */
/* D1 backend                                                          */
/* ------------------------------------------------------------------ */

const ensuredDbs = new WeakSet<D1DatabaseLike>();

class D1Store implements MuskStore {
  private readonly db: D1DatabaseLike;

  constructor(db: D1DatabaseLike) {
    this.db = db;
  }

  async ensure(): Promise<void> {
    if (ensuredDbs.has(this.db)) return;
    for (const sql of SCHEMA_STATEMENTS) {
      await this.db.prepare(sql).bind().run();
    }
    const countRow = await this.db.prepare("SELECT COUNT(*) AS n FROM posts").bind().first();
    const count = asNumber(asRecord(countRow).n);
    if (count === 0) {
      await this.seed();
    }
    ensuredDbs.add(this.db);
  }

  private async seed(): Promise<void> {
    const now = Date.now();
    for (let i = 0; i < SEED_POSTS.length; i++) {
      const p = SEED_POSTS[i] as SeedPost;
      const createdAt = new Date(now - (SEED_POSTS.length - i) * 60_000).toISOString();
      await this.db
        .prepare(
          "INSERT INTO posts (id, author_id, author_name, text, image_url, community_id, likes_json, comments_json, reposts_json, saved_by_json, created_at) VALUES (?, ?, ?, ?, NULL, NULL, '[]', '[]', '[]', '[]', ?)",
        )
        .bind(newId(), p.authorId, p.authorName, p.text, createdAt)
        .run();
    }
    for (const c of SEED_COMMUNITIES) {
      await this.db
        .prepare(
          "INSERT INTO communities (id, name, slug, description, category, member_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(newId(), c.name, c.slug, c.description, c.category, c.memberCount, nowIso())
        .run();
    }
    for (const a of SEED_ARTICLES) {
      await this.db
        .prepare(
          "INSERT INTO articles (id, slug, title, excerpt, body, author_id, author_name, status, views, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)",
        )
        .bind(newId(), a.slug, a.title, a.excerpt, a.body, a.authorId, a.authorName, a.views, nowIso())
        .run();
    }
    for (const e of SEED_EVENTS) {
      await this.db
        .prepare(
          "INSERT INTO events (id, title, description, location, start_at, end_at, host_id, rsvp_ids_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .bind(newId(), e.title, e.description, e.location, e.startAt, e.endAt, e.hostId, JSON.stringify([e.hostId]), nowIso())
        .run();
    }
  }

  private async count(table: string, where = "", ...args: unknown[]): Promise<number> {
    const row = await this.db.prepare(`SELECT COUNT(*) AS n FROM ${table} ${where}`).bind(...args).first();
    return asNumber(asRecord(row).n);
  }

  private async page<T>(sql: string, args: unknown[], page: number, limit: number, map: (row: unknown) => T): Promise<{ rows: T[]; total: number }> {
    const offset = (page - 1) * limit;
    const { results } = await this.db.prepare(`${sql} LIMIT ? OFFSET ?`).bind(...args, limit, offset).all();
    return { rows: results.map(map), total: 0 };
  }

  async listPosts(page: number, limit: number): Promise<{ rows: PostOut[]; total: number }> {
    const total = await this.count("posts");
    const res = await this.page("SELECT * FROM posts ORDER BY created_at DESC", [], page, limit, mapPost);
    return { rows: res.rows, total };
  }

  async createPost(input: { authorId: string; authorName: string; text: string; imageUrl?: string; communityId?: string }): Promise<PostOut> {
    const row: PostOut = {
      id: newId(),
      authorId: input.authorId,
      authorName: input.authorName,
      text: input.text,
      imageUrl: input.imageUrl,
      communityId: input.communityId,
      likes: [],
      reactions: [],
      reposts: [],
      savedBy: [],
      comments: [],
      reported: false,
      createdAt: nowIso(),
    };
    await this.db
      .prepare(
        "INSERT INTO posts (id, author_id, author_name, text, image_url, community_id, likes_json, comments_json, reposts_json, saved_by_json, created_at) VALUES (?, ?, ?, ?, ?, ?, '[]', '[]', '[]', '[]', ?)",
      )
      .bind(row.id, row.authorId, row.authorName, row.text, row.imageUrl ?? null, row.communityId ?? null, row.createdAt)
      .run();
    return row;
  }

  async listConversations(userId: string, page: number, limit: number): Promise<{ rows: ConversationOut[]; total: number }> {
    const { results } = await this.db.prepare("SELECT * FROM conversations ORDER BY created_at DESC").bind().all();
    const mine = results.map(mapConversation).filter((c) => c.memberIds.includes(userId));
    const total = mine.length;
    const offset = (page - 1) * limit;
    return { rows: mine.slice(offset, offset + limit), total };
  }

  async createMessage(input: { conversationId: string; senderId: string; senderName: string; text: string; kind?: string }): Promise<MessageOut> {
    const existing = await this.db.prepare("SELECT id FROM conversations WHERE id = ?").bind(input.conversationId).first();
    if (!existing) {
      await this.db
        .prepare("INSERT INTO conversations (id, type, name, member_ids_json, created_at) VALUES (?, 'dm', NULL, ?, ?)")
        .bind(input.conversationId, JSON.stringify([input.senderId]), nowIso())
        .run();
    }
    const row: MessageOut = {
      id: newId(),
      conversationId: input.conversationId,
      senderId: input.senderId,
      senderName: input.senderName,
      text: input.text,
      kind: input.kind ?? "text",
      createdAt: nowIso(),
    };
    await this.db
      .prepare("INSERT INTO messages (id, conversation_id, sender_id, sender_name, text, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(row.id, row.conversationId, row.senderId, row.senderName, row.text, row.kind, row.createdAt)
      .run();
    return row;
  }

  async listNotifications(userId: string, page: number, limit: number): Promise<{ rows: NotificationOut[]; total: number }> {
    const total = await this.count("notifications", "WHERE user_id = ?", userId);
    const res = await this.page("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC", [userId], page, limit, mapNotification);
    return { rows: res.rows, total };
  }

  async createNotification(input: { userId: string; kind: string; title: string; body: string }): Promise<NotificationOut> {
    const row: NotificationOut = { id: newId(), userId: input.userId, kind: input.kind, title: input.title, body: input.body, read: false, createdAt: nowIso() };
    await this.db
      .prepare("INSERT INTO notifications (id, user_id, kind, title, body, read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)")
      .bind(row.id, row.userId, row.kind, row.title, row.body, row.createdAt)
      .run();
    return row;
  }

  async listCommunities(page: number, limit: number): Promise<{ rows: CommunityOut[]; total: number }> {
    const total = await this.count("communities");
    const res = await this.page("SELECT * FROM communities ORDER BY created_at DESC", [], page, limit, mapCommunity);
    return { rows: res.rows, total };
  }

  async createCommunity(input: { name: string; slug: string; description: string; category: string }): Promise<CommunityOut> {
    const row: CommunityOut = { id: newId(), name: input.name, slug: input.slug, description: input.description, category: input.category, memberCount: 1, createdAt: nowIso() };
    await this.db
      .prepare("INSERT INTO communities (id, name, slug, description, category, member_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(row.id, row.name, row.slug, row.description, row.category, row.memberCount, row.createdAt)
      .run();
    return row;
  }

  async listArticles(page: number, limit: number): Promise<{ rows: ArticleOut[]; total: number }> {
    const total = await this.count("articles");
    const res = await this.page("SELECT * FROM articles ORDER BY created_at DESC", [], page, limit, mapArticle);
    return { rows: res.rows, total };
  }

  async createArticle(input: { authorId: string; authorName: string; slug: string; title: string; excerpt: string; body: string; status: string }): Promise<ArticleOut> {
    const row: ArticleOut = { id: newId(), slug: input.slug, title: input.title, excerpt: input.excerpt, body: input.body, authorId: input.authorId, authorName: input.authorName, status: input.status, views: 0, createdAt: nowIso() };
    await this.db
      .prepare("INSERT INTO articles (id, slug, title, excerpt, body, author_id, author_name, status, views, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)")
      .bind(row.id, row.slug, row.title, row.excerpt, row.body, row.authorId, row.authorName, row.status, row.createdAt)
      .run();
    return row;
  }

  async listEvents(page: number, limit: number): Promise<{ rows: EventOut[]; total: number }> {
    const total = await this.count("events");
    const res = await this.page("SELECT * FROM events ORDER BY created_at DESC", [], page, limit, mapEvent);
    return { rows: res.rows, total };
  }

  async createEvent(input: { hostId: string; title: string; description: string; location: string; startAt: string; endAt: string }): Promise<EventOut> {
    const row: EventOut = { id: newId(), title: input.title, description: input.description, location: input.location, startAt: input.startAt, endAt: input.endAt, hostId: input.hostId, rsvpIds: [input.hostId], createdAt: nowIso() };
    await this.db
      .prepare("INSERT INTO events (id, title, description, location, start_at, end_at, host_id, rsvp_ids_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(row.id, row.title, row.description, row.location, row.startAt, row.endAt, row.hostId, JSON.stringify(row.rsvpIds), row.createdAt)
      .run();
    return row;
  }

  private async ticketMessages(ticketId: string): Promise<TicketMessageOut[]> {
    const { results } = await this.db.prepare("SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC").bind(ticketId).all();
    return results.map(mapTicketMessage);
  }

  async listTickets(userId: string | null, page: number, limit: number): Promise<{ rows: TicketOut[]; total: number }> {
    const total = userId === null ? await this.count("tickets") : await this.count("tickets", "WHERE user_id = ?", userId);
    const sql = userId === null ? "SELECT * FROM tickets ORDER BY created_at DESC" : "SELECT * FROM tickets WHERE user_id = ? ORDER BY created_at DESC";
    const args = userId === null ? [] : [userId];
    const res = await this.page(sql, args, page, limit, (r) => r);
    const rows: TicketOut[] = [];
    for (const raw of res.rows) {
      rows.push(mapTicket(raw, await this.ticketMessages(asString(asRecord(raw).id))));
    }
    return { rows, total };
  }

  async createTicket(input: { userId: string; subject: string; category: string; body: string }): Promise<TicketOut> {
    const id = newId();
    const createdAt = nowIso();
    await this.db
      .prepare("INSERT INTO tickets (id, user_id, subject, category, status, priority, created_at) VALUES (?, ?, ?, ?, 'open', 'normal', ?)")
      .bind(id, input.userId, input.subject, input.category, createdAt)
      .run();
    const firstMessage: TicketMessageOut = { id: newId(), authorId: input.userId, text: input.body, createdAt };
    await this.db
      .prepare("INSERT INTO ticket_messages (id, ticket_id, author_id, text, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(firstMessage.id, id, firstMessage.authorId, firstMessage.text, firstMessage.createdAt)
      .run();
    return { id, userId: input.userId, subject: input.subject, category: input.category, status: "open", priority: "normal", messages: [firstMessage], createdAt };
  }

  async getTicket(id: string): Promise<TicketOut | null> {
    const row = await this.db.prepare("SELECT * FROM tickets WHERE id = ?").bind(id).first();
    if (!row) return null;
    return mapTicket(row, await this.ticketMessages(id));
  }

  async addTicketReply(ticketId: string, authorId: string, text: string): Promise<TicketMessageOut | null> {
    const ticket = await this.getTicket(ticketId);
    if (!ticket) return null;
    const reply: TicketMessageOut = { id: newId(), authorId, text, createdAt: nowIso() };
    await this.db
      .prepare("INSERT INTO ticket_messages (id, ticket_id, author_id, text, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(reply.id, ticketId, reply.authorId, reply.text, reply.createdAt)
      .run();
    if (ticket.status === "open") {
      await this.db.prepare("UPDATE tickets SET status = 'in_progress' WHERE id = ?").bind(ticketId).run();
    }
    return reply;
  }

  async overview(): Promise<OverviewCounts> {
    const posts = await this.count("posts");
    const communities = await this.count("communities");
    const openTickets = await this.count("tickets", "WHERE status = 'open'");
    const { results: postAuthors } = await this.db.prepare("SELECT DISTINCT author_id AS id FROM posts").bind().all();
    const { results: msgSenders } = await this.db.prepare("SELECT DISTINCT sender_id AS id FROM messages").bind().all();
    const { results: ticketUsers } = await this.db.prepare("SELECT DISTINCT user_id AS id FROM tickets").bind().all();
    const ids = new Set<string>();
    for (const r of [...postAuthors, ...msgSenders, ...ticketUsers]) ids.add(asString(asRecord(r).id));
    return { users: ids.size, posts, openTickets, communities, openReports: 0, pendingVerifications: 0 };
  }

  async listAdminUsers(page: number, limit: number): Promise<{ rows: AdminUserOut[]; total: number }> {
    const { results: postAuthors } = await this.db.prepare("SELECT DISTINCT author_id AS id, author_name AS name FROM posts").bind().all();
    const { results: msgSenders } = await this.db.prepare("SELECT DISTINCT sender_id AS id, sender_name AS name FROM messages").bind().all();
    const { results: ticketUsers } = await this.db.prepare("SELECT DISTINCT user_id AS id FROM tickets").bind().all();
    const byId = new Map<string, AdminUserOut>();
    const add = (id: string, name: string): void => {
      if (!id || byId.has(id)) return;
      const displayName = name || displayNameFromId(id);
      byId.set(id, {
        id,
        username: slugify(displayName),
        displayName,
        email: "",
        role: "user",
        status: "active",
        verified: false,
        createdAt: nowIso(),
      });
    };
    for (const r of postAuthors) add(asString(asRecord(r).id), asString(asRecord(r).name));
    for (const r of msgSenders) add(asString(asRecord(r).id), asString(asRecord(r).name));
    for (const r of ticketUsers) add(asString(asRecord(r).id), "");
    const rows = [...byId.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
    const total = rows.length;
    const offset = (page - 1) * limit;
    return { rows: rows.slice(offset, offset + limit), total };
  }

  async addAudit(actorId: string, action: string, detail: string): Promise<AuditOut> {
    const row: AuditOut = { id: newId(), actorId, action, detail, createdAt: nowIso() };
    await this.db
      .prepare("INSERT INTO audit_log (id, actor_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(row.id, row.actorId, row.action, row.detail, row.createdAt)
      .run();
    return row;
  }

  async listAuditLog(page: number, limit: number): Promise<{ rows: AuditOut[]; total: number }> {
    const total = await this.count("audit_log");
    const res = await this.page("SELECT * FROM audit_log ORDER BY created_at DESC", [], page, limit, mapAudit);
    return { rows: res.rows, total };
  }

  async upsertPushSubscription(sub: PushSubscriptionRow): Promise<void> {
    await this.db
      .prepare("INSERT OR REPLACE INTO push_subscriptions (endpoint, user_id, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)")
      .bind(sub.endpoint, sub.userId, sub.p256dh, sub.auth, sub.createdAt)
      .run();
  }

  async listPushSubscriptions(userId?: string): Promise<PushSubscriptionRow[]> {
    const { results } =
      userId === undefined
        ? await this.db.prepare("SELECT * FROM push_subscriptions ORDER BY created_at DESC").bind().all()
        : await this.db.prepare("SELECT * FROM push_subscriptions WHERE user_id = ? ORDER BY created_at DESC").bind(userId).all();
    return results.map(mapPushSub);
  }
}

/* ------------------------------------------------------------------ */
/* In-memory backend (same interface, no persistence)                  */
/* ------------------------------------------------------------------ */

interface MemoryTables {
  posts: Record<string, unknown>[];
  messages: Record<string, unknown>[];
  conversations: Record<string, unknown>[];
  notifications: Record<string, unknown>[];
  communities: Record<string, unknown>[];
  articles: Record<string, unknown>[];
  events: Record<string, unknown>[];
  tickets: Record<string, unknown>[];
  ticketMessages: Record<string, unknown>[];
  pushSubscriptions: Record<string, unknown>[];
  auditLog: Record<string, unknown>[];
}

const memoryTables: MemoryTables = {
  posts: [],
  messages: [],
  conversations: [],
  notifications: [],
  communities: [],
  articles: [],
  events: [],
  tickets: [],
  ticketMessages: [],
  pushSubscriptions: [],
  auditLog: [],
};

let memorySeeded = false;

function paginate<T>(rows: T[], page: number, limit: number): { rows: T[]; total: number } {
  const total = rows.length;
  const offset = (page - 1) * limit;
  return { rows: rows.slice(offset, offset + limit), total };
}

function newestFirst(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return [...rows].sort((a, b) => asString(b.created_at).localeCompare(asString(a.created_at)));
}

class MemoryStore implements MuskStore {
  async ensure(): Promise<void> {
    if (memorySeeded) return;
    memorySeeded = true;
    const now = Date.now();
    SEED_POSTS.forEach((p, i) => {
      memoryTables.posts.push({
        id: newId(),
        author_id: p.authorId,
        author_name: p.authorName,
        text: p.text,
        image_url: null,
        community_id: null,
        likes_json: "[]",
        comments_json: "[]",
        reposts_json: "[]",
        saved_by_json: "[]",
        created_at: new Date(now - (SEED_POSTS.length - i) * 60_000).toISOString(),
      });
    });
    for (const c of SEED_COMMUNITIES) {
      memoryTables.communities.push({ id: newId(), name: c.name, slug: c.slug, description: c.description, category: c.category, member_count: c.memberCount, created_at: nowIso() });
    }
    for (const a of SEED_ARTICLES) {
      memoryTables.articles.push({ id: newId(), slug: a.slug, title: a.title, excerpt: a.excerpt, body: a.body, author_id: a.authorId, author_name: a.authorName, status: "published", views: a.views, created_at: nowIso() });
    }
    for (const e of SEED_EVENTS) {
      memoryTables.events.push({ id: newId(), title: e.title, description: e.description, location: e.location, start_at: e.startAt, end_at: e.endAt, host_id: e.hostId, rsvp_ids_json: JSON.stringify([e.hostId]), created_at: nowIso() });
    }
  }

  async listPosts(page: number, limit: number): Promise<{ rows: PostOut[]; total: number }> {
    const { rows, total } = paginate(newestFirst(memoryTables.posts), page, limit);
    return { rows: rows.map(mapPost), total };
  }

  async createPost(input: { authorId: string; authorName: string; text: string; imageUrl?: string; communityId?: string }): Promise<PostOut> {
    const raw: Record<string, unknown> = {
      id: newId(), author_id: input.authorId, author_name: input.authorName, text: input.text,
      image_url: input.imageUrl ?? null, community_id: input.communityId ?? null,
      likes_json: "[]", comments_json: "[]", reposts_json: "[]", saved_by_json: "[]", created_at: nowIso(),
    };
    memoryTables.posts.push(raw);
    return mapPost(raw);
  }

  async listConversations(userId: string, page: number, limit: number): Promise<{ rows: ConversationOut[]; total: number }> {
    const mine = newestFirst(memoryTables.conversations).map(mapConversation).filter((c) => c.memberIds.includes(userId));
    return paginate(mine, page, limit);
  }

  async createMessage(input: { conversationId: string; senderId: string; senderName: string; text: string; kind?: string }): Promise<MessageOut> {
    if (!memoryTables.conversations.some((c) => c.id === input.conversationId)) {
      memoryTables.conversations.push({ id: input.conversationId, type: "dm", name: null, member_ids_json: JSON.stringify([input.senderId]), created_at: nowIso() });
    }
    const raw: Record<string, unknown> = {
      id: newId(), conversation_id: input.conversationId, sender_id: input.senderId, sender_name: input.senderName,
      text: input.text, kind: input.kind ?? "text", created_at: nowIso(),
    };
    memoryTables.messages.push(raw);
    return mapMessage(raw);
  }

  async listNotifications(userId: string, page: number, limit: number): Promise<{ rows: NotificationOut[]; total: number }> {
    const mine = newestFirst(memoryTables.notifications.filter((n) => n.user_id === userId));
    const { rows, total } = paginate(mine, page, limit);
    return { rows: rows.map(mapNotification), total };
  }

  async createNotification(input: { userId: string; kind: string; title: string; body: string }): Promise<NotificationOut> {
    const raw: Record<string, unknown> = { id: newId(), user_id: input.userId, kind: input.kind, title: input.title, body: input.body, read: 0, created_at: nowIso() };
    memoryTables.notifications.push(raw);
    return mapNotification(raw);
  }

  async listCommunities(page: number, limit: number): Promise<{ rows: CommunityOut[]; total: number }> {
    const { rows, total } = paginate(newestFirst(memoryTables.communities), page, limit);
    return { rows: rows.map(mapCommunity), total };
  }

  async createCommunity(input: { name: string; slug: string; description: string; category: string }): Promise<CommunityOut> {
    const raw: Record<string, unknown> = { id: newId(), name: input.name, slug: input.slug, description: input.description, category: input.category, member_count: 1, created_at: nowIso() };
    memoryTables.communities.push(raw);
    return mapCommunity(raw);
  }

  async listArticles(page: number, limit: number): Promise<{ rows: ArticleOut[]; total: number }> {
    const { rows, total } = paginate(newestFirst(memoryTables.articles), page, limit);
    return { rows: rows.map(mapArticle), total };
  }

  async createArticle(input: { authorId: string; authorName: string; slug: string; title: string; excerpt: string; body: string; status: string }): Promise<ArticleOut> {
    const raw: Record<string, unknown> = { id: newId(), slug: input.slug, title: input.title, excerpt: input.excerpt, body: input.body, author_id: input.authorId, author_name: input.authorName, status: input.status, views: 0, created_at: nowIso() };
    memoryTables.articles.push(raw);
    return mapArticle(raw);
  }

  async listEvents(page: number, limit: number): Promise<{ rows: EventOut[]; total: number }> {
    const { rows, total } = paginate(newestFirst(memoryTables.events), page, limit);
    return { rows: rows.map(mapEvent), total };
  }

  async createEvent(input: { hostId: string; title: string; description: string; location: string; startAt: string; endAt: string }): Promise<EventOut> {
    const raw: Record<string, unknown> = { id: newId(), title: input.title, description: input.description, location: input.location, start_at: input.startAt, end_at: input.endAt, host_id: input.hostId, rsvp_ids_json: JSON.stringify([input.hostId]), created_at: nowIso() };
    memoryTables.events.push(raw);
    return mapEvent(raw);
  }

  private ticketMessageRows(ticketId: string): TicketMessageOut[] {
    return memoryTables.ticketMessages
      .filter((m) => m.ticket_id === ticketId)
      .sort((a, b) => asString(a.created_at).localeCompare(asString(b.created_at)))
      .map(mapTicketMessage);
  }

  async listTickets(userId: string | null, page: number, limit: number): Promise<{ rows: TicketOut[]; total: number }> {
    const mine = newestFirst(memoryTables.tickets.filter((t) => userId === null || t.user_id === userId));
    const { rows, total } = paginate(mine, page, limit);
    return { rows: rows.map((r) => mapTicket(r, this.ticketMessageRows(asString(r.id)))), total };
  }

  async createTicket(input: { userId: string; subject: string; category: string; body: string }): Promise<TicketOut> {
    const id = newId();
    const createdAt = nowIso();
    memoryTables.tickets.push({ id, user_id: input.userId, subject: input.subject, category: input.category, status: "open", priority: "normal", created_at: createdAt });
    const first: Record<string, unknown> = { id: newId(), ticket_id: id, author_id: input.userId, text: input.body, created_at: createdAt };
    memoryTables.ticketMessages.push(first);
    return { id, userId: input.userId, subject: input.subject, category: input.category, status: "open", priority: "normal", messages: [mapTicketMessage(first)], createdAt };
  }

  async getTicket(id: string): Promise<TicketOut | null> {
    const raw = memoryTables.tickets.find((t) => t.id === id);
    return raw ? mapTicket(raw, this.ticketMessageRows(id)) : null;
  }

  async addTicketReply(ticketId: string, authorId: string, text: string): Promise<TicketMessageOut | null> {
    const ticket = memoryTables.tickets.find((t) => t.id === ticketId);
    if (!ticket) return null;
    const raw: Record<string, unknown> = { id: newId(), ticket_id: ticketId, author_id: authorId, text, created_at: nowIso() };
    memoryTables.ticketMessages.push(raw);
    if (ticket.status === "open") ticket.status = "in_progress";
    return mapTicketMessage(raw);
  }

  async overview(): Promise<OverviewCounts> {
    const ids = new Set<string>();
    for (const p of memoryTables.posts) ids.add(asString(p.author_id));
    for (const m of memoryTables.messages) ids.add(asString(m.sender_id));
    for (const t of memoryTables.tickets) ids.add(asString(t.user_id));
    return {
      users: ids.size,
      posts: memoryTables.posts.length,
      openTickets: memoryTables.tickets.filter((t) => t.status === "open").length,
      communities: memoryTables.communities.length,
      openReports: 0,
      pendingVerifications: 0,
    };
  }

  async listAdminUsers(page: number, limit: number): Promise<{ rows: AdminUserOut[]; total: number }> {
    const byId = new Map<string, AdminUserOut>();
    const add = (id: string, name: string): void => {
      if (!id || byId.has(id)) return;
      const displayName = name || displayNameFromId(id);
      byId.set(id, { id, username: slugify(displayName), displayName, email: "", role: "user", status: "active", verified: false, createdAt: nowIso() });
    };
    for (const p of memoryTables.posts) add(asString(p.author_id), asString(p.author_name));
    for (const m of memoryTables.messages) add(asString(m.sender_id), asString(m.sender_name));
    for (const t of memoryTables.tickets) add(asString(t.user_id), "");
    const rows = [...byId.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
    return paginate(rows, page, limit);
  }

  async addAudit(actorId: string, action: string, detail: string): Promise<AuditOut> {
    const raw: Record<string, unknown> = { id: newId(), actor_id: actorId, action, detail, created_at: nowIso() };
    memoryTables.auditLog.push(raw);
    return mapAudit(raw);
  }

  async listAuditLog(page: number, limit: number): Promise<{ rows: AuditOut[]; total: number }> {
    const { rows, total } = paginate(newestFirst(memoryTables.auditLog), page, limit);
    return { rows: rows.map(mapAudit), total };
  }

  async upsertPushSubscription(sub: PushSubscriptionRow): Promise<void> {
    const idx = memoryTables.pushSubscriptions.findIndex((s) => s.endpoint === sub.endpoint);
    const raw: Record<string, unknown> = { endpoint: sub.endpoint, user_id: sub.userId, p256dh: sub.p256dh, auth: sub.auth, created_at: sub.createdAt };
    if (idx >= 0) memoryTables.pushSubscriptions[idx] = raw;
    else memoryTables.pushSubscriptions.push(raw);
  }

  async listPushSubscriptions(userId?: string): Promise<PushSubscriptionRow[]> {
    const rows = userId === undefined ? memoryTables.pushSubscriptions : memoryTables.pushSubscriptions.filter((s) => s.user_id === userId);
    return newestFirst(rows).map(mapPushSub);
  }
}

/* ------------------------------------------------------------------ */
/* Factory                                                             */
/* ------------------------------------------------------------------ */

const memoryStore = new MemoryStore();
let fallbackLogged = false;

export interface StoreEnv {
  MUSK_DB?: D1DatabaseLike;
}

/** Return the D1 store when bound, otherwise the in-memory fallback. */
export function getStore(env: StoreEnv): MuskStore {
  if (env.MUSK_DB) return new D1Store(env.MUSK_DB);
  if (!fallbackLogged) {
    fallbackLogged = true;
    console.log("MUSK_DB binding absent — using in-memory fallback (data will not persist)");
  }
  return memoryStore;
}

/** Test helper: a fresh in-memory store (seeded on first ensure()). */
export function createMemoryStore(): MuskStore {
  return new MemoryStore();
}
