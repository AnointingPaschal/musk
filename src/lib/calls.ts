/**
 * MUSK real calls — WebRTC peer connection + signalling helpers.
 *
 * SIGNALLING PROTOCOL (contract with the Worker):
 *   WebSocket URL = wsBase + `/api/live/:room/ws`, where wsBase is derived
 *   from VITE_API_URL (http -> ws, https -> wss) or same-origin
 *   (location.protocol ws/wss + location.host) when VITE_API_URL is unset.
 *
 *   Client -> server JSON frames:
 *     {type:'join', peerId, name} | {type:'offer', to, from, sdp}
 *     | {type:'answer', to, from, sdp}
 *     | {type:'ice-candidate', to, from, candidate}
 *     | {type:'leave', peerId} | {type:'message', text} | {type:'ping'}
 *   Server -> client:
 *     {type:'joined', room, connections, peers:[{peerId,name}]}
 *     | {type:'presence', room, connections, peers}
 *     | {type:'offer'|'answer', from, sdp}
 *     | {type:'ice-candidate', from, candidate}
 *     | {type:'message', room, text, at} | {type:'pong'} | {type:'error', error}
 *
 * NOTE: the message types here mirror worker/src/signalling.ts (which now
 * exists and validates the same frames server-side in the Durable Object);
 * (the Worker side is landing in parallel). The message types below mirror
 * that contract exactly; once worker/src/signalling.ts exists, these types
 * should be imported from it instead of duplicated here — do not let the
 * two definitions drift.
 *
 * MEDIA LIMITATION (honest): only a public STUN server is configured
 * (stun:stun.l.google.com:19302). There is NO TURN server, so calls may
 * fail behind strict symmetric NATs / restrictive corporate networks,
 * where both peers need a relay. That is a deployment gap, not a bug in
 * the call UI: the UI reports the real RTCPeerConnection state.
 */

/* ------------------------------------------------------------------ */
/* Protocol message shapes (mirror worker/src/signalling.ts)           */
/* ------------------------------------------------------------------ */

export interface SignallingPeer {
  peerId: string
  name: string
}

export type ClientMessage =
  | { type: 'join'; peerId: string; name: string }
  | { type: 'offer'; to: string; from: string; sdp: string }
  | { type: 'answer'; to: string; from: string; sdp: string }
  | { type: 'ice-candidate'; to: string; from: string; candidate: RTCIceCandidateInit }
  | { type: 'leave'; peerId: string }
  | { type: 'message'; text: string }
  | { type: 'ping' }

export type ServerMessage =
  | { type: 'joined'; room: string; connections: number; peers?: SignallingPeer[] }
  | { type: 'presence'; room: string; connections: number; peers?: SignallingPeer[] }
  | { type: 'offer'; from: string; sdp: string }
  | { type: 'answer'; from: string; sdp: string }
  | { type: 'ice-candidate'; from: string; candidate: RTCIceCandidateInit }
  | { type: 'message'; room: string; text: string; at: string }
  | { type: 'pong' }
  | { type: 'error'; error: string }

/* ------------------------------------------------------------------ */
/* Peer id — stable per device, stored in sessionStorage               */
/* ------------------------------------------------------------------ */

export const PEER_ID_KEY = 'musk:peer-id'

function randomHexChars(length: number): string {
  const bytes = new Uint8Array(Math.ceil(length / 2))
  const cryptoObj = globalThis.crypto
  if (cryptoObj?.getRandomValues) {
    cryptoObj.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').slice(0, length)
}

export function generatePeerId(): string {
  return `peer-${randomHexChars(16)}`
}

export function isValidPeerId(value: unknown): value is string {
  return typeof value === 'string' && /^peer-[0-9a-f]{16}$/.test(value)
}

/** Returns the stable per-device peer id, generating and storing it once. */
export function getPeerId(): string {
  try {
    const existing = sessionStorage.getItem(PEER_ID_KEY)
    if (isValidPeerId(existing)) return existing
    const id = generatePeerId()
    sessionStorage.setItem(PEER_ID_KEY, id)
    return id
  } catch {
    // Storage unavailable (private mode, tests without sessionStorage):
    // fall back to a fresh id each call rather than crashing.
    return generatePeerId()
  }
}

/* ------------------------------------------------------------------ */
/* Room codes                                                          */
/* ------------------------------------------------------------------ */

/**
 * 1:1 call room. Both user ids are sorted alphabetically so both sides
 * compute the identical room code regardless of who dialled.
 */
export function callRoomCode(userIdA: string, userIdB: string): string {
  const [a, b] = [userIdA, userIdB].sort()
  return `call-${a}-${b}`
}

/** Group call room for a conversation id. */
export function groupCallRoomCode(conversationId: string): string {
  return `call-group-${conversationId}`
}

/**
 * Ad-hoc group room when there is no conversation id (group picked from
 * the Calls page / Chat deep-link groupIds): a deterministic id built from
 * the sorted participant user ids, so every side that picks the same
 * people computes the same room.
 */
export function adHocGroupRoomCode(participantUserIds: string[]): string {
  return `call-group-${[...participantUserIds].sort().join('-')}`
}

/* ------------------------------------------------------------------ */
/* Signalling URL                                                      */
/* ------------------------------------------------------------------ */

/**
 * Derives the signalling WebSocket URL for a room.
 * - apiBase set: http -> ws, https -> wss, trailing slashes stripped.
 * - apiBase unset/empty: same-origin (location.protocol ws/wss + host).
 */
export function signallingUrl(apiBase: string | undefined, room: string): string {
  const path = `/api/live/${encodeURIComponent(room)}/ws`
  const base = (apiBase ?? '').replace(/\/+$/, '')
  if (base) {
    const wsBase = base.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')
    return `${wsBase}${path}`
  }
  if (typeof globalThis.location !== 'undefined' && globalThis.location?.host) {
    const protocol = globalThis.location.protocol === 'https:' ? 'wss:' : 'ws:'
    return `${protocol}//${globalThis.location.host}${path}`
  }
  return `ws://localhost${path}`
}

/* ------------------------------------------------------------------ */
/* Message builders + validation                                       */
/* ------------------------------------------------------------------ */

export function buildJoinMessage(peerId: string, name: string): ClientMessage {
  return { type: 'join', peerId, name }
}

export function buildOfferMessage(to: string, from: string, sdp: string): ClientMessage {
  return { type: 'offer', to, from, sdp }
}

export function buildAnswerMessage(to: string, from: string, sdp: string): ClientMessage {
  return { type: 'answer', to, from, sdp }
}

export function buildIceMessage(
  to: string,
  from: string,
  candidate: RTCIceCandidateInit,
): ClientMessage {
  return { type: 'ice-candidate', to, from, candidate }
}

export function buildLeaveMessage(peerId: string): ClientMessage {
  return { type: 'leave', peerId }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

/** Validates an offer frame: {type:'offer', to, from, sdp} all strings. */
export function isValidOfferMessage(value: unknown): value is Extract<ClientMessage, { type: 'offer' }> {
  return (
    isRecord(value) &&
    value.type === 'offer' &&
    isNonEmptyString(value.to) &&
    isNonEmptyString(value.from) &&
    isNonEmptyString(value.sdp)
  )
}

/** Validates an answer frame: {type:'answer', to, from, sdp} all strings. */
export function isValidAnswerMessage(value: unknown): value is Extract<ClientMessage, { type: 'answer' }> {
  return (
    isRecord(value) &&
    value.type === 'answer' &&
    isNonEmptyString(value.to) &&
    isNonEmptyString(value.from) &&
    isNonEmptyString(value.sdp)
  )
}

/** Validates an ICE-candidate frame: {type:'ice-candidate', to, from, candidate}. */
export function isValidIceMessage(
  value: unknown,
): value is Extract<ClientMessage, { type: 'ice-candidate' }> {
  return (
    isRecord(value) &&
    value.type === 'ice-candidate' &&
    isNonEmptyString(value.to) &&
    isNonEmptyString(value.from) &&
    isRecord(value.candidate) &&
    typeof value.candidate.candidate === 'string'
  )
}

/** Validates any known signalling frame (client- or server-side shape). */
export function isValidSignallingMessage(value: unknown): value is ClientMessage | ServerMessage {
  if (!isRecord(value) || typeof value.type !== 'string') return false
  switch (value.type) {
    case 'join':
      return isNonEmptyString(value.peerId) && isNonEmptyString(value.name)
    case 'offer':
      return isValidOfferMessage(value)
    case 'answer':
      return isValidAnswerMessage(value)
    case 'ice-candidate':
      return isValidIceMessage(value)
    case 'leave':
      return isNonEmptyString(value.peerId)
    case 'message':
      return isNonEmptyString(value.text)
    case 'ping':
    case 'pong':
      return true
    case 'joined':
    case 'presence':
      // `peers` is part of the contract, but older Worker builds send no
      // peers list — accept those frames too and treat peers as empty.
      return (
        isNonEmptyString(value.room) &&
        typeof value.connections === 'number' &&
        (value.peers === undefined ||
          (Array.isArray(value.peers) &&
            value.peers.every(
              (p) => isRecord(p) && isNonEmptyString(p.peerId) && isNonEmptyString(p.name),
            )))
      )
    case 'error':
      return isNonEmptyString(value.error)
    default:
      return false
  }
}

/** Parses one incoming WebSocket frame; returns null for anything invalid. */
export function parseServerMessage(data: unknown): ServerMessage | null {
  if (typeof data !== 'string') return null
  let parsed: unknown
  try {
    parsed = JSON.parse(data)
  } catch {
    return null
  }
  return isValidSignallingMessage(parsed) ? (parsed as ServerMessage) : null
}

/* ------------------------------------------------------------------ */
/* RTCPeerConnection                                                   */
/* ------------------------------------------------------------------ */

export interface PeerConnectionCallbacks {
  onRemoteStream: (stream: MediaStream) => void
  onIceCandidate: (candidate: RTCIceCandidate) => void
  onConnectionState: (connectionState: RTCPeerConnectionState, iceState: RTCIceConnectionState) => void
}

/**
 * Creates a peer connection with STUN only (no TURN — see the limitation
 * note at the top of this file). Wires ontrack / onicecandidate /
 * onconnectionstatechange to the supplied callbacks.
 */
export function createPeerConnection(callbacks: PeerConnectionCallbacks): RTCPeerConnection {
  const RTCPeerConnectionCtor = globalThis.RTCPeerConnection
  if (typeof RTCPeerConnectionCtor === 'undefined') {
    throw new Error('WebRTC is not supported in this browser.')
  }
  const pc = new RTCPeerConnectionCtor({
    // STUN only — no TURN server is deployed yet, so calls may fail
    // behind strict symmetric NATs (see the module header).
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  })
  pc.ontrack = (event) => {
    const stream = event.streams?.[0]
    if (stream) callbacks.onRemoteStream(stream)
  }
  pc.onicecandidate = (event) => {
    if (event.candidate) callbacks.onIceCandidate(event.candidate)
  }
  const reportState = () => callbacks.onConnectionState(pc.connectionState, pc.iceConnectionState)
  pc.onconnectionstatechange = reportState
  pc.oniceconnectionstatechange = reportState
  return pc
}

/** Creates an offer and sets it as the local description. Returns the SDP. */
export async function createOffer(pc: RTCPeerConnection): Promise<string> {
  const offer = await pc.createOffer()
  await pc.setLocalDescription(offer)
  return offer.sdp ?? ''
}

/**
 * Applies a remote offer and creates an answer, setting it as the local
 * description. Returns the answer SDP.
 */
export async function createAnswer(pc: RTCPeerConnection, offerSdp: string): Promise<string> {
  await pc.setRemoteDescription({ type: 'offer', sdp: offerSdp })
  const answer = await pc.createAnswer()
  await pc.setLocalDescription(answer)
  return answer.sdp ?? ''
}
