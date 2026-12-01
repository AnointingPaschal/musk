/**
 * TanStack Query hooks — the read path for the main data screens.
 *
 * Each hook's queryFn is one of the async demo wrappers in `./api.ts`
 * (`demoFetchFeed` / `demoSearch` / `demoFetchNotifications`), which read
 * a snapshot of the context store state. The query key carries a cheap
 * signature of the underlying collections, so any context-store mutation
 * (a new post, a like, a notification marked read) changes the key and
 * the query refetches — reads stay in sync with writes without the pages
 * reading the store synchronously.
 *
 * `placeholderData: (prev) => prev` keeps the previous list on screen
 * while a refetch is in flight, so a like never flashes the feed back
 * to skeletons. Loading / error states come straight from the query
 * (`isPending`, `isError`, `error`, `refetch`).
 *
 * When the live Worker serves these reads, swap the queryFn for the
 * matching `api.*` call in `./api.ts` and drop the signature from the
 * key — the pages using these hooks do not change.
 */

import { useQuery } from '@tanstack/react-query'
import { useStore } from './store'
import { demoFetchFeed, demoFetchNotifications, demoSearch } from './api'
import type { FeedQueryOptions, SearchQueryFilters } from './api'
import type { SearchResponse } from '../../worker/src/contracts'
import type { Post, MuskNotification } from './types'

/** Cheap change signature for the post list: id + counts that mutations touch. */
function postsSignature(posts: Post[]): string {
  return posts.map((p) => `${p.id}:${p.likes.length}:${p.comments.length}:${p.reposts.length}`).join('|')
}

export type FeedTab = NonNullable<FeedQueryOptions['tab']>

export function useFeedPosts(opts: { tab?: FeedTab; q?: string } = {}) {
  const { state, me } = useStore()
  return useQuery({
    queryKey: ['feed', opts.tab ?? 'foryou', opts.q ?? '', postsSignature(state.posts)],
    queryFn: () => demoFetchFeed(state, { tab: opts.tab, q: opts.q, meId: me?.id ?? null }),
    placeholderData: (prev: Post[] | undefined) => prev,
  })
}

export function useSearchResults(query: string, filters: SearchQueryFilters = {}) {
  const { state } = useStore()
  const trimmed = query.trim()
  return useQuery<SearchResponse>({
    queryKey: [
      'search',
      trimmed,
      filters.date ?? 'any',
      filters.sort ?? 'relevance',
      filters.media ?? 'any',
      filters.authorId ?? '',
      filters.communityId ?? '',
      // Any change to the searchable collections invalidates the results.
      postsSignature(state.posts),
      state.users.length,
      state.communities.length,
      state.articles.length,
      state.events.length,
      state.businesses.length,
    ],
    queryFn: () => demoSearch(state, trimmed, filters),
    enabled: trimmed.length > 0,
    placeholderData: (prev: SearchResponse | undefined) => prev,
  })
}

export function useNotifications() {
  const { state, me } = useStore()
  const userId = me?.id ?? null
  return useQuery<MuskNotification[]>({
    queryKey: [
      'notifications',
      userId,
      state.notifications.map((n) => `${n.id}:${n.read ? 1 : 0}`).join('|'),
    ],
    queryFn: () => demoFetchNotifications(state, userId),
    enabled: userId !== null,
    placeholderData: (prev: MuskNotification[] | undefined) => prev,
  })
}
