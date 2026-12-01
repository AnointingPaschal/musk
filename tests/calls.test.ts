import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  PEER_ID_KEY,
  adHocGroupRoomCode,
  buildAnswerMessage,
  buildIceMessage,
  buildJoinMessage,
  buildLeaveMessage,
  buildOfferMessage,
  callRoomCode,
  createAnswer,
  createOffer,
  createPeerConnection,
  generatePeerId,
  getPeerId,
  groupCallRoomCode,
  isValidAnswerMessage,
  isValidIceMessage,
  isValidOfferMessage,
  isValidPeerId,
  isValidSignallingMessage,
  parseServerMessage,
  signallingUrl,
} from '../src/lib/calls'

describe('signallingUrl', () => {
  it('derives wss from an https API base', () => {
    expect(signallingUrl('https://worker.example.com', 'call-u-a-u-b')).toBe(
      'wss://worker.example.com/api/live/call-u-a-u-b/ws',
    )
  })

  it('derives ws from an http API base and strips trailing slashes', () => {
    expect(signallingUrl('http://localhost:8787///', 'call-a-b')).toBe(
      'ws://localhost:8787/api/live/call-a-b/ws',
    )
  })

  it('falls back to the same origin when VITE_API_URL is unset', () => {
    const expected = `ws://${window.location.host}/api/live/call-a-b/ws`
    expect(signallingUrl(undefined, 'call-a-b')).toBe(expected)
    expect(signallingUrl('', 'call-a-b')).toBe(expected)
  })

  it('URL-encodes the room code', () => {
    expect(signallingUrl('https://w.example.com', 'call-a b')).toBe(
      'wss://w.example.com/api/live/call-a%20b/ws',
    )
  })
})

describe('room codes', () => {
  it('computes the same 1:1 room from either side (sorted ids)', () => {
    expect(callRoomCode('u-b', 'u-a')).toBe('call-u-a-u-b')
    expect(callRoomCode('u-a', 'u-b')).toBe('call-u-a-u-b')
    expect(callRoomCode('u-a', 'u-a')).toBe('call-u-a-u-a')
  })

  it('formats group rooms as call-group-<conversationId>', () => {
    expect(groupCallRoomCode('conv-9')).toBe('call-group-conv-9')
  })

  it('derives the same ad-hoc group room regardless of pick order', () => {
    expect(adHocGroupRoomCode(['u-c', 'u-a', 'u-b'])).toBe('call-group-u-a-u-b-u-c')
    expect(adHocGroupRoomCode(['u-b', 'u-a', 'u-c'])).toBe('call-group-u-a-u-b-u-c')
  })
})

describe('peerId', () => {
  it('generates peer-<16 hex chars> ids', () => {
    expect(generatePeerId()).toMatch(/^peer-[0-9a-f]{16}$/)
    expect(generatePeerId()).not.toBe(generatePeerId())
  })

  it('validates the peer id format', () => {
    expect(isValidPeerId('peer-0123456789abcdef')).toBe(true)
    expect(isValidPeerId('peer-0123456789abcde')).toBe(false) // 15 chars
    expect(isValidPeerId('peer-0123456789abcdeg')).toBe(false) // non-hex
    expect(isValidPeerId('user-0123456789abcdef')).toBe(false)
    expect(isValidPeerId(undefined)).toBe(false)
  })

  it('is stable per device: getPeerId returns the stored id', () => {
    sessionStorage.removeItem(PEER_ID_KEY)
    const first = getPeerId()
    expect(first).toMatch(/^peer-[0-9a-f]{16}$/)
    expect(getPeerId()).toBe(first)
    expect(sessionStorage.getItem(PEER_ID_KEY)).toBe(first)
  })
})

describe('offer/answer/ICE message shapes', () => {
  it('builds valid offer and answer frames', () => {
    const offer = buildOfferMessage('peer-b', 'peer-a', 'v=0 fake-offer')
    expect(offer).toEqual({ type: 'offer', to: 'peer-b', from: 'peer-a', sdp: 'v=0 fake-offer' })
    expect(isValidOfferMessage(offer)).toBe(true)
    const answer = buildAnswerMessage('peer-a', 'peer-b', 'v=0 fake-answer')
    expect(answer).toEqual({ type: 'answer', to: 'peer-a', from: 'peer-b', sdp: 'v=0 fake-answer' })
    expect(isValidAnswerMessage(answer)).toBe(true)
  })

  it('rejects offer/answer frames with missing or non-string fields', () => {
    expect(isValidOfferMessage({ type: 'offer', to: 'b', from: 'a' })).toBe(false)
    expect(isValidOfferMessage({ type: 'offer', to: 'b', from: 'a', sdp: 42 })).toBe(false)
    expect(isValidOfferMessage({ type: 'offer', to: '', from: 'a', sdp: 'x' })).toBe(false)
    expect(isValidOfferMessage({ type: 'answer', to: 'b', from: 'a', sdp: 'x' })).toBe(false)
    expect(isValidAnswerMessage({ type: 'answer', to: 'b', from: 'a', sdp: '' })).toBe(false)
    expect(isValidAnswerMessage({ type: 'offer', to: 'b', from: 'a', sdp: 'x' })).toBe(false)
  })

  it('builds and validates ICE-candidate frames', () => {
    const ice = buildIceMessage('peer-b', 'peer-a', { candidate: 'candidate:1 1 udp 1 1.2.3.4 9 typ host' })
    expect(isValidIceMessage(ice)).toBe(true)
    expect(isValidIceMessage({ type: 'ice-candidate', to: 'b', from: 'a', candidate: {} })).toBe(false)
    expect(isValidIceMessage({ type: 'ice-candidate', to: 'b', from: 'a' })).toBe(false)
  })

  it('validates join/leave/ping frames and rejects unknown types', () => {
    expect(isValidSignallingMessage(buildJoinMessage('peer-a', 'Ada'))).toBe(true)
    expect(isValidSignallingMessage(buildLeaveMessage('peer-a'))).toBe(true)
    expect(isValidSignallingMessage({ type: 'ping' })).toBe(true)
    expect(isValidSignallingMessage({ type: 'pong' })).toBe(true)
    expect(isValidSignallingMessage({ type: 'teleport', to: 'b' })).toBe(false)
    expect(isValidSignallingMessage('not-json')).toBe(false)
    expect(isValidSignallingMessage(null)).toBe(false)
  })

  it('parses server joined/presence frames, with or without a peers list', () => {
    const joined = parseServerMessage(
      JSON.stringify({
        type: 'joined',
        room: 'call-u-a-u-b',
        connections: 2,
        peers: [{ peerId: 'peer-0123456789abcdef', name: 'Ada' }],
      }),
    )
    expect(joined?.type).toBe('joined')
    if (joined?.type === 'joined') expect(joined.peers).toHaveLength(1)
    // Older Worker builds send no peers list — still a valid frame.
    const legacy = parseServerMessage(
      JSON.stringify({ type: 'joined', room: 'call-u-a-u-b', connections: 1, at: '2026-12-01T00:00:00.000Z' }),
    )
    expect(legacy?.type).toBe('joined')
    expect(parseServerMessage('{"type":')).toBeNull()
    expect(parseServerMessage(JSON.stringify({ type: 'error', error: 'boom' }))?.type).toBe('error')
  })
})

describe('createPeerConnection (fake RTCPeerConnection — no real media)', () => {
  class FakePC {
    static lastInstance: FakePC | null = null
    iceServers: RTCIceServer[]
    connectionState: RTCPeerConnectionState = 'new'
    iceConnectionState: RTCIceConnectionState = 'new'
    signalingState: RTCSignalingState = 'stable'
    ontrack: ((event: RTCTrackEvent) => void) | null = null
    onicecandidate: ((event: RTCPeerConnectionIceEvent) => void) | null = null
    onconnectionstatechange: (() => void) | null = null
    oniceconnectionstatechange: (() => void) | null = null
    addedTracks: MediaStreamTrack[] = []
    localDescription: RTCSessionDescriptionInit | null = null
    remoteDescription: RTCSessionDescriptionInit | null = null

    constructor(config?: RTCConfiguration) {
      this.iceServers = config?.iceServers ?? []
      FakePC.lastInstance = this
    }

    addTrack(track: MediaStreamTrack) {
      this.addedTracks.push(track)
      return {} as RTCRtpSender
    }

    async createOffer() {
      return { type: 'offer', sdp: 'v=0 fake-offer' } as RTCSessionDescriptionInit
    }

    async createAnswer() {
      return { type: 'answer', sdp: 'v=0 fake-answer' } as RTCSessionDescriptionInit
    }

    async setLocalDescription(desc: RTCSessionDescriptionInit) {
      this.localDescription = desc
    }

    async setRemoteDescription(desc: RTCSessionDescriptionInit) {
      this.remoteDescription = desc
    }

    async addIceCandidate() {
      return undefined
    }

    close() {
      this.connectionState = 'closed'
    }
  }

  const RealPC = globalThis.RTCPeerConnection

  afterEach(() => {
    if (RealPC === undefined) delete (globalThis as Record<string, unknown>).RTCPeerConnection
    else globalThis.RTCPeerConnection = RealPC
    FakePC.lastInstance = null
  })

  it('uses STUN only (no TURN) and wires ontrack / ICE / state callbacks', () => {
    globalThis.RTCPeerConnection = FakePC as unknown as typeof RTCPeerConnection
    const onRemoteStream = vi.fn()
    const onIceCandidate = vi.fn()
    const onConnectionState = vi.fn()
    const pc = createPeerConnection({ onRemoteStream, onIceCandidate, onConnectionState })
    expect((pc as unknown as FakePC).iceServers).toEqual([{ urls: 'stun:stun.l.google.com:19302' }])

    const fake = FakePC.lastInstance as unknown as FakePC
    const stream = {} as MediaStream
    fake.ontrack?.({ streams: [stream] } as RTCTrackEvent)
    expect(onRemoteStream).toHaveBeenCalledWith(stream)

    const candidate = { candidate: 'candidate:1' } as RTCIceCandidate
    fake.onicecandidate?.({ candidate } as RTCPeerConnectionIceEvent)
    expect(onIceCandidate).toHaveBeenCalledWith(candidate)
    fake.onicecandidate?.({ candidate: null } as RTCPeerConnectionIceEvent)
    expect(onIceCandidate).toHaveBeenCalledTimes(1) // null candidate (end-of-candidates) is ignored

    fake.connectionState = 'connected'
    fake.iceConnectionState = 'connected'
    fake.onconnectionstatechange?.()
    expect(onConnectionState).toHaveBeenCalledWith('connected', 'connected')
  })

  it('createOffer / createAnswer round-trip SDP through the fake PC', async () => {
    globalThis.RTCPeerConnection = FakePC as unknown as typeof RTCPeerConnection
    const pc = createPeerConnection({ onRemoteStream: () => {}, onIceCandidate: () => {}, onConnectionState: () => {} })
    await expect(createOffer(pc)).resolves.toBe('v=0 fake-offer')
    await expect(createAnswer(pc, 'v=0 remote-offer')).resolves.toBe('v=0 fake-answer')
    const fake = FakePC.lastInstance as unknown as FakePC
    expect(fake.remoteDescription).toEqual({ type: 'offer', sdp: 'v=0 remote-offer' })
    expect(fake.localDescription).toEqual({ type: 'answer', sdp: 'v=0 fake-answer' })
  })

  it('throws a clear error when WebRTC is unavailable', () => {
    delete (globalThis as Record<string, unknown>).RTCPeerConnection
    expect(() =>
      createPeerConnection({ onRemoteStream: () => {}, onIceCandidate: () => {}, onConnectionState: () => {} }),
    ).toThrow('WebRTC is not supported in this browser.')
  })
})
