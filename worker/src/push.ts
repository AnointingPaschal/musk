/**
 * MUSK Web Push — subscription storage + RFC 8291 delivery.
 *
 * Delivery is real when `VAPID_PRIVATE_KEY` is set (a base64url-encoded
 * P-256 private scalar, set with `wrangler secret put VAPID_PRIVATE_KEY`):
 * ECDH P-256 + HKDF + AES-128-GCM (`aes128gcm` content encoding) with a
 * VAPID JWT signed ES256, all via Web Crypto — zero dependencies.
 *
 * When the key is absent, `sendPush` returns 501 and nothing is sent:
 * delivery is never faked. `VAPID_PUBLIC_KEY` (base64url uncompressed
 * P-256 point) is optional — when missing it is derived from the private
 * scalar with a small pure-BigInt P-256 multiplication below.
 *
 * `encryptPushPayload` is exported for tests: given a subscription's
 * public key + auth secret it returns the full wire body (salt || rs ||
 * key length || server public key || ciphertext) so a test can decrypt
 * it with the matching receiver private key.
 */

import type { MuskStore, PushSubscriptionRow } from "./db";

declare const console: { log(...args: unknown[]): void };
declare const crypto: {
  getRandomValues<T extends ArrayBufferView>(array: T): T;
  subtle: any; // eslint-disable-line @typescript-eslint/no-explicit-any
};
declare class TextEncoder {
  encode(input?: string): Uint8Array;
}
declare class URL {
  constructor(url: string);
  readonly origin: string;
  readonly protocol: string;
}
declare const fetch: (
  input: string,
  init?: { method?: string; headers?: Record<string, string>; body?: Uint8Array },
) => Promise<{ status: number; text(): Promise<string> }>;

/** WebCrypto input type (not in lib ES2022, declared inline). */
type BufferSource = ArrayBuffer | ArrayBufferView;

export interface PushEnv {
  VAPID_PRIVATE_KEY?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_SUBJECT?: string;
}

export interface PushSubscriptionInput {
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface PushPayload {
  title: string;
  body: string;
}

export interface PushSendResult {
  status?: number;
  error?: string;
  ok?: boolean;
  sent?: number;
  failed?: number;
  errors?: string[];
}

/* ------------------------------------------------------------------ */
/* base64url helpers (pure JS — no btoa/atob dependency)               */
/* ------------------------------------------------------------------ */

const B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export function base64urlEncode(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] as number;
    const b1 = i + 1 < bytes.length ? (bytes[i + 1] as number) : 0;
    const b2 = i + 2 < bytes.length ? (bytes[i + 2] as number) : 0;
    out += B64_ALPHABET[b0 >> 2] as string;
    out += B64_ALPHABET[((b0 & 0x03) << 4) | (b1 >> 4)] as string;
    if (i + 1 < bytes.length) out += B64_ALPHABET[((b1 & 0x0f) << 2) | (b2 >> 6)] as string;
    if (i + 2 < bytes.length) out += B64_ALPHABET[b2 & 0x3f] as string;
  }
  return out.replace(/\+/g, "-").replace(/\//g, "_");
}

export function base64urlDecode(input: string): Uint8Array {
  const clean = input.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (clean.length === 0) return new Uint8Array(0);
  if (!/^[A-Za-z0-9+/]*$/.test(clean)) throw new Error("Invalid base64url string.");
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_ALPHABET.indexOf(clean[i] as string);
    const c1 = i + 1 < clean.length ? B64_ALPHABET.indexOf(clean[i + 1] as string) : 0;
    const c2 = i + 2 < clean.length ? B64_ALPHABET.indexOf(clean[i + 2] as string) : 0;
    const c3 = i + 3 < clean.length ? B64_ALPHABET.indexOf(clean[i + 3] as string) : 0;
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) throw new Error("Invalid base64url string.");
    bytes.push((c0 << 2) | (c1 >> 4));
    if (i + 2 < clean.length) bytes.push(((c1 & 0x0f) << 4) | (c2 >> 2));
    if (i + 3 < clean.length) bytes.push(((c2 & 0x03) << 6) | c3);
  }
  return new Uint8Array(bytes);
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function u32be(n: number): Uint8Array {
  return new Uint8Array([(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff]);
}

/* ------------------------------------------------------------------ */
/* P-256 public-key derivation from a private scalar (pure BigInt)     */
/* ------------------------------------------------------------------ */

const P256_P = BigInt("0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff");
const P256_A = P256_P - BigInt(3);
const P256_GX = BigInt("0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296");
const P256_GY = BigInt("0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5");

function mod(n: bigint, m: bigint): bigint {
  const r = n % m;
  return r >= BigInt(0) ? r : r + m;
}

function modInv(a: bigint, m: bigint): bigint {
  let [oldR, r] = [mod(a, m), m];
  let [oldS, s] = [BigInt(1), BigInt(0)];
  while (r !== BigInt(0)) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  return mod(oldS, m);
}

interface EcPoint {
  x: bigint;
  y: bigint;
  inf: boolean;
}

function pointAdd(p1: EcPoint, p2: EcPoint): EcPoint {
  if (p1.inf) return p2;
  if (p2.inf) return p1;
  if (p1.x === p2.x && mod(p1.y + p2.y, P256_P) === BigInt(0)) return { x: BigInt(0), y: BigInt(0), inf: true };
  let m: bigint;
  if (p1.x === p2.x && p1.y === p2.y) {
    m = mod((BigInt(3) * p1.x * p1.x + P256_A) * modInv(BigInt(2) * p1.y, P256_P), P256_P);
  } else {
    m = mod((p2.y - p1.y) * modInv(p2.x - p1.x, P256_P), P256_P);
  }
  const x = mod(m * m - p1.x - p2.x, P256_P);
  const y = mod(m * (p1.x - x) - p1.y, P256_P);
  return { x, y, inf: false };
}

function bigintToBytes(n: bigint, len: number): Uint8Array {
  const out = new Uint8Array(len);
  let v = n;
  for (let i = len - 1; i >= 0; i--) {
    out[i] = Number(v & BigInt(0xff));
    v >>= BigInt(8);
  }
  return out;
}

/** Uncompressed (0x04 || x || y) P-256 public key for a private scalar. */
export function deriveP256PublicKey(privateScalar: Uint8Array): Uint8Array {
  let d = BigInt(0);
  for (const b of privateScalar) d = (d << BigInt(8)) | BigInt(b);
  if (d <= BigInt(0)) throw new Error("Invalid VAPID private key.");
  let result: EcPoint = { x: BigInt(0), y: BigInt(0), inf: true };
  let addend: EcPoint = { x: P256_GX, y: P256_GY, inf: false };
  let k = d;
  while (k > BigInt(0)) {
    if (k & BigInt(1)) result = pointAdd(result, addend);
    addend = pointAdd(addend, addend);
    k >>= BigInt(1);
  }
  if (result.inf) throw new Error("Invalid VAPID private key.");
  return concat(new Uint8Array([0x04]), bigintToBytes(result.x, 32), bigintToBytes(result.y, 32));
}

/* ------------------------------------------------------------------ */
/* Subscription validation + storage                                   */
/* ------------------------------------------------------------------ */

export function validatePushSubscription(
  sub: unknown,
): { ok: true; value: PushSubscriptionInput } | { ok: false; error: string } {
  if (typeof sub !== "object" || sub === null || Array.isArray(sub)) {
    return { ok: false, error: "Subscription must be a JSON object." };
  }
  const s = sub as Record<string, unknown>;
  if (typeof s.userId !== "string" || s.userId.trim().length === 0) {
    return { ok: false, error: "userId is required." };
  }
  if (typeof s.endpoint !== "string" || s.endpoint.length < 1 || s.endpoint.length > 2000) {
    return { ok: false, error: "endpoint must be 1-2000 characters." };
  }
  let url: URL;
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
  let p256dhBytes: Uint8Array;
  let authBytes: Uint8Array;
  try {
    p256dhBytes = base64urlDecode(s.p256dh);
    authBytes = base64urlDecode(s.auth);
  } catch {
    return { ok: false, error: "p256dh and auth must be base64url-encoded." };
  }
  if (p256dhBytes.length !== 65 || p256dhBytes[0] !== 0x04) {
    return { ok: false, error: "p256dh must decode to a 65-byte uncompressed P-256 public key." };
  }
  if (authBytes.length !== 16) {
    return { ok: false, error: "auth must decode to 16 bytes." };
  }
  return { ok: true, value: { userId: s.userId.trim(), endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth } };
}

/** Validate and store a push subscription. Throws Error on invalid input. */
export async function storePushSubscription(db: MuskStore, sub: unknown): Promise<PushSubscriptionRow> {
  const checked = validatePushSubscription(sub);
  if (!checked.ok) throw new Error(checked.error);
  const row: PushSubscriptionRow = {
    endpoint: checked.value.endpoint,
    userId: checked.value.userId,
    p256dh: checked.value.p256dh,
    auth: checked.value.auth,
    createdAt: new Date().toISOString(),
  };
  await db.upsertPushSubscription(row);
  return row;
}

/* ------------------------------------------------------------------ */
/* RFC 8291 aes128gcm encryption                                       */
/* ------------------------------------------------------------------ */

async function hkdfDerive(
  ikm: Uint8Array | ArrayBuffer,
  salt: Uint8Array,
  info: Uint8Array,
  bits: number,
): Promise<ArrayBuffer> {
  const ikmBytes = ikm instanceof Uint8Array ? ikm : new Uint8Array(ikm);
  const key = await crypto.subtle.importKey("raw", ikmBytes as BufferSource, "HKDF", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as BufferSource, info: info as BufferSource }, key, bits);
}

export interface EncryptedPushPayload {
  /** Full wire body: salt || rs || key-length || server public key || ciphertext. */
  body: Uint8Array;
  salt: Uint8Array;
  serverPublicKey: Uint8Array;
}

export async function encryptPushPayload(
  subscription: { p256dh: string; auth: string },
  plaintext: string,
): Promise<EncryptedPushPayload> {
  const uaPublic = base64urlDecode(subscription.p256dh);
  const authSecret = base64urlDecode(subscription.auth);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error("p256dh must decode to a 65-byte uncompressed P-256 public key.");
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const ephemeral = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const serverPublicRaw = await crypto.subtle.exportKey("raw", ephemeral.publicKey);
  const serverPublicKey = new Uint8Array(serverPublicRaw as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey("raw", uaPublic as BufferSource, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const sharedSecret = await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, ephemeral.privateKey, 256);
  // PRK = HKDF-Extract(auth secret, ECDH shared secret).
  const prk = await hkdfDerive(sharedSecret as ArrayBuffer, authSecret, new Uint8Array(0), 256);
  const keyInfo = concat(new TextEncoder().encode("WebPush: info"), new Uint8Array([0]), uaPublic, serverPublicKey);
  const nonceInfo = concat(new TextEncoder().encode("Content-Encoding: nonce"), new Uint8Array([0]), uaPublic, serverPublicKey);
  const cek = await hkdfDerive(prk, salt, keyInfo, 128);
  const nonce = await hkdfDerive(prk, salt, nonceInfo, 96);
  const cekKey = await crypto.subtle.importKey("raw", cek as ArrayBuffer, "AES-GCM", false, ["encrypt"]);
  const plain = concat(new TextEncoder().encode(plaintext), new Uint8Array([0x02]));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce as ArrayBuffer }, cekKey, plain as BufferSource);
  const body = concat(salt, u32be(4096), new Uint8Array([serverPublicKey.length]), serverPublicKey, new Uint8Array(ciphertext as ArrayBuffer));
  return { body, salt, serverPublicKey };
}

/* ------------------------------------------------------------------ */
/* VAPID JWT (ES256)                                                   */
/* ------------------------------------------------------------------ */

function vapidPublicKeyBytes(env: PushEnv): Uint8Array {
  if (env.VAPID_PUBLIC_KEY) {
    const bytes = base64urlDecode(env.VAPID_PUBLIC_KEY);
    if (bytes.length !== 65 || bytes[0] !== 0x04) throw new Error("VAPID_PUBLIC_KEY must decode to a 65-byte uncompressed P-256 public key.");
    return bytes;
  }
  const privateBytes = base64urlDecode(env.VAPID_PRIVATE_KEY as string);
  return deriveP256PublicKey(privateBytes);
}

async function vapidJwt(env: PushEnv, audience: string): Promise<{ token: string; publicKey: string }> {
  const privateBytes = base64urlDecode(env.VAPID_PRIVATE_KEY as string);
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
        exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
        sub: env.VAPID_SUBJECT ?? "mailto:admin@musk.app",
      }),
    ),
  );
  const signingInput = `${header}.${payload}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(signingInput));
  const token = `${signingInput}.${base64urlEncode(new Uint8Array(signature as ArrayBuffer))}`;
  return { token, publicKey: base64urlEncode(publicBytes) };
}

/* ------------------------------------------------------------------ */
/* Delivery                                                            */
/* ------------------------------------------------------------------ */

export async function sendPush(
  env: PushEnv,
  db: MuskStore,
  userId: string | undefined,
  payload: PushPayload,
): Promise<PushSendResult> {
  if (!env.VAPID_PRIVATE_KEY) {
    return { status: 501, error: "Push delivery not configured — set VAPID_PRIVATE_KEY." };
  }
  let subs: PushSubscriptionRow[];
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
  const errors: string[] = [];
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
          "Content-Type": "application/octet-stream",
        },
        body,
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
        errors.push(`${sub.endpoint.slice(0, 60)}: HTTP ${res.status}${detail ? ` — ${detail}` : ""}`);
      }
    } catch (err) {
      failed += 1;
      errors.push(`${sub.endpoint.slice(0, 60)}: ${err instanceof Error ? err.message : "Delivery failed."}`);
    }
  }
  return { ok: failed === 0, sent, failed, errors };
}
