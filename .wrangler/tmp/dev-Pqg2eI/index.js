var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker/src/signalling.ts
var PEER_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;
function isPeerId(value) {
  return typeof value === "string" && PEER_ID_RE.test(value);
}
__name(isPeerId, "isPeerId");
function isNonEmptyString(value, max) {
  return typeof value === "string" && value.length >= 1 && value.length <= max;
}
__name(isNonEmptyString, "isNonEmptyString");
function validateSignallingMessage(msg) {
  if (typeof msg !== "object" || msg === null || Array.isArray(msg)) {
    return { ok: false, error: "Message must be a JSON object." };
  }
  const m = msg;
  if (typeof m.type !== "string" || m.type.length === 0) {
    return { ok: false, error: "Message type must be a non-empty string." };
  }
  switch (m.type) {
    case "join": {
      if (!isPeerId(m.peerId)) {
        return { ok: false, error: "peerId must be 1-128 characters [A-Za-z0-9_-]." };
      }
      if (!isNonEmptyString(m.name, 100)) {
        return { ok: false, error: "name must be 1-100 characters." };
      }
      return { ok: true, type: "join" };
    }
    case "offer":
    case "answer": {
      if (!isPeerId(m.to)) {
        return { ok: false, error: "to must be 1-128 characters [A-Za-z0-9_-]." };
      }
      if (!isPeerId(m.from)) {
        return { ok: false, error: "from must be 1-128 characters [A-Za-z0-9_-]." };
      }
      if (!isNonEmptyString(m.sdp, 2e4)) {
        return { ok: false, error: "sdp must be 1-20000 characters." };
      }
      return { ok: true, type: m.type };
    }
    case "ice-candidate": {
      if (!isPeerId(m.to)) {
        return { ok: false, error: "to must be 1-128 characters [A-Za-z0-9_-]." };
      }
      if (!isPeerId(m.from)) {
        return { ok: false, error: "from must be 1-128 characters [A-Za-z0-9_-]." };
      }
      if (typeof m.candidate !== "object" || m.candidate === null || Array.isArray(m.candidate)) {
        return { ok: false, error: "candidate must be an object." };
      }
      return { ok: true, type: "ice-candidate" };
    }
    case "leave": {
      if (!isPeerId(m.peerId)) {
        return { ok: false, error: "peerId must be 1-128 characters [A-Za-z0-9_-]." };
      }
      return { ok: true, type: "leave" };
    }
    case "message": {
      if (typeof m.text !== "string" || m.text.trim().length < 1 || m.text.length > 5e3) {
        return { ok: false, error: "text must be 1-5000 characters." };
      }
      return { ok: true, type: "message" };
    }
    case "ping": {
      return { ok: true, type: "ping" };
    }
    default: {
      return { ok: false, error: `Unknown signalling message type: ${m.type}.` };
    }
  }
}
__name(validateSignallingMessage, "validateSignallingMessage");

// worker/src/rooms.ts
var RoomDurableObject = class {
  static {
    __name(this, "RoomDurableObject");
  }
  state;
  sockets = /* @__PURE__ */ new Set();
  peers = /* @__PURE__ */ new Map();
  roomId;
  constructor(state, env) {
    void env;
    this.state = state;
    this.roomId = state.id.name ?? state.id.toString();
  }
  async fetch(request) {
    const upgrade = request.headers.get("Upgrade");
    if (!upgrade || upgrade.toLowerCase() !== "websocket") {
      return this.json(
        { ok: true, room: this.roomId, connections: this.sockets.size, peers: this.peerList() },
        200
      );
    }
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();
    this.sockets.add(server);
    this.send(server, {
      type: "joined",
      room: this.roomId,
      connections: this.sockets.size,
      peers: this.peerList(),
      at: (/* @__PURE__ */ new Date()).toISOString()
    });
    this.broadcast(this.presencePayload(), server);
    server.addEventListener("message", (event) => {
      this.onMessage(server, event.data);
    });
    const remove = /* @__PURE__ */ __name(() => {
      this.removeSocket(server);
    }, "remove");
    server.addEventListener("close", remove);
    server.addEventListener("error", remove);
    return new Response(null, { status: 101, webSocket: client });
  }
  onMessage(socket, data) {
    if (typeof data !== "string") {
      this.send(socket, { type: "error", error: "Text messages only." });
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(data);
    } catch {
      this.send(socket, { type: "error", error: "Message must be valid JSON." });
      return;
    }
    const checked = validateSignallingMessage(parsed);
    if (!checked.ok) {
      this.send(socket, { type: "error", error: checked.error });
      return;
    }
    const msg = parsed;
    switch (checked.type) {
      case "ping": {
        this.send(socket, { type: "pong", room: this.roomId, at: (/* @__PURE__ */ new Date()).toISOString() });
        return;
      }
      case "message": {
        this.broadcast({
          type: "message",
          room: this.roomId,
          text: msg.text.trim(),
          at: (/* @__PURE__ */ new Date()).toISOString()
        });
        return;
      }
      case "join": {
        this.peers.set(socket, { peerId: msg.peerId, name: msg.name });
        this.send(socket, {
          type: "joined",
          room: this.roomId,
          connections: this.sockets.size,
          peers: this.peerList(),
          at: (/* @__PURE__ */ new Date()).toISOString()
        });
        this.broadcast(this.presencePayload(), socket);
        return;
      }
      case "leave": {
        this.peers.delete(socket);
        this.broadcast(this.presencePayload());
        return;
      }
      case "offer":
      case "answer":
      case "ice-candidate": {
        const target = this.socketForPeer(msg.to);
        if (!target) {
          this.send(socket, { type: "error", error: "Peer not in room." });
          return;
        }
        this.send(target, { ...msg, room: this.roomId });
        return;
      }
      default: {
        this.send(socket, { type: "error", error: "Unknown message type." });
        return;
      }
    }
  }
  socketForPeer(peerId) {
    for (const [socket, peer] of this.peers) {
      if (peer.peerId === peerId) return socket;
    }
    return null;
  }
  peerList() {
    return [...this.peers.values()].map((p) => ({ peerId: p.peerId, name: p.name }));
  }
  presencePayload() {
    return {
      type: "presence",
      room: this.roomId,
      connections: this.sockets.size,
      peers: this.peerList(),
      at: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  send(socket, payload) {
    try {
      socket.send(JSON.stringify(payload));
    } catch {
      this.removeSocket(socket);
    }
  }
  broadcast(payload, exclude) {
    const text = JSON.stringify(payload);
    for (const socket of [...this.sockets]) {
      if (exclude !== void 0 && socket === exclude) continue;
      try {
        socket.send(text);
      } catch {
        this.sockets.delete(socket);
        this.peers.delete(socket);
      }
    }
  }
  removeSocket(socket) {
    if (!this.sockets.delete(socket)) return;
    this.peers.delete(socket);
    try {
      socket.close();
    } catch {
    }
    this.broadcast(this.presencePayload());
  }
  json(body, status) {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" }
    });
  }
};

// worker/src/db.ts
function newId() {
  try {
    return crypto.randomUUID();
  } catch {
    return `id-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  }
}
__name(newId, "newId");
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
__name(nowIso, "nowIso");
function slugify(text) {
  const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  return slug.length > 0 ? slug : "item";
}
__name(slugify, "slugify");
function parseJsonArray(raw) {
  if (Array.isArray(raw)) return raw.filter((v) => typeof v === "string");
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((v) => typeof v === "string");
    } catch {
      return [];
    }
  }
  return [];
}
__name(parseJsonArray, "parseJsonArray");
function parseJsonObjectArray(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return [];
    }
  }
  return [];
}
__name(parseJsonObjectArray, "parseJsonObjectArray");
function asRecord(row) {
  return row ?? {};
}
__name(asRecord, "asRecord");
function asString(v, fallback = "") {
  return typeof v === "string" ? v : fallback;
}
__name(asString, "asString");
function asNumber(v, fallback = 0) {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback;
}
__name(asNumber, "asNumber");
function asBool(v) {
  return v === 1 || v === true;
}
__name(asBool, "asBool");
function displayNameFromId(id) {
  return id.replace(/^(seed-|u-)/, "").replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) || "Musk user";
}
__name(displayNameFromId, "displayNameFromId");
var SCHEMA_STATEMENTS = [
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
  `CREATE TABLE IF NOT EXISTS audit_log (id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)`
];
var SEED_POSTS = [
  { authorId: "seed-maya", authorName: "Maya Chen", text: "Golden hour over the harbour never gets old. Took this on my walk home tonight and it still stopped me in my tracks. #Photography" },
  { authorId: "seed-ken", authorName: "Ken Okafor", text: "Shipping a small update to our design system today: clearer tokens, fewer one-off colours, and docs that match the code. #DesignSystems" },
  { authorId: "seed-sara", authorName: "Sara Lindqvist", text: "Sunday playlist is ready: three hours of calm piano and strings for deep work sessions. What are you listening to this week? #Music" },
  { authorId: "seed-ana", authorName: "Ana Ruiz", text: "We tried an AI-assisted draft for the community newsletter and it cut editing time in half. Still needs a human eye, but the first pass is real. #AI" },
  { authorId: "seed-demo", authorName: "Demo User", text: "Welcome to MUSK. Say hello, share something you made, and find your people. This is the start of something good. #Product" },
  { authorId: "seed-priya", authorName: "Priya Nair", text: "Prototype v2 is live for testers. The onboarding flow is half the length it was, and early feedback is encouraging. #Product" }
];
var SEED_COMMUNITIES = [
  { name: "Photography Circle", slug: "photography-circle", description: "Share your shots, get honest feedback, and learn from photographers at every level.", category: "Photography", memberCount: 128 },
  { name: "Design Systems", slug: "design-systems", description: "Tokens, components, and the craft of building interfaces that scale.", category: "Design", memberCount: 86 },
  { name: "Music Makers", slug: "music-makers", description: "Producers, players, and listeners sharing what they are working on.", category: "Music", memberCount: 214 }
];
var SEED_ARTICLES = [
  {
    slug: "design-critiques-that-help",
    title: "How we run design critiques that actually help",
    excerpt: "A critique should leave the designer with a clearer next step, not a longer list of doubts.",
    body: "A good critique starts with the problem, not the pixels. Before anyone comments on a screen, the designer states what they are trying to solve and what feedback would help most. That one habit keeps the room focused and keeps opinions tied to outcomes. We timebox each piece, we name one thing that works before naming what to change, and the designer leaves with a written next step, not a vague feeling. Critiques are a skill, and like any skill they improve with a repeatable structure.",
    authorId: "seed-ken",
    authorName: "Ken Okafor",
    views: 342
  },
  {
    slug: "beginners-guide-home-recording",
    title: "A beginner's guide to home recording",
    excerpt: "You do not need a studio to make recordings you are proud of. You need a quiet room and a plan.",
    body: "Start with the room, not the gear. Soft furnishings, a closed door, and a recording spot away from the window will do more for your sound than any new microphone. Record a short test, listen back on headphones, and fix the loudest problem first \u2014 usually room echo or background hum. Keep takes short, label everything, and finish one song before starting the next. The gear can grow later; the habit of finishing is what matters.",
    authorId: "seed-sara",
    authorName: "Sara Lindqvist",
    views: 187
  }
];
var SEED_EVENTS = [
  { title: "Community photo walk \u2014 Saturday morning", description: "A slow walk along the riverside with the Photography Circle. All cameras and all skill levels welcome.", location: "Riverside Park", startAt: "2026-12-05T09:00:00.000Z", endAt: "2026-12-05T12:00:00.000Z", hostId: "seed-maya" },
  { title: "Design systems office hours", description: "Bring your tokens, components, and naming questions. An open hour with the Design Systems community.", location: "Online", startAt: "2026-12-09T17:00:00.000Z", endAt: "2026-12-09T18:00:00.000Z", hostId: "seed-ken" }
];
function mapPost(row) {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    authorId: asString(r.author_id),
    authorName: asString(r.author_name) || displayNameFromId(asString(r.author_id)),
    text: asString(r.text),
    imageUrl: asString(r.image_url) || void 0,
    communityId: asString(r.community_id) || void 0,
    likes: parseJsonArray(r.likes_json),
    reactions: [],
    reposts: parseJsonArray(r.reposts_json),
    savedBy: parseJsonArray(r.saved_by_json),
    comments: parseJsonObjectArray(r.comments_json),
    reported: false,
    createdAt: asString(r.created_at)
  };
}
__name(mapPost, "mapPost");
function mapMessage(row) {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    conversationId: asString(r.conversation_id),
    senderId: asString(r.sender_id),
    senderName: asString(r.sender_name) || displayNameFromId(asString(r.sender_id)),
    text: asString(r.text),
    kind: asString(r.kind, "text"),
    createdAt: asString(r.created_at)
  };
}
__name(mapMessage, "mapMessage");
function mapConversation(row) {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    type: asString(r.type, "dm"),
    name: asString(r.name) || void 0,
    memberIds: parseJsonArray(r.member_ids_json),
    createdAt: asString(r.created_at)
  };
}
__name(mapConversation, "mapConversation");
function mapNotification(row) {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    userId: asString(r.user_id),
    kind: asString(r.kind),
    title: asString(r.title),
    body: asString(r.body),
    read: asBool(r.read),
    createdAt: asString(r.created_at)
  };
}
__name(mapNotification, "mapNotification");
function mapCommunity(row) {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    name: asString(r.name),
    slug: asString(r.slug),
    description: asString(r.description),
    category: asString(r.category),
    memberCount: asNumber(r.member_count),
    createdAt: asString(r.created_at)
  };
}
__name(mapCommunity, "mapCommunity");
function mapArticle(row) {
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
    createdAt: asString(r.created_at)
  };
}
__name(mapArticle, "mapArticle");
function mapEvent(row) {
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
    createdAt: asString(r.created_at)
  };
}
__name(mapEvent, "mapEvent");
function mapTicket(row, messages) {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    userId: asString(r.user_id),
    subject: asString(r.subject),
    category: asString(r.category, "general"),
    status: asString(r.status, "open"),
    priority: asString(r.priority, "normal"),
    messages,
    createdAt: asString(r.created_at)
  };
}
__name(mapTicket, "mapTicket");
function mapTicketMessage(row) {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    authorId: asString(r.author_id),
    text: asString(r.text),
    createdAt: asString(r.created_at)
  };
}
__name(mapTicketMessage, "mapTicketMessage");
function mapAudit(row) {
  const r = asRecord(row);
  return {
    id: asString(r.id),
    actorId: asString(r.actor_id),
    action: asString(r.action),
    detail: asString(r.detail),
    createdAt: asString(r.created_at)
  };
}
__name(mapAudit, "mapAudit");
function mapPushSub(row) {
  const r = asRecord(row);
  return {
    endpoint: asString(r.endpoint),
    userId: asString(r.user_id),
    p256dh: asString(r.p256dh),
    auth: asString(r.auth),
    createdAt: asString(r.created_at)
  };
}
__name(mapPushSub, "mapPushSub");
var ensuredDbs = /* @__PURE__ */ new WeakSet();
var D1Store = class {
  static {
    __name(this, "D1Store");
  }
  db;
  constructor(db) {
    this.db = db;
  }
  async ensure() {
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
  async seed() {
    const now = Date.now();
    for (let i = 0; i < SEED_POSTS.length; i++) {
      const p = SEED_POSTS[i];
      const createdAt = new Date(now - (SEED_POSTS.length - i) * 6e4).toISOString();
      await this.db.prepare(
        "INSERT INTO posts (id, author_id, author_name, text, image_url, community_id, likes_json, comments_json, reposts_json, saved_by_json, created_at) VALUES (?, ?, ?, ?, NULL, NULL, '[]', '[]', '[]', '[]', ?)"
      ).bind(newId(), p.authorId, p.authorName, p.text, createdAt).run();
    }
    for (const c of SEED_COMMUNITIES) {
      await this.db.prepare(
        "INSERT INTO communities (id, name, slug, description, category, member_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).bind(newId(), c.name, c.slug, c.description, c.category, c.memberCount, nowIso()).run();
    }
    for (const a of SEED_ARTICLES) {
      await this.db.prepare(
        "INSERT INTO articles (id, slug, title, excerpt, body, author_id, author_name, status, views, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)"
      ).bind(newId(), a.slug, a.title, a.excerpt, a.body, a.authorId, a.authorName, a.views, nowIso()).run();
    }
    for (const e of SEED_EVENTS) {
      await this.db.prepare(
        "INSERT INTO events (id, title, description, location, start_at, end_at, host_id, rsvp_ids_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).bind(newId(), e.title, e.description, e.location, e.startAt, e.endAt, e.hostId, JSON.stringify([e.hostId]), nowIso()).run();
    }
  }
  async count(table, where = "", ...args) {
    const row = await this.db.prepare(`SELECT COUNT(*) AS n FROM ${table} ${where}`).bind(...args).first();
    return asNumber(asRecord(row).n);
  }
  async page(sql, args, page, limit, map) {
    const offset = (page - 1) * limit;
    const { results } = await this.db.prepare(`${sql} LIMIT ? OFFSET ?`).bind(...args, limit, offset).all();
    return { rows: results.map(map), total: 0 };
  }
  async listPosts(page, limit) {
    const total = await this.count("posts");
    const res = await this.page("SELECT * FROM posts ORDER BY created_at DESC", [], page, limit, mapPost);
    return { rows: res.rows, total };
  }
  async createPost(input) {
    const row = {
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
      createdAt: nowIso()
    };
    await this.db.prepare(
      "INSERT INTO posts (id, author_id, author_name, text, image_url, community_id, likes_json, comments_json, reposts_json, saved_by_json, created_at) VALUES (?, ?, ?, ?, ?, ?, '[]', '[]', '[]', '[]', ?)"
    ).bind(row.id, row.authorId, row.authorName, row.text, row.imageUrl ?? null, row.communityId ?? null, row.createdAt).run();
    return row;
  }
  async listConversations(userId, page, limit) {
    const { results } = await this.db.prepare("SELECT * FROM conversations ORDER BY created_at DESC").bind().all();
    const mine = results.map(mapConversation).filter((c) => c.memberIds.includes(userId));
    const total = mine.length;
    const offset = (page - 1) * limit;
    return { rows: mine.slice(offset, offset + limit), total };
  }
  async createMessage(input) {
    const existing = await this.db.prepare("SELECT id FROM conversations WHERE id = ?").bind(input.conversationId).first();
    if (!existing) {
      await this.db.prepare("INSERT INTO conversations (id, type, name, member_ids_json, created_at) VALUES (?, 'dm', NULL, ?, ?)").bind(input.conversationId, JSON.stringify([input.senderId]), nowIso()).run();
    }
    const row = {
      id: newId(),
      conversationId: input.conversationId,
      senderId: input.senderId,
      senderName: input.senderName,
      text: input.text,
      kind: input.kind ?? "text",
      createdAt: nowIso()
    };
    await this.db.prepare("INSERT INTO messages (id, conversation_id, sender_id, sender_name, text, kind, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(row.id, row.conversationId, row.senderId, row.senderName, row.text, row.kind, row.createdAt).run();
    return row;
  }
  async listNotifications(userId, page, limit) {
    const total = await this.count("notifications", "WHERE user_id = ?", userId);
    const res = await this.page("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC", [userId], page, limit, mapNotification);
    return { rows: res.rows, total };
  }
  async createNotification(input) {
    const row = { id: newId(), userId: input.userId, kind: input.kind, title: input.title, body: input.body, read: false, createdAt: nowIso() };
    await this.db.prepare("INSERT INTO notifications (id, user_id, kind, title, body, read, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)").bind(row.id, row.userId, row.kind, row.title, row.body, row.createdAt).run();
    return row;
  }
  async listCommunities(page, limit) {
    const total = await this.count("communities");
    const res = await this.page("SELECT * FROM communities ORDER BY created_at DESC", [], page, limit, mapCommunity);
    return { rows: res.rows, total };
  }
  async createCommunity(input) {
    const row = { id: newId(), name: input.name, slug: input.slug, description: input.description, category: input.category, memberCount: 1, createdAt: nowIso() };
    await this.db.prepare("INSERT INTO communities (id, name, slug, description, category, member_count, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(row.id, row.name, row.slug, row.description, row.category, row.memberCount, row.createdAt).run();
    return row;
  }
  async listArticles(page, limit) {
    const total = await this.count("articles");
    const res = await this.page("SELECT * FROM articles ORDER BY created_at DESC", [], page, limit, mapArticle);
    return { rows: res.rows, total };
  }
  async createArticle(input) {
    const row = { id: newId(), slug: input.slug, title: input.title, excerpt: input.excerpt, body: input.body, authorId: input.authorId, authorName: input.authorName, status: input.status, views: 0, createdAt: nowIso() };
    await this.db.prepare("INSERT INTO articles (id, slug, title, excerpt, body, author_id, author_name, status, views, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)").bind(row.id, row.slug, row.title, row.excerpt, row.body, row.authorId, row.authorName, row.status, row.createdAt).run();
    return row;
  }
  async listEvents(page, limit) {
    const total = await this.count("events");
    const res = await this.page("SELECT * FROM events ORDER BY created_at DESC", [], page, limit, mapEvent);
    return { rows: res.rows, total };
  }
  async createEvent(input) {
    const row = { id: newId(), title: input.title, description: input.description, location: input.location, startAt: input.startAt, endAt: input.endAt, hostId: input.hostId, rsvpIds: [input.hostId], createdAt: nowIso() };
    await this.db.prepare("INSERT INTO events (id, title, description, location, start_at, end_at, host_id, rsvp_ids_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(row.id, row.title, row.description, row.location, row.startAt, row.endAt, row.hostId, JSON.stringify(row.rsvpIds), row.createdAt).run();
    return row;
  }
  async ticketMessages(ticketId) {
    const { results } = await this.db.prepare("SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC").bind(ticketId).all();
    return results.map(mapTicketMessage);
  }
  async listTickets(userId, page, limit) {
    const total = userId === null ? await this.count("tickets") : await this.count("tickets", "WHERE user_id = ?", userId);
    const sql = userId === null ? "SELECT * FROM tickets ORDER BY created_at DESC" : "SELECT * FROM tickets WHERE user_id = ? ORDER BY created_at DESC";
    const args = userId === null ? [] : [userId];
    const res = await this.page(sql, args, page, limit, (r) => r);
    const rows = [];
    for (const raw of res.rows) {
      rows.push(mapTicket(raw, await this.ticketMessages(asString(asRecord(raw).id))));
    }
    return { rows, total };
  }
  async createTicket(input) {
    const id = newId();
    const createdAt = nowIso();
    await this.db.prepare("INSERT INTO tickets (id, user_id, subject, category, status, priority, created_at) VALUES (?, ?, ?, ?, 'open', 'normal', ?)").bind(id, input.userId, input.subject, input.category, createdAt).run();
    const firstMessage = { id: newId(), authorId: input.userId, text: input.body, createdAt };
    await this.db.prepare("INSERT INTO ticket_messages (id, ticket_id, author_id, text, created_at) VALUES (?, ?, ?, ?, ?)").bind(firstMessage.id, id, firstMessage.authorId, firstMessage.text, firstMessage.createdAt).run();
    return { id, userId: input.userId, subject: input.subject, category: input.category, status: "open", priority: "normal", messages: [firstMessage], createdAt };
  }
  async getTicket(id) {
    const row = await this.db.prepare("SELECT * FROM tickets WHERE id = ?").bind(id).first();
    if (!row) return null;
    return mapTicket(row, await this.ticketMessages(id));
  }
  async addTicketReply(ticketId, authorId, text) {
    const ticket = await this.getTicket(ticketId);
    if (!ticket) return null;
    const reply = { id: newId(), authorId, text, createdAt: nowIso() };
    await this.db.prepare("INSERT INTO ticket_messages (id, ticket_id, author_id, text, created_at) VALUES (?, ?, ?, ?, ?)").bind(reply.id, ticketId, reply.authorId, reply.text, reply.createdAt).run();
    if (ticket.status === "open") {
      await this.db.prepare("UPDATE tickets SET status = 'in_progress' WHERE id = ?").bind(ticketId).run();
    }
    return reply;
  }
  async overview() {
    const posts = await this.count("posts");
    const communities = await this.count("communities");
    const openTickets = await this.count("tickets", "WHERE status = 'open'");
    const { results: postAuthors } = await this.db.prepare("SELECT DISTINCT author_id AS id FROM posts").bind().all();
    const { results: msgSenders } = await this.db.prepare("SELECT DISTINCT sender_id AS id FROM messages").bind().all();
    const { results: ticketUsers } = await this.db.prepare("SELECT DISTINCT user_id AS id FROM tickets").bind().all();
    const ids = /* @__PURE__ */ new Set();
    for (const r of [...postAuthors, ...msgSenders, ...ticketUsers]) ids.add(asString(asRecord(r).id));
    return { users: ids.size, posts, openTickets, communities, openReports: 0, pendingVerifications: 0 };
  }
  async listAdminUsers(page, limit) {
    const { results: postAuthors } = await this.db.prepare("SELECT DISTINCT author_id AS id, author_name AS name FROM posts").bind().all();
    const { results: msgSenders } = await this.db.prepare("SELECT DISTINCT sender_id AS id, sender_name AS name FROM messages").bind().all();
    const { results: ticketUsers } = await this.db.prepare("SELECT DISTINCT user_id AS id FROM tickets").bind().all();
    const byId = /* @__PURE__ */ new Map();
    const add = /* @__PURE__ */ __name((id, name) => {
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
        createdAt: nowIso()
      });
    }, "add");
    for (const r of postAuthors) add(asString(asRecord(r).id), asString(asRecord(r).name));
    for (const r of msgSenders) add(asString(asRecord(r).id), asString(asRecord(r).name));
    for (const r of ticketUsers) add(asString(asRecord(r).id), "");
    const rows = [...byId.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
    const total = rows.length;
    const offset = (page - 1) * limit;
    return { rows: rows.slice(offset, offset + limit), total };
  }
  async addAudit(actorId, action, detail) {
    const row = { id: newId(), actorId, action, detail, createdAt: nowIso() };
    await this.db.prepare("INSERT INTO audit_log (id, actor_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?)").bind(row.id, row.actorId, row.action, row.detail, row.createdAt).run();
    return row;
  }
  async listAuditLog(page, limit) {
    const total = await this.count("audit_log");
    const res = await this.page("SELECT * FROM audit_log ORDER BY created_at DESC", [], page, limit, mapAudit);
    return { rows: res.rows, total };
  }
  async upsertPushSubscription(sub) {
    await this.db.prepare("INSERT OR REPLACE INTO push_subscriptions (endpoint, user_id, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)").bind(sub.endpoint, sub.userId, sub.p256dh, sub.auth, sub.createdAt).run();
  }
  async listPushSubscriptions(userId) {
    const { results } = userId === void 0 ? await this.db.prepare("SELECT * FROM push_subscriptions ORDER BY created_at DESC").bind().all() : await this.db.prepare("SELECT * FROM push_subscriptions WHERE user_id = ? ORDER BY created_at DESC").bind(userId).all();
    return results.map(mapPushSub);
  }
};
var memoryTables = {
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
  auditLog: []
};
var memorySeeded = false;
function paginate(rows, page, limit) {
  const total = rows.length;
  const offset = (page - 1) * limit;
  return { rows: rows.slice(offset, offset + limit), total };
}
__name(paginate, "paginate");
function newestFirst(rows) {
  return [...rows].sort((a, b) => asString(b.created_at).localeCompare(asString(a.created_at)));
}
__name(newestFirst, "newestFirst");
var MemoryStore = class {
  static {
    __name(this, "MemoryStore");
  }
  async ensure() {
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
        created_at: new Date(now - (SEED_POSTS.length - i) * 6e4).toISOString()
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
  async listPosts(page, limit) {
    const { rows, total } = paginate(newestFirst(memoryTables.posts), page, limit);
    return { rows: rows.map(mapPost), total };
  }
  async createPost(input) {
    const raw = {
      id: newId(),
      author_id: input.authorId,
      author_name: input.authorName,
      text: input.text,
      image_url: input.imageUrl ?? null,
      community_id: input.communityId ?? null,
      likes_json: "[]",
      comments_json: "[]",
      reposts_json: "[]",
      saved_by_json: "[]",
      created_at: nowIso()
    };
    memoryTables.posts.push(raw);
    return mapPost(raw);
  }
  async listConversations(userId, page, limit) {
    const mine = newestFirst(memoryTables.conversations).map(mapConversation).filter((c) => c.memberIds.includes(userId));
    return paginate(mine, page, limit);
  }
  async createMessage(input) {
    if (!memoryTables.conversations.some((c) => c.id === input.conversationId)) {
      memoryTables.conversations.push({ id: input.conversationId, type: "dm", name: null, member_ids_json: JSON.stringify([input.senderId]), created_at: nowIso() });
    }
    const raw = {
      id: newId(),
      conversation_id: input.conversationId,
      sender_id: input.senderId,
      sender_name: input.senderName,
      text: input.text,
      kind: input.kind ?? "text",
      created_at: nowIso()
    };
    memoryTables.messages.push(raw);
    return mapMessage(raw);
  }
  async listNotifications(userId, page, limit) {
    const mine = newestFirst(memoryTables.notifications.filter((n) => n.user_id === userId));
    const { rows, total } = paginate(mine, page, limit);
    return { rows: rows.map(mapNotification), total };
  }
  async createNotification(input) {
    const raw = { id: newId(), user_id: input.userId, kind: input.kind, title: input.title, body: input.body, read: 0, created_at: nowIso() };
    memoryTables.notifications.push(raw);
    return mapNotification(raw);
  }
  async listCommunities(page, limit) {
    const { rows, total } = paginate(newestFirst(memoryTables.communities), page, limit);
    return { rows: rows.map(mapCommunity), total };
  }
  async createCommunity(input) {
    const raw = { id: newId(), name: input.name, slug: input.slug, description: input.description, category: input.category, member_count: 1, created_at: nowIso() };
    memoryTables.communities.push(raw);
    return mapCommunity(raw);
  }
  async listArticles(page, limit) {
    const { rows, total } = paginate(newestFirst(memoryTables.articles), page, limit);
    return { rows: rows.map(mapArticle), total };
  }
  async createArticle(input) {
    const raw = { id: newId(), slug: input.slug, title: input.title, excerpt: input.excerpt, body: input.body, author_id: input.authorId, author_name: input.authorName, status: input.status, views: 0, created_at: nowIso() };
    memoryTables.articles.push(raw);
    return mapArticle(raw);
  }
  async listEvents(page, limit) {
    const { rows, total } = paginate(newestFirst(memoryTables.events), page, limit);
    return { rows: rows.map(mapEvent), total };
  }
  async createEvent(input) {
    const raw = { id: newId(), title: input.title, description: input.description, location: input.location, start_at: input.startAt, end_at: input.endAt, host_id: input.hostId, rsvp_ids_json: JSON.stringify([input.hostId]), created_at: nowIso() };
    memoryTables.events.push(raw);
    return mapEvent(raw);
  }
  ticketMessageRows(ticketId) {
    return memoryTables.ticketMessages.filter((m) => m.ticket_id === ticketId).sort((a, b) => asString(a.created_at).localeCompare(asString(b.created_at))).map(mapTicketMessage);
  }
  async listTickets(userId, page, limit) {
    const mine = newestFirst(memoryTables.tickets.filter((t) => userId === null || t.user_id === userId));
    const { rows, total } = paginate(mine, page, limit);
    return { rows: rows.map((r) => mapTicket(r, this.ticketMessageRows(asString(r.id)))), total };
  }
  async createTicket(input) {
    const id = newId();
    const createdAt = nowIso();
    memoryTables.tickets.push({ id, user_id: input.userId, subject: input.subject, category: input.category, status: "open", priority: "normal", created_at: createdAt });
    const first = { id: newId(), ticket_id: id, author_id: input.userId, text: input.body, created_at: createdAt };
    memoryTables.ticketMessages.push(first);
    return { id, userId: input.userId, subject: input.subject, category: input.category, status: "open", priority: "normal", messages: [mapTicketMessage(first)], createdAt };
  }
  async getTicket(id) {
    const raw = memoryTables.tickets.find((t) => t.id === id);
    return raw ? mapTicket(raw, this.ticketMessageRows(id)) : null;
  }
  async addTicketReply(ticketId, authorId, text) {
    const ticket = memoryTables.tickets.find((t) => t.id === ticketId);
    if (!ticket) return null;
    const raw = { id: newId(), ticket_id: ticketId, author_id: authorId, text, created_at: nowIso() };
    memoryTables.ticketMessages.push(raw);
    if (ticket.status === "open") ticket.status = "in_progress";
    return mapTicketMessage(raw);
  }
  async overview() {
    const ids = /* @__PURE__ */ new Set();
    for (const p of memoryTables.posts) ids.add(asString(p.author_id));
    for (const m of memoryTables.messages) ids.add(asString(m.sender_id));
    for (const t of memoryTables.tickets) ids.add(asString(t.user_id));
    return {
      users: ids.size,
      posts: memoryTables.posts.length,
      openTickets: memoryTables.tickets.filter((t) => t.status === "open").length,
      communities: memoryTables.communities.length,
      openReports: 0,
      pendingVerifications: 0
    };
  }
  async listAdminUsers(page, limit) {
    const byId = /* @__PURE__ */ new Map();
    const add = /* @__PURE__ */ __name((id, name) => {
      if (!id || byId.has(id)) return;
      const displayName = name || displayNameFromId(id);
      byId.set(id, { id, username: slugify(displayName), displayName, email: "", role: "user", status: "active", verified: false, createdAt: nowIso() });
    }, "add");
    for (const p of memoryTables.posts) add(asString(p.author_id), asString(p.author_name));
    for (const m of memoryTables.messages) add(asString(m.sender_id), asString(m.sender_name));
    for (const t of memoryTables.tickets) add(asString(t.user_id), "");
    const rows = [...byId.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
    return paginate(rows, page, limit);
  }
  async addAudit(actorId, action, detail) {
    const raw = { id: newId(), actor_id: actorId, action, detail, created_at: nowIso() };
    memoryTables.auditLog.push(raw);
    return mapAudit(raw);
  }
  async listAuditLog(page, limit) {
    const { rows, total } = paginate(newestFirst(memoryTables.auditLog), page, limit);
    return { rows: rows.map(mapAudit), total };
  }
  async upsertPushSubscription(sub) {
    const idx = memoryTables.pushSubscriptions.findIndex((s) => s.endpoint === sub.endpoint);
    const raw = { endpoint: sub.endpoint, user_id: sub.userId, p256dh: sub.p256dh, auth: sub.auth, created_at: sub.createdAt };
    if (idx >= 0) memoryTables.pushSubscriptions[idx] = raw;
    else memoryTables.pushSubscriptions.push(raw);
  }
  async listPushSubscriptions(userId) {
    const rows = userId === void 0 ? memoryTables.pushSubscriptions : memoryTables.pushSubscriptions.filter((s) => s.user_id === userId);
    return newestFirst(rows).map(mapPushSub);
  }
};
var memoryStore = new MemoryStore();
var fallbackLogged = false;
function getStore(env) {
  if (env.MUSK_DB) return new D1Store(env.MUSK_DB);
  if (!fallbackLogged) {
    fallbackLogged = true;
    console.log("MUSK_DB binding absent \u2014 using in-memory fallback (data will not persist)");
  }
  return memoryStore;
}
__name(getStore, "getStore");

// worker/src/push.ts
var B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function base64urlEncode(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64_ALPHABET[b0 >> 2];
    out += B64_ALPHABET[(b0 & 3) << 4 | b1 >> 4];
    if (i + 1 < bytes.length) out += B64_ALPHABET[(b1 & 15) << 2 | b2 >> 6];
    if (i + 2 < bytes.length) out += B64_ALPHABET[b2 & 63];
  }
  return out.replace(/\+/g, "-").replace(/\//g, "_");
}
__name(base64urlEncode, "base64urlEncode");
function base64urlDecode(input) {
  const clean = input.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (clean.length === 0) return new Uint8Array(0);
  if (!/^[A-Za-z0-9+/]*$/.test(clean)) throw new Error("Invalid base64url string.");
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_ALPHABET.indexOf(clean[i]);
    const c1 = i + 1 < clean.length ? B64_ALPHABET.indexOf(clean[i + 1]) : 0;
    const c2 = i + 2 < clean.length ? B64_ALPHABET.indexOf(clean[i + 2]) : 0;
    const c3 = i + 3 < clean.length ? B64_ALPHABET.indexOf(clean[i + 3]) : 0;
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) throw new Error("Invalid base64url string.");
    bytes.push(c0 << 2 | c1 >> 4);
    if (i + 2 < clean.length) bytes.push((c1 & 15) << 4 | c2 >> 2);
    if (i + 3 < clean.length) bytes.push((c2 & 3) << 6 | c3);
  }
  return new Uint8Array(bytes);
}
__name(base64urlDecode, "base64urlDecode");
function concat(...parts) {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}
__name(concat, "concat");
function u32be(n) {
  return new Uint8Array([n >>> 24 & 255, n >>> 16 & 255, n >>> 8 & 255, n & 255]);
}
__name(u32be, "u32be");
var P256_P = BigInt("0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff");
var P256_A = P256_P - BigInt(3);
var P256_GX = BigInt("0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296");
var P256_GY = BigInt("0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5");
function mod(n, m) {
  const r = n % m;
  return r >= BigInt(0) ? r : r + m;
}
__name(mod, "mod");
function modInv(a, m) {
  let [oldR, r] = [mod(a, m), m];
  let [oldS, s] = [BigInt(1), BigInt(0)];
  while (r !== BigInt(0)) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  return mod(oldS, m);
}
__name(modInv, "modInv");
function pointAdd(p1, p2) {
  if (p1.inf) return p2;
  if (p2.inf) return p1;
  if (p1.x === p2.x && mod(p1.y + p2.y, P256_P) === BigInt(0)) return { x: BigInt(0), y: BigInt(0), inf: true };
  let m;
  if (p1.x === p2.x && p1.y === p2.y) {
    m = mod((BigInt(3) * p1.x * p1.x + P256_A) * modInv(BigInt(2) * p1.y, P256_P), P256_P);
  } else {
    m = mod((p2.y - p1.y) * modInv(p2.x - p1.x, P256_P), P256_P);
  }
  const x = mod(m * m - p1.x - p2.x, P256_P);
  const y = mod(m * (p1.x - x) - p1.y, P256_P);
  return { x, y, inf: false };
}
__name(pointAdd, "pointAdd");
function bigintToBytes(n, len) {
  const out = new Uint8Array(len);
  let v = n;
  for (let i = len - 1; i >= 0; i--) {
    out[i] = Number(v & BigInt(255));
    v >>= BigInt(8);
  }
  return out;
}
__name(bigintToBytes, "bigintToBytes");
function deriveP256PublicKey(privateScalar) {
  let d = BigInt(0);
  for (const b of privateScalar) d = d << BigInt(8) | BigInt(b);
  if (d <= BigInt(0)) throw new Error("Invalid VAPID private key.");
  let result = { x: BigInt(0), y: BigInt(0), inf: true };
  let addend = { x: P256_GX, y: P256_GY, inf: false };
  let k = d;
  while (k > BigInt(0)) {
    if (k & BigInt(1)) result = pointAdd(result, addend);
    addend = pointAdd(addend, addend);
    k >>= BigInt(1);
  }
  if (result.inf) throw new Error("Invalid VAPID private key.");
  return concat(new Uint8Array([4]), bigintToBytes(result.x, 32), bigintToBytes(result.y, 32));
}
__name(deriveP256PublicKey, "deriveP256PublicKey");
function validatePushSubscription(sub) {
  if (typeof sub !== "object" || sub === null || Array.isArray(sub)) {
    return { ok: false, error: "Subscription must be a JSON object." };
  }
  const s = sub;
  if (typeof s.userId !== "string" || s.userId.trim().length === 0) {
    return { ok: false, error: "userId is required." };
  }
  if (typeof s.endpoint !== "string" || s.endpoint.length < 1 || s.endpoint.length > 2e3) {
    return { ok: false, error: "endpoint must be 1-2000 characters." };
  }
  let url;
  try {
    url = new URL(s.endpoint);
  } catch {
    return { ok: false, error: "endpoint must be a valid URL." };
  }
  if (url.protocol !== "https:") {
    return { ok: false, error: "endpoint must be an https:// URL." };
  }
  if (typeof s.p256dh !== "string" || s.p256dh.length < 1 || s.p256dh.length > 500) {
    return { ok: false, error: "p256dh must be 1-500 characters." };
  }
  if (typeof s.auth !== "string" || s.auth.length < 1 || s.auth.length > 500) {
    return { ok: false, error: "auth must be 1-500 characters." };
  }
  let p256dhBytes;
  let authBytes;
  try {
    p256dhBytes = base64urlDecode(s.p256dh);
    authBytes = base64urlDecode(s.auth);
  } catch {
    return { ok: false, error: "p256dh and auth must be base64url-encoded." };
  }
  if (p256dhBytes.length !== 65 || p256dhBytes[0] !== 4) {
    return { ok: false, error: "p256dh must decode to a 65-byte uncompressed P-256 public key." };
  }
  if (authBytes.length !== 16) {
    return { ok: false, error: "auth must decode to 16 bytes." };
  }
  return { ok: true, value: { userId: s.userId.trim(), endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth } };
}
__name(validatePushSubscription, "validatePushSubscription");
async function storePushSubscription(db, sub) {
  const checked = validatePushSubscription(sub);
  if (!checked.ok) throw new Error(checked.error);
  const row = {
    endpoint: checked.value.endpoint,
    userId: checked.value.userId,
    p256dh: checked.value.p256dh,
    auth: checked.value.auth,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  await db.upsertPushSubscription(row);
  return row;
}
__name(storePushSubscription, "storePushSubscription");
async function hkdfDerive(ikm, salt, info, bits) {
  const ikmBytes = ikm instanceof Uint8Array ? ikm : new Uint8Array(ikm);
  const key = await crypto.subtle.importKey("raw", ikmBytes, "HKDF", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bits);
}
__name(hkdfDerive, "hkdfDerive");
async function encryptPushPayload(subscription, plaintext) {
  const uaPublic = base64urlDecode(subscription.p256dh);
  const authSecret = base64urlDecode(subscription.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 4) {
    throw new Error("p256dh must decode to a 65-byte uncompressed P-256 public key.");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const ephemeral = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const serverPublicRaw = await crypto.subtle.exportKey("raw", ephemeral.publicKey);
  const serverPublicKey = new Uint8Array(serverPublicRaw);
  const uaKey = await crypto.subtle.importKey("raw", uaPublic, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const sharedSecret = await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, ephemeral.privateKey, 256);
  const prk = await hkdfDerive(sharedSecret, authSecret, new Uint8Array(0), 256);
  const keyInfo = concat(new TextEncoder().encode("WebPush: info"), new Uint8Array([0]), uaPublic, serverPublicKey);
  const nonceInfo = concat(new TextEncoder().encode("Content-Encoding: nonce"), new Uint8Array([0]), uaPublic, serverPublicKey);
  const cek = await hkdfDerive(prk, salt, keyInfo, 128);
  const nonce = await hkdfDerive(prk, salt, nonceInfo, 96);
  const cekKey = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const plain = concat(new TextEncoder().encode(plaintext), new Uint8Array([2]));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, cekKey, plain);
  const body = concat(salt, u32be(4096), new Uint8Array([serverPublicKey.length]), serverPublicKey, new Uint8Array(ciphertext));
  return { body, salt, serverPublicKey };
}
__name(encryptPushPayload, "encryptPushPayload");
function vapidPublicKeyBytes(env) {
  if (env.VAPID_PUBLIC_KEY) {
    const bytes = base64urlDecode(env.VAPID_PUBLIC_KEY);
    if (bytes.length !== 65 || bytes[0] !== 4) throw new Error("VAPID_PUBLIC_KEY must decode to a 65-byte uncompressed P-256 public key.");
    return bytes;
  }
  const privateBytes = base64urlDecode(env.VAPID_PRIVATE_KEY);
  return deriveP256PublicKey(privateBytes);
}
__name(vapidPublicKeyBytes, "vapidPublicKeyBytes");
async function vapidJwt(env, audience) {
  const privateBytes = base64urlDecode(env.VAPID_PRIVATE_KEY);
  const publicBytes = vapidPublicKeyBytes(env);
  const x = base64urlEncode(publicBytes.slice(1, 33));
  const y = base64urlEncode(publicBytes.slice(33, 65));
  const jwk = { kty: "EC", crv: "P-256", x, y, d: base64urlEncode(privateBytes) };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const header = base64urlEncode(new TextEncoder().encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = base64urlEncode(
    new TextEncoder().encode(
      JSON.stringify({
        aud: audience,
        exp: Math.floor(Date.now() / 1e3) + 12 * 60 * 60,
        sub: env.VAPID_SUBJECT ?? "mailto:admin@musk.app"
      })
    )
  );
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(signingInput));
  const token = `${signingInput}.${base64urlEncode(new Uint8Array(signature))}`;
  return { token, publicKey: base64urlEncode(publicBytes) };
}
__name(vapidJwt, "vapidJwt");
async function sendPush(env, db, userId, payload) {
  if (!env.VAPID_PRIVATE_KEY) {
    return { status: 501, error: "Push delivery not configured \u2014 set VAPID_PRIVATE_KEY." };
  }
  let subs;
  try {
    subs = await db.listPushSubscriptions(userId);
  } catch (err) {
    return { status: 500, error: err instanceof Error ? err.message : "Failed to load push subscriptions." };
  }
  if (subs.length === 0) {
    return { ok: true, sent: 0, failed: 0, errors: ["No push subscriptions found."] };
  }
  const plaintext = JSON.stringify({ title: payload.title, body: payload.body });
  let sent = 0;
  let failed = 0;
  const errors = [];
  for (const sub of subs) {
    try {
      const audience = new URL(sub.endpoint).origin;
      const { token, publicKey } = await vapidJwt(env, audience);
      const { body, salt, serverPublicKey } = await encryptPushPayload(sub, plaintext);
      const res = await fetch(sub.endpoint, {
        method: "POST",
        headers: {
          "Content-Encoding": "aes128gcm",
          Encryption: `salt=${base64urlEncode(salt)}`,
          "Crypto-Key": `dh=${base64urlEncode(serverPublicKey)};p256ecdsa=${publicKey}`,
          Authorization: `vapid t=${token}, k=${publicKey}`,
          TTL: "86400",
          "Content-Type": "application/octet-stream"
        },
        body
      });
      if (res.status === 200 || res.status === 201) {
        sent += 1;
      } else {
        failed += 1;
        let detail = "";
        try {
          detail = (await res.text()).slice(0, 200);
        } catch {
          detail = "";
        }
        errors.push(`${sub.endpoint.slice(0, 60)}: HTTP ${res.status}${detail ? ` \u2014 ${detail}` : ""}`);
      }
    } catch (err) {
      failed += 1;
      errors.push(`${sub.endpoint.slice(0, 60)}: ${err instanceof Error ? err.message : "Delivery failed."}`);
    }
  }
  return { ok: failed === 0, sent, failed, errors };
}
__name(sendPush, "sendPush");

// worker/src/index.ts
var VERSION = "1.1.0";
var RATE_LIMIT = 100;
var RATE_WINDOW_MS = 6e4;
var MAX_LIMIT = 100;
var DEFAULT_LIMIT = 20;
var rateLimits = /* @__PURE__ */ new Map();
function validateSession(token, env) {
  if (env.DEMO_MODE === "true" && token === "demo-session") {
    return {
      id: "00000000-0000-0000-0000-000000000001",
      username: "demo",
      email: "demo@musk.app",
      role: "user"
    };
  }
  return null;
}
__name(validateSession, "validateSession");
function parseBearer(request) {
  const header = request.headers.get("Authorization");
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}
__name(parseBearer, "parseBearer");
function requireAuth(request, env) {
  const token = parseBearer(request);
  if (!token) return null;
  return validateSession(token, env);
}
__name(requireAuth, "requireAuth");
function requireAdmin(request, env) {
  const user = requireAuth(request, env);
  if (!user || user.role !== "admin") return null;
  return user;
}
__name(requireAdmin, "requireAdmin");
function corsHeaders(request, env) {
  void env;
  const origin = request.headers.get("Origin") ?? "*";
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
}
__name(corsHeaders, "corsHeaders");
function json(body, status = 200, request, env) {
  const headers = {
    "Content-Type": "application/json"
  };
  if (request && env) Object.assign(headers, corsHeaders(request, env));
  return new Response(JSON.stringify(body), { status, headers });
}
__name(json, "json");
function errorResponse(message, status = 400, request, env) {
  return json({ ok: false, error: message }, status, request, env);
}
__name(errorResponse, "errorResponse");
function okList(data, page, limit, request, env, total) {
  return json(
    total === void 0 ? { ok: true, data, page, limit } : { ok: true, data, page, limit, total },
    200,
    request,
    env
  );
}
__name(okList, "okList");
async function storeFor(env) {
  const store = getStore(env);
  await store.ensure();
  return store;
}
__name(storeFor, "storeFor");
function parsePagination(url) {
  const rawPage = Number(url.searchParams.get("page") ?? "1");
  const rawLimit = Number(url.searchParams.get("limit") ?? String(DEFAULT_LIMIT));
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), MAX_LIMIT) : DEFAULT_LIMIT;
  return { page, limit };
}
__name(parsePagination, "parsePagination");
async function parseJsonBody(request) {
  let parsed;
  try {
    parsed = await request.json();
  } catch {
    return { ok: false, error: "Request body must be valid JSON." };
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  return { ok: true, value: parsed };
}
__name(parseJsonBody, "parseJsonBody");
function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") ?? request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ?? "unknown";
}
__name(clientIp, "clientIp");
function checkRateLimit(ip) {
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
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1e3)
    };
  }
  return { allowed: true, retryAfterSec: 0 };
}
__name(checkRateLimit, "checkRateLimit");
function sampleLiveRooms() {
  return [];
}
__name(sampleLiveRooms, "sampleLiveRooms");
function sampleChannels() {
  return [];
}
__name(sampleChannels, "sampleChannels");
function sampleDevApps() {
  return [];
}
__name(sampleDevApps, "sampleDevApps");
function sampleMedia() {
  return [];
}
__name(sampleMedia, "sampleMedia");
function reqStr(body, field, max) {
  const v = body[field];
  if (typeof v !== "string" || v.trim().length < 1 || v.length > max) return null;
  return v.trim();
}
__name(reqStr, "reqStr");
function optStr(body, field, max) {
  const v = body[field];
  if (v === void 0) return null;
  if (typeof v !== "string" || v.length > max) return "__invalid__";
  return v;
}
__name(optStr, "optStr");
function reqIso(body, field) {
  const v = body[field];
  if (typeof v !== "string") return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return v;
}
__name(reqIso, "reqIso");
function secondLastSegment(pathname) {
  const parts = pathname.split("/").filter(Boolean);
  return parts[parts.length - 2] ?? "";
}
__name(secondLastSegment, "secondLastSegment");
var DOCS = [
  { method: "GET", path: "/health", auth: "public" },
  { method: "GET", path: "/api/health", auth: "public" },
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
  { method: "POST", path: "/api/push/subscriptions", auth: "bearer" },
  { method: "POST", path: "/api/push/send", auth: "admin" }
];
var routes = [
  {
    method: "GET",
    pattern: /^\/health$/,
    handler: /* @__PURE__ */ __name((request, env) => json(
      {
        ok: true,
        service: "musk-api",
        status: "ok",
        version: VERSION,
        time: (/* @__PURE__ */ new Date()).toISOString()
      },
      200,
      request,
      env
    ), "handler")
  },
  {
    // /api/health — same probe under the API prefix. /api/v1/health
    // reaches this route too: the fetch handler strips /api/v1 before
    // routing. The frontend health probe hits /health, but clients may
    // use either prefixed form.
    method: "GET",
    pattern: /^\/api\/health$/,
    handler: /* @__PURE__ */ __name((request, env) => json(
      {
        ok: true,
        service: "musk-api",
        status: "ok",
        version: VERSION,
        time: (/* @__PURE__ */ new Date()).toISOString()
      },
      200,
      request,
      env
    ), "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/feed$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listPosts(page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/conversations$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listConversations(user.id, page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/messages$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const conversationId = body.value.conversationId;
      const text = body.value.text;
      if (typeof conversationId !== "string" || conversationId.trim() === "") {
        return errorResponse("conversationId is required.", 400, request, env);
      }
      if (typeof text !== "string" || text.trim().length < 1 || text.length > 5e3) {
        return errorResponse("text must be 1-5000 characters.", 400, request, env);
      }
      const kind = typeof body.value.kind === "string" ? body.value.kind : "text";
      if (kind !== "text" && kind !== "image" && kind !== "file" && kind !== "voice") {
        return errorResponse("kind must be text, image, file or voice.", 400, request, env);
      }
      const store = await storeFor(env);
      const created = await store.createMessage({
        conversationId: conversationId.trim(),
        senderId: user.id,
        senderName: user.username,
        text: text.trim(),
        kind
      });
      return json({ ok: true, data: created }, 201, request, env);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/posts$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listPosts(page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/posts$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const text = body.value.text;
      if (typeof text !== "string" || text.trim().length < 1 || text.length > 5e3) {
        return errorResponse("text must be 1-5000 characters.", 400, request, env);
      }
      const imageUrl = optStr(body.value, "imageUrl", 2e3);
      if (imageUrl === "__invalid__") return errorResponse("imageUrl must be at most 2000 characters.", 400, request, env);
      const communityId = optStr(body.value, "communityId", 128);
      if (communityId === "__invalid__") return errorResponse("communityId must be at most 128 characters.", 400, request, env);
      const store = await storeFor(env);
      const created = await store.createPost({
        authorId: user.id,
        authorName: user.username,
        text: text.trim(),
        imageUrl: imageUrl ?? void 0,
        communityId: communityId ?? void 0
      });
      return json({ ok: true, data: created }, 201, request, env);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/communities$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listCommunities(page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/communities$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const name = body.value.name;
      if (typeof name !== "string" || name.trim().length < 1 || name.length > 100) {
        return errorResponse("name must be 1-100 characters.", 400, request, env);
      }
      const description = typeof body.value.description === "string" ? body.value.description : "";
      if (description.length > 1e3) {
        return errorResponse("description must be at most 1000 characters.", 400, request, env);
      }
      const category = optStr(body.value, "category", 100);
      if (category === "__invalid__") return errorResponse("category must be at most 100 characters.", 400, request, env);
      const store = await storeFor(env);
      const created = await store.createCommunity({
        name: name.trim(),
        slug: slugify(name.trim()),
        description,
        category: category ?? "General"
      });
      return json(
        { ok: true, data: { ...created, ownerId: user.id } },
        201,
        request,
        env
      );
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/live$/,
    handler: /* @__PURE__ */ __name((request, env, url) => {
      const { page, limit } = parsePagination(url);
      return okList(sampleLiveRooms(), page, limit, request, env);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/live\/[^/]+\/ws$/,
    handler: /* @__PURE__ */ __name((request, env, url) => {
      const roomId = secondLastSegment(url.pathname);
      if (!roomId || roomId.length > 128 || !/^[A-Za-z0-9_-]+$/.test(roomId)) {
        return errorResponse("Invalid live room id.", 400, request, env);
      }
      if (!env.MUSK_ROOMS) {
        return errorResponse("Live rooms are not configured.", 503, request, env);
      }
      const stub = env.MUSK_ROOMS.get(env.MUSK_ROOMS.idFromName(roomId));
      return stub.fetch(request);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/notifications$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listNotifications(user.id, page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/admin\/overview$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const store = await storeFor(env);
      const counts = await store.overview();
      return json(
        {
          ok: true,
          data: {
            users: counts.users,
            posts: counts.posts,
            openReports: counts.openReports,
            pendingVerifications: counts.pendingVerifications,
            openTickets: counts.openTickets,
            communities: counts.communities
          }
        },
        200,
        request,
        env
      );
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/admin\/announcements$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const title = body.value.title;
      if (typeof title !== "string" || title.trim().length < 1 || title.length > 200) {
        return errorResponse("title must be 1-200 characters.", 400, request, env);
      }
      const announcementBody = typeof body.value.body === "string" ? body.value.body : "";
      if (announcementBody.length > 5e3) {
        return errorResponse("body must be at most 5000 characters.", 400, request, env);
      }
      const store = await storeFor(env);
      const audit = await store.addAudit(admin.id, "announcement.published", title.trim());
      return json(
        {
          ok: true,
          data: {
            id: audit.id,
            authorId: admin.id,
            title: title.trim(),
            body: announcementBody,
            createdAt: audit.createdAt
          }
        },
        201,
        request,
        env
      );
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/admin\/audit-log$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listAuditLog(page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/docs$/,
    handler: /* @__PURE__ */ __name((request, env) => {
      const v1 = DOCS.filter((d) => d.path.startsWith("/api/")).map((d) => ({
        ...d,
        path: d.path.replace("/api/", "/api/v1/")
      }));
      return json(
        { ok: true, version: VERSION, apiVersion: "v1", data: [...DOCS, ...v1] },
        200,
        request,
        env
      );
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/articles$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listArticles(page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/articles$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const title = reqStr(body.value, "title", 200);
      if (title === null) return errorResponse("title must be 1-200 characters.", 400, request, env);
      const content = reqStr(body.value, "body", 5e4);
      if (content === null) return errorResponse("body must be 1-50000 characters.", 400, request, env);
      const excerpt = optStr(body.value, "excerpt", 500);
      if (excerpt === "__invalid__") return errorResponse("excerpt must be at most 500 characters.", 400, request, env);
      const status = body.value.status;
      if (status !== void 0 && status !== "draft" && status !== "published" && status !== "scheduled") {
        return errorResponse("status must be draft, published or scheduled.", 400, request, env);
      }
      const store = await storeFor(env);
      const created = await store.createArticle({
        authorId: user.id,
        authorName: user.username,
        slug: `${slugify(title)}-${Date.now().toString(36)}`,
        title,
        excerpt: excerpt ?? content.slice(0, 140),
        body: content,
        status: typeof status === "string" ? status : "draft"
      });
      return json({ ok: true, data: created }, 201, request, env);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/events$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listEvents(page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/events$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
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
      const description = optStr(body.value, "description", 5e3);
      if (description === "__invalid__") return errorResponse("description must be at most 5000 characters.", 400, request, env);
      const location = optStr(body.value, "location", 200);
      if (location === "__invalid__") return errorResponse("location must be at most 200 characters.", 400, request, env);
      const store = await storeFor(env);
      const created = await store.createEvent({
        hostId: user.id,
        title,
        description: description ?? "",
        location: location ?? "",
        startAt,
        endAt
      });
      return json({ ok: true, data: created }, 201, request, env);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/channels$/,
    handler: /* @__PURE__ */ __name((request, env, url) => {
      const { page, limit } = parsePagination(url);
      return okList(sampleChannels(), page, limit, request, env);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/channels$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const name = reqStr(body.value, "name", 100);
      if (name === null) return errorResponse("name must be 1-100 characters.", 400, request, env);
      const type = body.value.type;
      if (type !== "public" && type !== "private") return errorResponse("type must be 'public' or 'private'.", 400, request, env);
      const description = optStr(body.value, "description", 1e3);
      if (description === "__invalid__") return errorResponse("description must be at most 1000 characters.", 400, request, env);
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", ownerId: user.id, name, description: description ?? "", type, subscribers: [user.id], createdAt: (/* @__PURE__ */ new Date()).toISOString() } },
        201,
        request,
        env
      );
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/developer\/apps$/,
    handler: /* @__PURE__ */ __name((request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      return okList(sampleDevApps(), page, limit, request, env);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/developer\/apps$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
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
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", ownerId: user.id, name, redirectUris, scopes, clientId: "msk_app_0000000000000000", status: "active", createdAt: (/* @__PURE__ */ new Date()).toISOString() } },
        201,
        request,
        env
      );
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/developer\/apps\/[^/]+\/suspend$/,
    handler: /* @__PURE__ */ __name((request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const appId = secondLastSegment(url.pathname);
      if (!appId) return errorResponse("App id is required.", 400, request, env);
      return json({ ok: true, data: { id: appId, status: "suspended" } }, 200, request, env);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/tickets$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listTickets(user.role === "admin" ? null : user.id, page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/tickets$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const subject = reqStr(body.value, "subject", 200);
      if (subject === null) return errorResponse("subject must be 1-200 characters.", 400, request, env);
      const text = reqStr(body.value, "body", 5e3);
      if (text === null) return errorResponse("body must be 1-5000 characters.", 400, request, env);
      const category = optStr(body.value, "category", 50) ?? "general";
      if (category === "__invalid__") return errorResponse("category must be at most 50 characters.", 400, request, env);
      const store = await storeFor(env);
      const created = await store.createTicket({ userId: user.id, subject, category, body: text });
      return json({ ok: true, data: created }, 201, request, env);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/tickets\/[^/]+\/replies$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const ticketId = secondLastSegment(url.pathname);
      if (!ticketId) return errorResponse("Ticket id is required.", 400, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const text = reqStr(body.value, "text", 5e3);
      if (text === null) return errorResponse("text must be 1-5000 characters.", 400, request, env);
      const store = await storeFor(env);
      const ticket = await store.getTicket(ticketId);
      if (!ticket) return errorResponse("Ticket not found.", 404, request, env);
      if (ticket.userId !== user.id && user.role !== "admin" && user.role !== "support") {
        return errorResponse("You do not have access to this ticket.", 403, request, env);
      }
      const reply = await store.addTicketReply(ticketId, user.id, text);
      if (!reply) return errorResponse("Ticket not found.", 404, request, env);
      return json(
        { ok: true, data: { id: reply.id, ticketId, authorId: user.id, text: reply.text, createdAt: reply.createdAt } },
        201,
        request,
        env
      );
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/media$/,
    handler: /* @__PURE__ */ __name((request, env, url) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const { page, limit } = parsePagination(url);
      return okList(sampleMedia(), page, limit, request, env);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/media$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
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
      return json(
        { ok: true, data: { id: "00000000-0000-0000-0000-000000000000", ownerId: user.id, name, kind, sizeBytes, r2Key: null, createdAt: (/* @__PURE__ */ new Date()).toISOString() } },
        201,
        request,
        env
      );
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/admin\/users$/,
    handler: /* @__PURE__ */ __name(async (request, env, url) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const { page, limit } = parsePagination(url);
      const store = await storeFor(env);
      const { rows, total } = await store.listAdminUsers(page, limit);
      return okList(rows, page, limit, request, env, total);
    }, "handler")
  },
  {
    method: "GET",
    pattern: /^\/api\/admin\/reports$/,
    handler: /* @__PURE__ */ __name((request, env, url) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const { page, limit } = parsePagination(url);
      return okList([], page, limit, request, env, 0);
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/push\/subscriptions$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const user = requireAuth(request, env);
      if (!user) return errorResponse("Authentication required.", 401, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const store = await storeFor(env);
      try {
        const saved = await storePushSubscription(store, { ...body.value, userId: user.id });
        return json({ ok: true, data: saved }, 201, request, env);
      } catch (err) {
        return errorResponse(err instanceof Error ? err.message : "Invalid push subscription.", 400, request, env);
      }
    }, "handler")
  },
  {
    method: "POST",
    pattern: /^\/api\/push\/send$/,
    handler: /* @__PURE__ */ __name(async (request, env) => {
      const admin = requireAdmin(request, env);
      if (!admin) return errorResponse("Admin access required.", 403, request, env);
      const body = await parseJsonBody(request);
      if (!body.ok) return errorResponse(body.error, 400, request, env);
      const title = reqStr(body.value, "title", 200);
      if (title === null) return errorResponse("title must be 1-200 characters.", 400, request, env);
      const pushBody = reqStr(body.value, "body", 5e3);
      if (pushBody === null) return errorResponse("body must be 1-5000 characters.", 400, request, env);
      const userId = typeof body.value.userId === "string" && body.value.userId.trim() !== "" ? body.value.userId.trim() : void 0;
      const store = await storeFor(env);
      const result = await sendPush(env, store, userId, { title, body: pushBody });
      if (result.status === 501) {
        return errorResponse(result.error ?? "Push delivery not configured.", 501, request, env);
      }
      if (result.status === 500) {
        return errorResponse(result.error ?? "Push delivery failed.", 500, request, env);
      }
      return json({ ok: result.ok, sent: result.sent, failed: result.failed, errors: result.errors }, 200, request, env);
    }, "handler")
  }
];
function normalizeApiPath(pathname) {
  if (pathname === "/api/v1") return "/api";
  if (pathname.startsWith("/api/v1/")) return `/api/${pathname.slice("/api/v1/".length)}`;
  return pathname;
}
__name(normalizeApiPath, "normalizeApiPath");
function matchRoute(method, pathname) {
  for (const route of routes) {
    if (route.method === method && route.pattern.test(pathname)) return route;
  }
  return null;
}
__name(matchRoute, "matchRoute");
function parseJobBody(body) {
  if (typeof body === "string") {
    try {
      const parsed = JSON.parse(body);
      if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      return { type: "unknown", raw: body };
    }
    return { type: "unknown" };
  }
  if (typeof body === "object" && body !== null && !Array.isArray(body)) {
    return body;
  }
  return { type: "unknown" };
}
__name(parseJobBody, "parseJobBody");
var src_default = {
  async fetch(request, env) {
    const rawUrl = new URL(request.url);
    const normalizedPath = normalizeApiPath(rawUrl.pathname);
    const url = normalizedPath === rawUrl.pathname ? rawUrl : new URL(request.url.replace(rawUrl.pathname, normalizedPath));
    const startedAt = Date.now();
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }
    const ip = clientIp(request);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      const response2 = errorResponse(
        "Too many requests. Please try again shortly.",
        429,
        request,
        env
      );
      response2.headers.set("Retry-After", String(rate.retryAfterSec));
      console.log(
        JSON.stringify({
          method: request.method,
          path: url.pathname,
          status: 429,
          ip,
          ms: Date.now() - startedAt
        })
      );
      return response2;
    }
    const route = matchRoute(request.method, url.pathname);
    let response;
    try {
      response = route ? await route.handler(request, env, url) : errorResponse("Not found.", 404, request, env);
    } catch (err) {
      console.log(
        JSON.stringify({
          method: request.method,
          path: url.pathname,
          status: 500,
          ip,
          error: err instanceof Error ? err.message : "Unknown error"
        })
      );
      return errorResponse("Internal server error.", 500, request, env);
    }
    console.log(
      JSON.stringify({
        method: request.method,
        path: url.pathname,
        status: response.status,
        ip,
        ms: Date.now() - startedAt
      })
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
  async queue(batch, env) {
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
                status: "processed"
              })
            );
            break;
          default:
            console.log(
              JSON.stringify({
                queue: batch.queue,
                job: type,
                jobId,
                messageId: message.id,
                status: "unknown-type"
              })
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
            error: err instanceof Error ? err.message : "Unknown error"
          })
        );
      }
    }
    batch.ackAll();
  }
};

// ../../.npm/_npx/d77349f55c2be1c0/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../.npm/_npx/d77349f55c2be1c0/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-ddtVdu/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// ../../.npm/_npx/d77349f55c2be1c0/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-ddtVdu/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  RoomDurableObject,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
