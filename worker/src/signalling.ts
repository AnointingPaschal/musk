/**
 * MUSK live-room signalling validation.
 *
 * Shared protocol between the frontend calls pages and the
 * RoomDurableObject (`worker/src/rooms.ts`). Every message is a JSON
 * object with a `type` field; anything else is rejected with a specific
 * error string so the client (and the room) can report exactly what was
 * wrong instead of a generic failure.
 *
 * Protocol:
 * - { type: 'join', peerId, name }
 * - { type: 'offer' | 'answer', to, from, sdp: string }
 * - { type: 'ice-candidate', to, from, candidate: object }
 * - { type: 'leave', peerId }
 * - { type: 'message', text 1-5000 }
 * - { type: 'ping' }
 *
 * peerId / to / from: 1-128 chars, [A-Za-z0-9_-]. sdp: 1-20000 chars.
 */

export type SignallingValidation =
  | { ok: true; type: string }
  | { ok: false; error: string };

const PEER_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

function isPeerId(value: unknown): value is string {
  return typeof value === "string" && PEER_ID_RE.test(value);
}

function isNonEmptyString(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length >= 1 && value.length <= max;
}

export function validateSignallingMessage(msg: unknown): SignallingValidation {
  if (typeof msg !== "object" || msg === null || Array.isArray(msg)) {
    return { ok: false, error: "Message must be a JSON object." };
  }
  const m = msg as Record<string, unknown>;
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
      if (!isNonEmptyString(m.sdp, 20000)) {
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
      if (typeof m.text !== "string" || m.text.trim().length < 1 || m.text.length > 5000) {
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
