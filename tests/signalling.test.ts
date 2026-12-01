import { describe, expect, it } from 'vitest'
import { validateSignallingMessage } from '../worker/src/signalling'

describe('validateSignallingMessage', () => {
  it('accepts a valid join', () => {
    expect(validateSignallingMessage({ type: 'join', peerId: 'peer-1', name: 'Maya' })).toEqual({
      ok: true,
      type: 'join',
    })
  })

  it('rejects a join with a bad peerId', () => {
    const res = validateSignallingMessage({ type: 'join', peerId: 'bad id!', name: 'Maya' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/peerId/)
  })

  it('rejects a join with an empty name', () => {
    const res = validateSignallingMessage({ type: 'join', peerId: 'peer-1', name: '' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/name/)
  })

  it('rejects a join with a peerId over 128 chars', () => {
    const res = validateSignallingMessage({ type: 'join', peerId: 'a'.repeat(129), name: 'Maya' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/peerId/)
  })

  it('accepts valid offer and answer messages', () => {
    const sdp = 'v=0\r\no=- 1 1 IN IP4 127.0.0.1'
    expect(validateSignallingMessage({ type: 'offer', to: 'peer-2', from: 'peer-1', sdp })).toEqual({
      ok: true,
      type: 'offer',
    })
    expect(validateSignallingMessage({ type: 'answer', to: 'peer-1', from: 'peer-2', sdp })).toEqual({
      ok: true,
      type: 'answer',
    })
  })

  it('rejects offer/answer with an empty sdp', () => {
    const res = validateSignallingMessage({ type: 'offer', to: 'peer-2', from: 'peer-1', sdp: '' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/sdp/)
  })

  it('rejects offer/answer with an sdp over 20000 chars', () => {
    const res = validateSignallingMessage({ type: 'offer', to: 'peer-2', from: 'peer-1', sdp: 'x'.repeat(20001) })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/sdp/)
  })

  it('rejects offer/answer with a missing recipient', () => {
    const res = validateSignallingMessage({ type: 'answer', from: 'peer-2', sdp: 'v=0' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/to/)
  })

  it('accepts a valid ice-candidate', () => {
    expect(
      validateSignallingMessage({
        type: 'ice-candidate',
        to: 'peer-2',
        from: 'peer-1',
        candidate: { candidate: 'candidate:1 1 udp 1 127.0.0.1 9 typ host' },
      }),
    ).toEqual({ ok: true, type: 'ice-candidate' })
  })

  it('rejects an ice-candidate whose candidate is not an object', () => {
    const res = validateSignallingMessage({ type: 'ice-candidate', to: 'peer-2', from: 'peer-1', candidate: 'nope' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/candidate/)
  })

  it('accepts a valid leave', () => {
    expect(validateSignallingMessage({ type: 'leave', peerId: 'peer-1' })).toEqual({ ok: true, type: 'leave' })
  })

  it('rejects a leave with a bad peerId', () => {
    const res = validateSignallingMessage({ type: 'leave', peerId: 'peer 1' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/peerId/)
  })

  it('accepts a valid chat message and ping', () => {
    expect(validateSignallingMessage({ type: 'message', text: 'hello room' })).toEqual({ ok: true, type: 'message' })
    expect(validateSignallingMessage({ type: 'ping' })).toEqual({ ok: true, type: 'ping' })
  })

  it('rejects an empty or over-long chat message', () => {
    expect(validateSignallingMessage({ type: 'message', text: '   ' }).ok).toBe(false)
    expect(validateSignallingMessage({ type: 'message', text: 'x'.repeat(5001) }).ok).toBe(false)
  })

  it('rejects unknown types with a specific error', () => {
    const res = validateSignallingMessage({ type: 'teleport', peerId: 'peer-1' })
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error).toMatch(/teleport/)
  })

  it('rejects non-objects, arrays, and messages without a type', () => {
    expect(validateSignallingMessage('join').ok).toBe(false)
    expect(validateSignallingMessage(null).ok).toBe(false)
    expect(validateSignallingMessage(['join']).ok).toBe(false)
    expect(validateSignallingMessage({ peerId: 'peer-1' }).ok).toBe(false)
  })
})
