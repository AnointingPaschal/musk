import { act, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { getTrendingHashtags } from '../src/lib/trending'
import { extractHashtags } from '../src/lib/utils'
import type { Post } from '../src/lib/types'
import FeedPage from '../src/pages/Feed'
import { StoreProvider, useStore, type StoreApi } from '../src/lib/store'

function post(over: Partial<Post> & { id: string; text: string }): Post {
  return {
    authorId: 'u-demo',
    createdAt: new Date().toISOString(),
    likes: [],
    comments: [],
    reposts: [],
    savedBy: [],
    reactions: [],
    views: 0,
    ...over,
  } as Post
}

describe('getTrendingHashtags (the ONE shared derivation)', () => {
  it('gives the same output for the same input everywhere', () => {
    const posts = [
      post({ id: 'p1', text: 'Shipping #MUSK today #build', likes: ['a', 'b'] }),
      post({ id: 'p2', text: 'Another #musk post', likes: ['a'] }),
      post({ id: 'p3', text: 'No tags here', likes: [] }),
    ]
    const first = getTrendingHashtags(posts)
    const second = getTrendingHashtags(posts)
    expect(second).toEqual(first)
    expect(first[0]).toEqual({ tag: '#musk', count: 2 })
    // A post that mentions a tag twice still counts once per post.
    expect(getTrendingHashtags([post({ id: 'p9', text: '#musk #musk #musk', likes: [] })])).toEqual([
      { tag: '#musk', count: 1 },
    ])
  })

  it('extracts Unicode hashtags', () => {
    expect(extractHashtags('#café #naïve123 #hello-world #MUSK')).toEqual([
      'café',
      'naïve123',
      'hello-world',
      'musk',
    ])
    const tags = getTrendingHashtags([
      post({ id: 'p1', text: 'Morning #café in Lagos', likes: [] }),
      post({ id: 'p2', text: '#café again', likes: [] }),
    ])
    expect(tags).toEqual([{ tag: '#café', count: 2 }])
  })

  it('falls back to keywords from the most-liked posts when no hashtags exist', () => {
    const tags = getTrendingHashtags([
      post({ id: 'p1', text: 'Golden hour photography in Lisbon never misses', likes: ['a', 'b', 'c'] }),
      post({ id: 'p2', text: 'Photography tips for golden hour shoots', likes: ['a'] }),
      post({ id: 'p3', text: 'Cooking dinner tonight', likes: [] }),
    ])
    expect(tags.length).toBeGreaterThan(0)
    expect(tags.every((t) => t.tag.startsWith('#') && t.count > 0)).toBe(true)
    expect(tags.map((t) => t.tag)).toContain('#photography')
    expect(tags.map((t) => t.tag)).toContain('#golden')
  })

  it('returns nothing for posts with no usable words', () => {
    expect(getTrendingHashtags([post({ id: 'p1', text: 'the and of to', likes: [] })])).toEqual([])
    expect(getTrendingHashtags([])).toEqual([])
  })
})

describe('Feed trending label', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('labels the by-likes list "Trending posts", never "Trending topics"', async () => {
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
    await act(async () => {
      await (api as unknown as StoreApi).login('demo@musk.app', 'Demo1234!')
    })
    expect(await screen.findByText('Trending posts')).toBeInTheDocument()
    expect(screen.queryByText('Trending topics')).not.toBeInTheDocument()
  })
})
