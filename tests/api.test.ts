import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API_BASE_URL, ApiError, __resetHealthCacheForTests, apiUrl, checkApiHealth, request } from '../src/lib/api'

describe('API_BASE_URL / apiUrl', () => {
  it('is empty when VITE_API_URL is unset (demo mode, same-origin requests)', () => {
    expect(API_BASE_URL).toBe('')
  })

  it('joins paths with exactly one slash', () => {
    expect(apiUrl('/health')).toBe('/health')
    expect(apiUrl('health')).toBe('/health')
    expect(apiUrl('/api/v1/push/subscriptions')).toBe('/api/v1/push/subscriptions')
  })
})

describe('request()', () => {
  const realFetch = globalThis.fetch

  afterEach(() => {
    vi.unstubAllGlobals()
    globalThis.fetch = realFetch
  })

  it('throws ApiError with the HTTP status on an error response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404, json: async () => ({ error: 'Not found' }) })),
    )
    await expect(request('/api/posts/nope')).rejects.toMatchObject({ name: 'ApiError', status: 404 })
    try {
      await request('/api/posts/nope')
      expect.unreachable('request should have thrown')
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
      expect((err as ApiError).message).toBe('Not found')
    }
  })

  it('turns a network failure into ApiError with status 0', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('Failed to fetch')
      }),
    )
    await expect(request('/api/feed')).rejects.toMatchObject({ name: 'ApiError', status: 0 })
  })
})

describe('checkApiHealth()', () => {
  const realFetch = globalThis.fetch

  beforeEach(() => {
    __resetHealthCacheForTests()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    globalThis.fetch = realFetch
    __resetHealthCacheForTests()
  })

  it('returns false when the Worker is unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('Failed to fetch')
      }),
    )
    await expect(checkApiHealth()).resolves.toBe(false)
  })

  it('returns false on a non-2xx health response', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 502 })))
    await expect(checkApiHealth()).resolves.toBe(false)
  })

  it('returns true when /health answers 2xx', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200 })))
    await expect(checkApiHealth()).resolves.toBe(true)
  })

  it('caches the result for 60s (a second probe does not refetch)', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(checkApiHealth()).resolves.toBe(true)
    await expect(checkApiHealth()).resolves.toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
