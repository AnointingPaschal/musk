import { describe, expect, it, vi } from 'vitest'
import { getPushSubscription, isPushConfigured, isPushSupported, subscribePush, urlBase64ToUint8Array } from '../src/lib/push'
import { createMemoryStore } from '../worker/src/db'
import {
  base64urlDecode,
  base64urlEncode,
  deriveP256PublicKey,
  encryptPushPayload,
  sendPush,
  storePushSubscription,
  validatePushSubscription,
} from '../worker/src/push'

function toBase64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

describe('urlBase64ToUint8Array', () => {
  it('round-trips arbitrary bytes, including padding edge cases', () => {
    const cases: Uint8Array[] = [
      new Uint8Array([0]),
      new Uint8Array([1, 2]),
      new Uint8Array([1, 2, 3]),
      new Uint8Array([255, 0, 128, 64, 33]),
      new Uint8Array(Array.from({ length: 65 }, (_, i) => (i * 37 + 11) % 256)),
    ]
    for (const bytes of cases) {
      expect(urlBase64ToUint8Array(toBase64Url(bytes))).toEqual(bytes)
    }
  })

  it('decodes the classic VAPID-key shape (65-byte uncompressed point)', () => {
    const bytes = new Uint8Array(65)
    bytes[0] = 4
    for (let i = 1; i < 65; i++) bytes[i] = i
    expect(urlBase64ToUint8Array(toBase64Url(bytes))).toEqual(bytes)
  })
})

describe('subscribePush without a VAPID key', () => {
  it('reports "not configured" instead of failing obscurely', async () => {
    expect(isPushConfigured()).toBe(false)
    await expect(subscribePush()).resolves.toEqual({
      ok: false,
      error: 'Push not configured — VAPID public key is not set.',
    })
  })

  it('does not touch the service worker when push is not configured', async () => {
    // If subscribePush reached PushManager it would throw in jsdom (no
    // service worker); the not-configured guard must return first.
    const res = await subscribePush()
    expect(res.ok).toBe(false)
    expect(res.error).toMatch(/not set/)
  })
})

describe('push support detection', () => {
  it('reports unsupported in this environment and yields no subscription', async () => {
    expect(typeof isPushSupported()).toBe('boolean')
    if (!isPushSupported()) {
      await expect(getPushSubscription()).resolves.toBeNull()
    }
  })
})

/* ------------------------------------------------------------------ */
/* Worker-side push (worker/src/push.ts): validation, storage,        */
/* RFC 8291 encryption round-trip, and sendPush accounting.            */
/* ------------------------------------------------------------------ */

const subtle = globalThis.crypto.subtle

async function makeReceiver() {
  const keyPair = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])
  const rawPublic = new Uint8Array(await subtle.exportKey('raw', keyPair.publicKey))
  const auth = globalThis.crypto.getRandomValues(new Uint8Array(16))
  return {
    keyPair,
    p256dh: base64urlEncode(rawPublic),
    auth: base64urlEncode(auth),
    authBytes: auth,
  }
}

async function hkdf(ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, bits: number): Promise<ArrayBuffer> {
  const key = await subtle.importKey('raw', ikm as BufferSource, 'HKDF', false, ['deriveBits'])
  return subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: salt as BufferSource, info: info as BufferSource },
    key,
    bits,
  )
}

/** Decrypt an aes128gcm wire body with the receiver private key (RFC 8291 inverse). */
async function decryptWithParts(
  body: Uint8Array,
  receiverPrivateKey: CryptoKey,
  authSecret: Uint8Array,
  receiverPublic: Uint8Array,
): Promise<string> {
  const salt = body.slice(0, 16)
  const keyLen = body[20] as number
  const serverPublic = body.slice(21, 21 + keyLen)
  const ciphertext = body.slice(21 + keyLen)
  const serverKey = await subtle.importKey('raw', serverPublic as BufferSource, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const shared = await subtle.deriveBits({ name: 'ECDH', public: serverKey }, receiverPrivateKey, 256)
  const prk = await hkdf(new Uint8Array(shared), authSecret, new Uint8Array(0), 256)
  const enc = new TextEncoder()
  const concat = (...parts: Uint8Array[]) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
    let o = 0
    for (const p of parts) {
      out.set(p, o)
      o += p.length
    }
    return out
  }
  const keyInfo = concat(enc.encode('WebPush: info'), new Uint8Array([0]), receiverPublic, serverPublic)
  const nonceInfo = concat(enc.encode('Content-Encoding: nonce'), new Uint8Array([0]), receiverPublic, serverPublic)
  const cek = await hkdf(new Uint8Array(prk), salt, keyInfo, 128)
  const nonce = await hkdf(new Uint8Array(prk), salt, nonceInfo, 96)
  const cekKey = await subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt'])
  const plain = await subtle.decrypt({ name: 'AES-GCM', iv: nonce }, cekKey, ciphertext as BufferSource)
  const bytes = new Uint8Array(plain)
  // aes128gcm pads the plaintext with a 0x02 delimiter as the last byte.
  expect(bytes[bytes.length - 1]).toBe(0x02)
  return new TextDecoder().decode(bytes.slice(0, -1))
}

describe('validatePushSubscription (worker)', () => {
  const valid = {
    userId: 'u-1',
    endpoint: 'https://fcm.googleapis.com/fcm/send/abc123',
    p256dh: base64urlEncode(new Uint8Array([4, ...new Array(64).fill(1)])),
    auth: base64urlEncode(new Uint8Array(16).fill(2)),
  }

  it('accepts a well-formed subscription', () => {
    expect(validatePushSubscription(valid).ok).toBe(true)
  })

  it('rejects a non-https endpoint', () => {
    const res = validatePushSubscription({ ...valid, endpoint: 'http://example.com/push' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/https/)
  })

  it('rejects a malformed endpoint', () => {
    expect(validatePushSubscription({ ...valid, endpoint: 'not a url' }).ok).toBe(false)
  })

  it('rejects a p256dh that is not a 65-byte key', () => {
    const res = validatePushSubscription({ ...valid, p256dh: base64urlEncode(new Uint8Array(32).fill(1)) })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/p256dh/)
  })

  it('rejects an auth secret that is not 16 bytes', () => {
    const res = validatePushSubscription({ ...valid, auth: base64urlEncode(new Uint8Array(8).fill(1)) })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/auth/)
  })

  it('rejects non-base64url keys and non-objects', () => {
    expect(validatePushSubscription({ ...valid, p256dh: '!!!not-base64!!!' }).ok).toBe(false)
    expect(validatePushSubscription(null).ok).toBe(false)
    expect(validatePushSubscription('x').ok).toBe(false)
  })
})

describe('storePushSubscription (worker)', () => {
  it('stores and lists a subscription in the memory store', async () => {
    const db = createMemoryStore()
    await db.ensure()
    const receiver = await makeReceiver()
    await storePushSubscription(db, {
      userId: 'u-store',
      endpoint: 'https://example.push/sub-1',
      p256dh: receiver.p256dh,
      auth: receiver.auth,
    })
    const subs = await db.listPushSubscriptions('u-store')
    expect(subs).toHaveLength(1)
    expect(subs[0]?.endpoint).toBe('https://example.push/sub-1')
    // Re-storing the same endpoint replaces it instead of duplicating.
    await storePushSubscription(db, {
      userId: 'u-store',
      endpoint: 'https://example.push/sub-1',
      p256dh: receiver.p256dh,
      auth: receiver.auth,
    })
    expect(await db.listPushSubscriptions('u-store')).toHaveLength(1)
  })

  it('throws on an invalid subscription', async () => {
    const db = createMemoryStore()
    await expect(
      storePushSubscription(db, { userId: 'u-store', endpoint: 'http://x', p256dh: 'aa', auth: 'bb' }),
    ).rejects.toThrow(/https/)
  })
})

describe('encryptPushPayload round-trip', () => {
  it('encrypts so the receiver can decrypt the exact plaintext', async () => {
    const receiver = await makeReceiver()
    const receiverPublic = base64urlDecode(receiver.p256dh)
    const plaintext = JSON.stringify({ title: 'Hello', body: 'MUSK push works' })
    const { body } = await encryptPushPayload({ p256dh: receiver.p256dh, auth: receiver.auth }, plaintext)
    expect(body.length).toBeGreaterThan(16 + 4 + 1 + 65)
    expect(body[20]).toBe(65) // server public key length byte
    const decrypted = await decryptWithParts(body, receiver.keyPair.privateKey, receiver.authBytes, receiverPublic)
    expect(decrypted).toBe(plaintext)
  })
})

describe('deriveP256PublicKey', () => {
  it('derives the same public key as WebCrypto for a generated private key', async () => {
    const keyPair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
    const jwk = await subtle.exportKey('jwk', keyPair.privateKey)
    const expected = new Uint8Array(await subtle.exportKey('raw', keyPair.publicKey))
    const derived = deriveP256PublicKey(base64urlDecode(jwk.d as string))
    expect(derived).toEqual(expected)
  })
})

describe('sendPush (worker)', () => {
  it('returns 501 when VAPID_PRIVATE_KEY is absent and sends nothing', async () => {
    const db = createMemoryStore()
    await db.ensure()
    const result = await sendPush({}, db, 'u-1', { title: 'Hi', body: 'there' })
    expect(result.status).toBe(501)
    expect(result.error).toMatch(/VAPID_PRIVATE_KEY/)
  })

  it('reports zero sent with no subscriptions and never claims a delivery', async () => {
    const vapid = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])
    const jwk = await subtle.exportKey('jwk', vapid.privateKey)
    const db = createMemoryStore()
    await db.ensure()
    const result = await sendPush({ VAPID_PRIVATE_KEY: jwk.d as string }, db, 'nobody', {
      title: 'Hi',
      body: 'there',
    })
    expect(result.sent).toBe(0)
    expect(result.failed).toBe(0)
    expect(result.errors?.length).toBeGreaterThan(0)
  })

  it('delivers to a stored subscription and counts a 201 as sent', async () => {
    const vapid = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])
    const vapidJwk = await subtle.exportKey('jwk', vapid.privateKey)
    const receiver = await makeReceiver()
    const db = createMemoryStore()
    await db.ensure()
    await storePushSubscription(db, {
      userId: 'u-deliver',
      endpoint: 'https://push.example.com/sub-1',
      p256dh: receiver.p256dh,
      auth: receiver.auth,
    })
    const fetchMock = vi.fn(async () => ({ status: 201, text: async () => '' }))
    vi.stubGlobal('fetch', fetchMock)
    try {
      const result = await sendPush({ VAPID_PRIVATE_KEY: vapidJwk.d as string }, db, 'u-deliver', {
        title: 'Hi',
        body: 'there',
      })
      expect(result.sent).toBe(1)
      expect(result.failed).toBe(0)
      expect(result.ok).toBe(true)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>
      expect(headers['Content-Encoding']).toBe('aes128gcm')
      expect(headers.Authorization).toMatch(/^vapid t=/)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('counts a failed endpoint as failed, not sent', async () => {
    const vapid = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])
    const vapidJwk = await subtle.exportKey('jwk', vapid.privateKey)
    const receiver = await makeReceiver()
    const db = createMemoryStore()
    await db.ensure()
    await storePushSubscription(db, {
      userId: 'u-gone',
      endpoint: 'https://push.example.com/gone',
      p256dh: receiver.p256dh,
      auth: receiver.auth,
    })
    vi.stubGlobal('fetch', vi.fn(async () => ({ status: 410, text: async () => 'Gone' })))
    try {
      const result = await sendPush({ VAPID_PRIVATE_KEY: vapidJwk.d as string }, db, 'u-gone', {
        title: 'Hi',
        body: 'there',
      })
      expect(result.sent).toBe(0)
      expect(result.failed).toBe(1)
      expect(result.ok).toBe(false)
      expect(result.errors?.[0]).toMatch(/410/)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
