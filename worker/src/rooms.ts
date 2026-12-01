/**
 * MUSK live rooms — Durable Object (Cloudflare Workers).
 *
 * One `RoomDurableObject` instance owns one live room (idFromName(roomId)).
 * It holds the room's WebSocket connections in memory, broadcasts chat
 * messages to every connected socket, and reports presence (connection
 * count) on join/leave and on plain (non-WebSocket) GET requests.
 *
 * Protocol (JSON text frames from the client):
 * - `{ "type": "ping" }`                    -> `{ "type": "pong", ... }` (sender only)
 * - `{ "type": "message", "text": "..." }`  -> broadcast to ALL sockets:
 *                                              `{ "type": "message", "room", "text", "at" }`
 * - anything else                           -> `{ "type": "error", "error": ... }` (sender only)
 *
 * Server frames:
 * - on connect: `{ "type": "joined", "room", "connections", "at" }` (joiner only)
 * - on join/leave: `{ "type": "presence", "room", "connections", "at" }` (all sockets)
 *
 * Notes:
 * - Rooms are public to join: the Worker route forwards the request as-is
 *   and this object does not validate auth. If rooms ever become
 *   members-only, enforce the session in the Worker route before
 *   forwarding (see worker/src/index.ts) — do not trust client-sent ids.
 * - No messages are persisted here. Production should append chat lines
 *   to `live_room_messages` (see db/schema.sql) from the Worker or from a
 *   queue consumer, not from inside this object.
 * - `new_sqlite_classes` migration for this class lives in wrangler.toml
 *   (`[[migrations]] tag = "v1"`). The class must stay exported from the
 *   Worker entrypoint (worker/src/index.ts re-exports it) for Wrangler
 *   to bind it.
 */

/* Minimal declarations, module-scoped (mirrors worker/src/index.ts).
 * The worker tsconfig uses lib ["ES2022"] with no `types` field because
 * @cloudflare/workers-types is not installed; these are the only
 * WebSocket / Durable Object surfaces this file uses. */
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
  constructor(
    body?: string | null,
    init?: { status?: number; headers?: Record<string, string>; webSocket?: WebSocketLike },
  );
}
declare class URL {
  constructor(url: string);
  readonly pathname: string;
  readonly searchParams: SearchParamsLike;
}
declare const console: { log(...args: unknown[]): void };

interface WebSocketMessageEventLike {
  data: unknown;
}

interface WebSocketLike {
  accept(): void;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(
    type: "message" | "close" | "error",
    listener: (event: WebSocketMessageEventLike) => void,
  ): void;
}

interface WebSocketPairLike {
  0: WebSocketLike;
  1: WebSocketLike;
}
declare const WebSocketPair: new () => WebSocketPairLike;

interface DurableObjectIdLike {
  toString(): string;
  name?: string;
}

interface DurableObjectStateLike {
  readonly id: DurableObjectIdLike;
}

const MAX_MESSAGE_CHARS = 5000;

interface RoomClientMessage {
  type?: unknown;
  text?: unknown;
}

export class RoomDurableObject {
  private readonly state: DurableObjectStateLike;
  private readonly sockets = new Set<WebSocketLike>();
  private readonly roomId: string;

  constructor(state: DurableObjectStateLike, env: unknown) {
    // No env bindings are needed inside the room object today.
    void env;
    this.state = state;
    // idFromName(roomId) preserves the name on the id; fall back to the
    // hex id when the object was addressed by id directly.
    this.roomId = state.id.name ?? state.id.toString();
  }

  async fetch(request: Request): Promise<Response> {
    const upgrade = request.headers.get("Upgrade");
    if (!upgrade || upgrade.toLowerCase() !== "websocket") {
      // Plain GET: presence snapshot, no socket opened.
      return this.json(
        { ok: true, room: this.roomId, connections: this.sockets.size },
        200,
      );
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();
    this.sockets.add(server);

    // Welcome the joiner, then tell everyone else the count changed.
    this.send(server, {
      type: "joined",
      room: this.roomId,
      connections: this.sockets.size,
      at: new Date().toISOString(),
    });
    this.broadcast(this.presencePayload(), server);

    server.addEventListener("message", (event) => {
      this.onMessage(server, event.data);
    });
    const remove = (): void => {
      this.removeSocket(server);
    };
    server.addEventListener("close", remove);
    server.addEventListener("error", remove);

    return new Response(null, { status: 101, webSocket: client });
  }

  private onMessage(socket: WebSocketLike, data: unknown): void {
    if (typeof data !== "string") {
      this.send(socket, { type: "error", error: "Text messages only." });
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(data);
    } catch {
      this.send(socket, { type: "error", error: "Message must be valid JSON." });
      return;
    }
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      this.send(socket, { type: "error", error: "Message must be a JSON object." });
      return;
    }
    const msg = parsed as RoomClientMessage;

    if (msg.type === "ping") {
      this.send(socket, { type: "pong", room: this.roomId, at: new Date().toISOString() });
      return;
    }

    if (msg.type === "message") {
      if (
        typeof msg.text !== "string" ||
        msg.text.trim().length < 1 ||
        msg.text.length > MAX_MESSAGE_CHARS
      ) {
        this.send(socket, {
          type: "error",
          error: "text must be 1-5000 characters.",
        });
        return;
      }
      this.broadcast({
        type: "message",
        room: this.roomId,
        text: msg.text.trim(),
        at: new Date().toISOString(),
      });
      return;
    }

    this.send(socket, { type: "error", error: "Unknown message type." });
  }

  private presencePayload(): Record<string, unknown> {
    return {
      type: "presence",
      room: this.roomId,
      connections: this.sockets.size,
      at: new Date().toISOString(),
    };
  }

  private send(socket: WebSocketLike, payload: unknown): void {
    try {
      socket.send(JSON.stringify(payload));
    } catch {
      this.removeSocket(socket);
    }
  }

  private broadcast(payload: unknown, exclude?: WebSocketLike): void {
    const text = JSON.stringify(payload);
    for (const socket of [...this.sockets]) {
      if (exclude !== undefined && socket === exclude) continue;
      try {
        socket.send(text);
      } catch {
        this.sockets.delete(socket);
      }
    }
  }

  private removeSocket(socket: WebSocketLike): void {
    if (!this.sockets.delete(socket)) return;
    try {
      socket.close();
    } catch {
      // Already closed; nothing to do.
    }
    this.broadcast(this.presencePayload());
  }

  private json(body: unknown, status: number): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }
}
