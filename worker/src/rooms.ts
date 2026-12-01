/**
 * MUSK live rooms — Durable Object (Cloudflare Workers).
 *
 * One `RoomDurableObject` instance owns one live room (idFromName(roomId)).
 * It holds the room's WebSocket connections in memory, broadcasts chat
 * messages to every connected socket, relays WebRTC signalling between
 * joined peers, and reports presence (connection count + peer list) on
 * join/leave and on plain (non-WebSocket) GET requests.
 *
 * Protocol (JSON text frames from the client; validated by
 * `validateSignallingMessage` in ./signalling.ts):
 * - `{ "type": "ping" }`                    -> `{ "type": "pong", ... }` (sender only)
 * - `{ "type": "message", "text": "..." }`  -> broadcast to ALL sockets:
 *                                              `{ "type": "message", "room", "text", "at" }`
 * - `{ "type": "join", "peerId", "name" }`  -> sender gets
 *   `{ "type": "joined", "room", "connections", "peers" }`; everyone
 *   else gets `{ "type": "presence", "room", "connections", "peers" }`
 * - `{ "type": "offer"|"answer", "to", "from", "sdp" }` and
 *   `{ "type": "ice-candidate", "to", "from", "candidate" }`
 *   -> relayed verbatim to the socket whose peerId === `to`; if no such
 *   peer is in the room the sender gets
 *   `{ "type": "error", "error": "Peer not in room." }`
 * - `{ "type": "leave", "peerId" }`         -> peer removed, presence broadcast
 * - anything else                           -> `{ "type": "error", "error": ... }` (sender only)
 *
 * Server frames:
 * - on connect: `{ "type": "joined", "room", "connections", "peers", "at" }` (joiner only)
 * - on join/leave/close: `{ "type": "presence", "room", "connections", "peers", "at" }` (all sockets)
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

import { validateSignallingMessage } from "./signalling";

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

interface PeerInfo {
  peerId: string;
  name: string;
}

export class RoomDurableObject {
  private readonly state: DurableObjectStateLike;
  private readonly sockets = new Set<WebSocketLike>();
  private readonly peers = new Map<WebSocketLike, PeerInfo>();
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
        { ok: true, room: this.roomId, connections: this.sockets.size, peers: this.peerList() },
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
      peers: this.peerList(),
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
    const checked = validateSignallingMessage(parsed);
    if (!checked.ok) {
      this.send(socket, { type: "error", error: checked.error });
      return;
    }
    const msg = parsed as Record<string, unknown>;

    switch (checked.type) {
      case "ping": {
        this.send(socket, { type: "pong", room: this.roomId, at: new Date().toISOString() });
        return;
      }
      case "message": {
        this.broadcast({
          type: "message",
          room: this.roomId,
          text: (msg.text as string).trim(),
          at: new Date().toISOString(),
        });
        return;
      }
      case "join": {
        this.peers.set(socket, { peerId: msg.peerId as string, name: msg.name as string });
        this.send(socket, {
          type: "joined",
          room: this.roomId,
          connections: this.sockets.size,
          peers: this.peerList(),
          at: new Date().toISOString(),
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
        const target = this.socketForPeer(msg.to as string);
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

  private socketForPeer(peerId: string): WebSocketLike | null {
    for (const [socket, peer] of this.peers) {
      if (peer.peerId === peerId) return socket;
    }
    return null;
  }

  private peerList(): PeerInfo[] {
    return [...this.peers.values()].map((p) => ({ peerId: p.peerId, name: p.name }));
  }

  private presencePayload(): Record<string, unknown> {
    return {
      type: "presence",
      room: this.roomId,
      connections: this.sockets.size,
      peers: this.peerList(),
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
        this.peers.delete(socket);
      }
    }
  }

  private removeSocket(socket: WebSocketLike): void {
    if (!this.sockets.delete(socket)) return;
    this.peers.delete(socket);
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
