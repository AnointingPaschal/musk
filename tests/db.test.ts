import { describe, expect, it } from 'vitest'
import { createMemoryStore } from '../worker/src/db'

describe('memory store (D1 fallback)', () => {
  it('seeds 6 posts, 3 communities, 2 articles and 2 events on first use', async () => {
    const db = createMemoryStore()
    await db.ensure()
    const posts = await db.listPosts(1, 20)
    expect(posts.total).toBeGreaterThanOrEqual(6)
    expect(posts.rows).toHaveLength(6)
    const hashtags = posts.rows.map((p) => p.text).join(' ')
    for (const tag of ['#Photography', '#DesignSystems', '#Music', '#AI', '#Product']) {
      expect(hashtags).toContain(tag)
    }
    expect((await db.listCommunities(1, 20)).total).toBeGreaterThanOrEqual(3)
    expect((await db.listArticles(1, 20)).total).toBeGreaterThanOrEqual(2)
    expect((await db.listEvents(1, 20)).total).toBeGreaterThanOrEqual(2)
  })

  it('lists posts newest first and paginates', async () => {
    const db = createMemoryStore()
    await db.ensure()
    const first = await db.listPosts(1, 3)
    const second = await db.listPosts(2, 3)
    expect(first.rows).toHaveLength(3)
    expect(second.rows).toHaveLength(3)
    expect(first.rows[0]?.id).not.toBe(second.rows[0]?.id)
    const times = [...first.rows, ...second.rows].map((p) => p.createdAt)
    expect([...times].sort().reverse()).toEqual(times)
  })

  it('creates a post and returns it in the list', async () => {
    const db = createMemoryStore()
    await db.ensure()
    const created = await db.createPost({ authorId: 'u-test', authorName: 'Test User', text: 'Hello from the test' })
    expect(created.id).toBeTruthy()
    expect(created.text).toBe('Hello from the test')
    const list = await db.listPosts(1, 1)
    expect(list.rows[0]?.id).toBe(created.id)
  })

  it('creates a ticket with its first message and accepts a reply', async () => {
    const db = createMemoryStore()
    await db.ensure()
    const ticket = await db.createTicket({ userId: 'u-test', subject: 'Help', category: 'general', body: 'It broke' })
    expect(ticket.status).toBe('open')
    expect(ticket.messages).toHaveLength(1)
    const reply = await db.addTicketReply(ticket.id, 'u-support', 'Looking into it')
    expect(reply?.text).toBe('Looking into it')
    const reloaded = await db.getTicket(ticket.id)
    expect(reloaded?.status).toBe('in_progress')
    expect(reloaded?.messages).toHaveLength(2)
  })

  it('overview counts reflect the seeded store', async () => {
    const db = createMemoryStore()
    await db.ensure()
    const counts = await db.overview()
    expect(counts.posts).toBeGreaterThanOrEqual(6)
    expect(counts.communities).toBeGreaterThanOrEqual(3)
    expect(counts.users).toBeGreaterThanOrEqual(6)
  })
})
