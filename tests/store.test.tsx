import { act, render } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { StoreProvider, useStore, type StoreApi } from '../src/lib/store'

/** Renders the real StoreProvider and captures the live store API on every render. */
function renderStore() {
  let api: StoreApi | null = null
  function Probe() {
    api = useStore()
    return null
  }
  render(
    <StoreProvider>
      <Probe />
    </StoreProvider>,
  )
  const get = () => {
    if (!api) throw new Error('store probe never rendered')
    return api as StoreApi
  }
  return { get }
}

beforeEach(() => {
  localStorage.clear()
})

describe('seed state', () => {
  it('loads the seed users, posts and plans with nobody signed in', () => {
    const { get } = renderStore()
    expect(get().state.users).toHaveLength(8)
    expect(get().state.posts).toHaveLength(6)
    expect(get().state.plans.map((p) => p.id)).toEqual(['plan-free', 'plan-pro', 'plan-business'])
    expect(get().state.currentUserId).toBeNull()
    expect(get().me).toBeNull()
  })
})

describe('login (demo credentials)', () => {
  it('signs in the demo user with the right password', async () => {
    const { get } = renderStore()
    let res: { ok: boolean; error?: string } | undefined
    await act(async () => {
      res = await get().login('demo@musk.app', 'Demo1234!')
    })
    expect(res!.ok).toBe(true)
    expect(get().state.currentUserId).toBe('u-demo')
    expect(get().me?.username).toBe('alex')
  })

  it('signs in the admin with the right password', async () => {
    const { get } = renderStore()
    await act(async () => {
      await get().login('admin@musk.app', 'Admin1234!')
    })
    expect(get().me?.role).toBe('admin')
  })

  it('rejects a wrong password and an unknown email', async () => {
    const { get } = renderStore()
    let wrong: { ok: boolean; error?: string } | undefined
    let unknown: { ok: boolean; error?: string } | undefined
    await act(async () => {
      wrong = await get().login('demo@musk.app', 'Wrong1234!')
      unknown = await get().login('nobody@example.com', 'Demo1234!')
    })
    expect(wrong!.ok).toBe(false)
    expect(wrong!.error).toMatch(/Incorrect password/)
    expect(unknown!.ok).toBe(false)
    expect(get().state.currentUserId).toBeNull()
  })

  it('logs out again', async () => {
    const { get } = renderStore()
    await act(async () => {
      await get().login('demo@musk.app', 'Demo1234!')
    })
    act(() => get().logout())
    expect(get().state.currentUserId).toBeNull()
    expect(get().me).toBeNull()
  })
})

describe('register', () => {
  it('creates an account and lets the new user sign in', async () => {
    const { get } = renderStore()
    let res: { ok: boolean; error?: string; verifyCode?: string } | undefined
    await act(async () => {
      res = await get().register('Test Person', 'testperson', 'test@musk.app', 'Password1')
    })
    expect(res!.ok).toBe(true)
    expect(res!.verifyCode).toMatch(/^\d{6}$/)
    const newId = get().state.currentUserId
    expect(newId).not.toBeNull()
    expect(get().me?.username).toBe('testperson')
    act(() => get().logout())
    let again: { ok: boolean; error?: string } | undefined
    await act(async () => {
      again = await get().login('test@musk.app', 'Password1')
    })
    expect(again!.ok).toBe(true)
    expect(get().state.currentUserId).toBe(newId)
  })

  it('rejects a duplicate email and a duplicate username', async () => {
    const { get } = renderStore()
    let dupEmail: { ok: boolean; error?: string } | undefined
    let dupUser: { ok: boolean; error?: string } | undefined
    await act(async () => {
      dupEmail = await get().register('Someone', 'someone', 'demo@musk.app', 'Password1')
      dupUser = await get().register('Someone', 'alex', 'someone@musk.app', 'Password1')
    })
    expect(dupEmail!.ok).toBe(false)
    expect(dupEmail!.error).toMatch(/email already exists/)
    expect(dupUser!.ok).toBe(false)
    expect(dupUser!.error).toMatch(/username is taken/)
  })
})

async function loginAsDemo(get: () => StoreApi) {
  await act(async () => {
    await get().login('demo@musk.app', 'Demo1234!')
  })
}

describe('follow / unfollow', () => {
  it('follows and unfollows, updating both sides', async () => {
    const { get } = renderStore()
    await loginAsDemo(get)
    // u-ana is not followed by the demo user in the seed.
    expect(get().me!.following).not.toContain('u-ana')
    act(() => get().follow('u-ana'))
    expect(get().me!.following).toContain('u-ana')
    expect(get().state.users.find((u) => u.id === 'u-ana')!.followers).toContain('u-demo')
    act(() => get().unfollow('u-ana'))
    expect(get().me!.following).not.toContain('u-ana')
    expect(get().state.users.find((u) => u.id === 'u-ana')!.followers).not.toContain('u-demo')
  })

  it('does not duplicate a follow and cannot follow yourself', async () => {
    const { get } = renderStore()
    await loginAsDemo(get)
    act(() => {
      get().follow('u-maya')
      get().follow('u-maya')
      get().follow('u-demo')
    })
    expect(get().me!.following.filter((id) => id === 'u-maya')).toHaveLength(1)
    expect(get().me!.following).not.toContain('u-demo')
  })
})

describe('post like / save / poll', () => {
  it('toggles a like on and off', async () => {
    const { get } = renderStore()
    await loginAsDemo(get)
    // p4 is liked only by u-ken in the seed.
    expect(get().state.posts.find((p) => p.id === 'p4')!.likes).not.toContain('u-demo')
    act(() => get().toggleLike('p4'))
    expect(get().state.posts.find((p) => p.id === 'p4')!.likes).toContain('u-demo')
    act(() => get().toggleLike('p4'))
    expect(get().state.posts.find((p) => p.id === 'p4')!.likes).not.toContain('u-demo')
  })

  it('moves a poll vote between options without duplicating it', async () => {
    const { get } = renderStore()
    await loginAsDemo(get)
    const poll = () => get().state.posts.find((p) => p.id === 'p3')!.poll!
    // Seed: demo voted po1, ken voted po2.
    expect(poll().options[0].votes).toContain('u-demo')
    act(() => get().votePoll('p3', 'po2'))
    expect(poll().options[0].votes).not.toContain('u-demo')
    expect(poll().options[1].votes).toContain('u-demo')
    act(() => get().votePoll('p3', 'po2'))
    expect(poll().options[1].votes.filter((v) => v === 'u-demo')).toHaveLength(1)
  })

  it('creates a post at the top of the feed and can save it', async () => {
    const { get } = renderStore()
    await loginAsDemo(get)
    act(() => get().createPost('Hello from the test suite #Testing'))
    expect(get().state.posts[0].text).toBe('Hello from the test suite #Testing')
    expect(get().state.posts[0].authorId).toBe('u-demo')
    const id = get().state.posts[0].id
    act(() => get().toggleSave(id))
    expect(get().state.posts[0].savedBy).toContain('u-demo')
  })

  it('does nothing when nobody is signed in', () => {
    const { get } = renderStore()
    const before = get().state.posts.length
    act(() => {
      get().createPost('should not appear')
      get().toggleLike('p4')
    })
    expect(get().state.posts).toHaveLength(before)
    expect(get().state.posts.find((p) => p.id === 'p4')!.likes).not.toContain('u-demo')
  })
})

describe('plan change', () => {
  it('switches the plan and records the subscription', async () => {
    const { get } = renderStore()
    await loginAsDemo(get)
    expect(get().state.myPlanId).toBe('plan-pro')
    act(() => get().selectPlan('plan-business'))
    expect(get().state.myPlanId).toBe('plan-business')
    const sub = get().state.subscribers.find((s) => s.userId === 'u-demo')
    expect(sub?.planId).toBe('plan-business')
    expect(sub?.active).toBe(true)
  })

  it('ignores an unknown plan id', async () => {
    const { get } = renderStore()
    await loginAsDemo(get)
    act(() => get().selectPlan('plan-nope'))
    expect(get().state.myPlanId).toBe('plan-pro')
  })
})

describe('messaging', () => {
  it('sends a message into a conversation and returns it', async () => {
    const { get } = renderStore()
    await loginAsDemo(get)
    let msg: ReturnType<StoreApi['sendMessage']> | undefined
    act(() => {
      msg = get().sendMessage('c-maya', 'Hello from the test')
    })
    expect(msg!.text).toBe('Hello from the test')
    expect(msg!.senderId).toBe('u-demo')
    expect(get().state.messages.at(-1)!.id).toBe(msg!.id)
  })
})

describe('resetDemoData', () => {
  it('restores the seed after mutations', async () => {
    const { get } = renderStore()
    await loginAsDemo(get)
    act(() => get().createPost('temporary post'))
    expect(get().state.posts).toHaveLength(7)
    act(() => get().resetDemoData())
    expect(get().state.posts).toHaveLength(6)
    expect(get().state.currentUserId).toBeNull()
  })
})
