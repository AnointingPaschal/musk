import { act, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import FeedPage from '../src/pages/Feed'
import { StoreProvider, useStore, type StoreApi } from '../src/lib/store'

beforeEach(() => {
  localStorage.clear()
})

/** Renders the real Feed page inside the real store + router, signed in as
 * the demo user. Feed reads posts through TanStack Query (src/lib/queries.ts),
 * so the render is wrapped in a fresh QueryClientProvider, and posts are
 * awaited because the query resolves asynchronously. */
async function renderSignedInFeed() {
  let api: StoreApi | null = null
  function Probe() {
    api = useStore()
    return null
  }
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/home']}>
        <StoreProvider>
          <Probe />
          <FeedPage />
        </StoreProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  )
  const get = () => api as unknown as StoreApi
  await act(async () => {
    await get().login('demo@musk.app', 'Demo1234!')
  })
  return { get }
}

describe('Feed page', () => {
  it('renders the seed posts', async () => {
    await renderSignedInFeed()
    // p1 is pinned, so it renders twice (pinned section + main list).
    expect((await screen.findAllByText(/Golden hour in Lisbon never misses/)).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/Ship the boring tokens/).length).toBeGreaterThanOrEqual(1)
  })

  it('opens the composer, posts, and shows the new post at the top', async () => {
    const { get } = await renderSignedInFeed()
    // Open the composer from the collapsed "What's happening?" card.
    fireEvent.click(screen.getByText("What's happening?"))
    const box = screen.getByLabelText('Write a post')
    fireEvent.change(box, { target: { value: 'Hello from the component test #Testing' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post' }))
    // The hashtag renders as its own element, so match the plain-text part.
    expect(await screen.findByText(/Hello from the component test/)).toBeInTheDocument()
    expect(get().state.posts[0].text).toBe('Hello from the component test #Testing')
  })

  it('keeps the Post button disabled while the composer is empty', async () => {
    await renderSignedInFeed()
    fireEvent.click(screen.getByText("What's happening?"))
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled()
  })

  it('likes a post, updating the store', async () => {
    const { get } = await renderSignedInFeed()
    // p4 ("Spent the weekend testing…") is not liked by the demo user in the seed.
    const before = get().state.posts.find((p) => p.id === 'p4')!.likes.length
    act(() => get().toggleLike('p4'))
    expect(get().state.posts.find((p) => p.id === 'p4')!.likes.length).toBe(before + 1)
  })
})
