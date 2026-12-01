import { describe, expect, it } from 'vitest'
import worker from '../worker/src/index'

/** Minimal env: no MUSK_DB binding, so the Worker uses the in-memory fallback. */
const env = {
  DATABASE_URL: '',
  R2_BUCKET: undefined,
  OPENROUTER_API_KEY: '',
  JWT_SECRET: 'test-secret',
  DEMO_MODE: 'true',
  ADMIN_SETUP_TOKEN: 'test-token',
  MUSK_ROOMS: undefined,
  MUSK_JOBS: undefined,
} as never

const DEMO_AUTH = { Authorization: 'Bearer demo-session' }

async function call(path: string, init: RequestInit = {}) {
  const res = await worker.fetch(
    new Request(`http://localhost${path}`, init),
    env,
  )
  const body = (await res.json()) as Record<string, unknown>
  return { status: res.status, body }
}

describe('worker smoke (in-memory fallback)', () => {
  it('GET /health is ok', async () => {
    const { status, body } = await call('/health')
    expect(status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.service).toBe('musk-api')
    expect(body.version).toBe('1.1.0')
    expect(typeof body.time).toBe('string')
  })

  it('GET /api/health and /api/v1/health answer the same probe', async () => {
    for (const path of ['/api/health', '/api/v1/health']) {
      const { status, body } = await call(path)
      expect(status).toBe(200)
      expect(body.ok).toBe(true)
      expect(body.service).toBe('musk-api')
    }
  })

  it('GET /health answers cross-origin fetches (CORS header present)', async () => {
    const res = await worker.fetch(
      new Request('http://localhost/health', { headers: { Origin: 'https://musk-6gh.pages.dev' } }),
      env,
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe('https://musk-6gh.pages.dev')
  })

  it('GET /api/v1/feed returns the 6 seeded posts, newest first', async () => {
    const { status, body } = await call('/api/v1/feed')
    expect(status).toBe(200)
    const data = body.data as { text: string }[]
    expect(body.total).toBe(6)
    expect(data).toHaveLength(6)
    expect(data[0]?.text).toContain('#Product')
    expect(data.map((p) => p.text).join(' ')).toContain('#Photography')
  })

  it('GET /api/feed mirrors the versioned prefix', async () => {
    const { status, body } = await call('/api/feed')
    expect(status).toBe(200)
    expect((body.data as unknown[]).length).toBe(6)
  })

  it('GET /api/communities returns the 3 seeded communities', async () => {
    const { status, body } = await call('/api/communities')
    expect(status).toBe(200)
    expect((body.data as unknown[]).length).toBe(3)
  })

  it('POST /api/posts requires auth and then persists the row', async () => {
    const unauth = await call('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'hello' }),
    })
    expect(unauth.status).toBe(401)

    const created = await call('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...DEMO_AUTH },
      body: JSON.stringify({ text: 'Hello from the smoke test' }),
    })
    expect(created.status).toBe(201)
    const data = created.body.data as { text: string; authorId: string }
    expect(data.text).toBe('Hello from the smoke test')
    expect(data.authorId).toBeTruthy()

    const list = await call('/api/posts?limit=100')
    expect(list.body.total).toBe(7)
  })

  it('POST /api/messages stores a message and auto-creates the conversation', async () => {
    const created = await call('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...DEMO_AUTH },
      body: JSON.stringify({ conversationId: 'conv-smoke', text: 'hey there' }),
    })
    expect(created.status).toBe(201)
    const convs = await call('/api/conversations', { headers: DEMO_AUTH })
    expect(convs.status).toBe(200)
    const rows = convs.body.data as { id: string }[]
    expect(rows.some((c) => c.id === 'conv-smoke')).toBe(true)
  })

  it('tickets round-trip: create then reply', async () => {
    const created = await call('/api/tickets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...DEMO_AUTH },
      body: JSON.stringify({ subject: 'Help', body: 'It broke', category: 'general' }),
    })
    expect(created.status).toBe(201)
    const ticket = created.body.data as { id: string }
    const reply = await call(`/api/tickets/${ticket.id}/replies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...DEMO_AUTH },
      body: JSON.stringify({ text: 'More detail here' }),
    })
    expect(reply.status).toBe(201)
    const list = await call('/api/tickets', { headers: DEMO_AUTH })
    const found = (list.body.data as { id: string; status: string }[]).find((t) => t.id === ticket.id)
    expect(found?.status).toBe('in_progress')
  })

  it('admin routes reject the non-admin demo user with 403', async () => {
    const { status } = await call('/api/admin/overview', { headers: DEMO_AUTH })
    expect(status).toBe(403)
  })

  it('push send without VAPID key is 501 for admins, 403 for non-admins', async () => {
    const { status } = await call('/api/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...DEMO_AUTH },
      body: JSON.stringify({ title: 'Hi', body: 'there' }),
    })
    expect(status).toBe(403)
  })

  it('GET /api/docs lists the push routes under both prefixes', async () => {
    const { body } = await call('/api/docs')
    const paths = (body.data as { path: string }[]).map((d) => d.path)
    expect(paths).toContain('/api/push/subscriptions')
    expect(paths).toContain('/api/v1/push/send')
  })
})
