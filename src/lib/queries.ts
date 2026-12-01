/**
 * TanStack Query hooks — the read path for the main data screens.
 *
 * Live-first with an honest demo fallback:
 * - When `apiStatus` is 'live' (a Worker URL is configured and /health
 *   answered), the queryFn calls the real `api.*` client in `./api.ts`
 *   and unwraps its paginated `{ data }` envelope.
 * - On ANY ApiError / network failure from a live call, the hook falls
 *   back to the demo wrapper over the local store AND flips `apiStatus`
 *   to 'offline', so the Layout pill and Settings say the API is
 *   unreachable instead of pretending live data is live.
 * - When `apiStatus` is 'demo' (no Worker URL configured), 'offline'
 *   (a previous probe/call failed) or 'unknown' (not probed yet), the
 *   demo wrappers are used directly — demo accounts work fully offline.
 *
 * The query key carries `apiStatus`, so a live→offline flip refetches
 * through the demo path, and a Retest that restores 'live' refetches
 * through the API again. `placeholderData: (prev) => prev` keeps the
 * previous list on screen while a refetch is in flight, so a like never
 * flashes the feed back to skeletons.
 */

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useStore } from './store'
import { useUiStore } from './uiStore'
import {
  api,
  demoFetchArticles,
  demoFetchCommunities,
  demoFetchEvents,
  demoFetchFeed,
  demoFetchNotifications,
  demoSearch,
} from './api'
import type { FeedQueryOptions, SearchQueryFilters } from './api'
import type { SearchResponse } from '../../worker/src/contracts'
import type { Article, Community, MuskEvent, MuskNotification, Post } from './types'

/** Cheap change signature for the post list: id + counts that mutations touch. */
function postsSignature(posts: Post[]): string {
  return posts.map((p) => `${p.id}:${p.likes.length}:${p.comments.length}:${p.reposts.length}`).join('|')
}

/**
 * Run a live call when the API is live; on any failure, mark the API
 * offline and return the demo result instead. Never throws for a
 * transport failure — the pages keep working on demo data.
 */
async function liveOrDemo<T>(live: () => Promise<T>, demo: () => Promise<T>): Promise<T> {
  const status = useUiStore.getState().apiStatus
  if (status !== 'live') return demo()
  try {
    return await live()
  } catch {
    useUiStore.getState().setApiStatus('offline')
    return demo()
  }
}

export type FeedTab = NonNullable<FeedQueryOptions['tab']>

/**
 * The feed is paginated (50 per page) so a database with ~1,000 posts is
 * fully browsable: the Feed page flattens the pages and offers "Load more".
 * The demo branch returns the whole local feed as a single page.
 */
export function useFeedPosts(opts: { tab?: FeedTab; q?: string } = {}) {
  const { state, me } = useStore()
  const apiStatus = useUiStore((s) => s.apiStatus)
  return useInfiniteQuery({
    queryKey: ['feed', apiStatus, opts.tab ?? 'foryou', opts.q ?? '', postsSignature(state.posts)],
    queryFn: ({ pageParam = 1 }) =>
      liveOrDemo(
        async () => api.feed.list({ tab: opts.tab, q: opts.q, page: pageParam, limit: 50 }),
        async () => {
          const data = await demoFetchFeed(state, { tab: opts.tab, q: opts.q, meId: me?.id ?? null })
          return { ok: true as const, data, page: 1, limit: data.length, total: data.length }
        },
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) => (lastPage.page * lastPage.limit < lastPage.total ? lastPage.page + 1 : undefined),
    placeholderData: (prev) => prev,
  })
}

export function useSearchResults(query: string, filters: SearchQueryFilters = {}) {
  const { state } = useStore()
  const apiStatus = useUiStore((s) => s.apiStatus)
  const trimmed = query.trim()
  return useQuery<SearchResponse>({
    queryKey: [
      'search',
      apiStatus,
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
    queryFn: () =>
      liveOrDemo(
        () =>
          api.search({
            q: trimmed,
            date: filters.date,
            sort: filters.sort,
            media: filters.media,
            authorId: filters.authorId,
            communityId: filters.communityId,
          }),
        () => demoSearch(state, trimmed, filters),
      ),
    enabled: trimmed.length > 0,
    placeholderData: (prev: SearchResponse | undefined) => prev,
  })
}

export function useNotifications() {
  const { state, me } = useStore()
  const apiStatus = useUiStore((s) => s.apiStatus)
  const userId = me?.id ?? null
  return useQuery<MuskNotification[]>({
    queryKey: [
      'notifications',
      apiStatus,
      userId,
      state.notifications.map((n) => `${n.id}:${n.read ? 1 : 0}`).join('|'),
    ],
    queryFn: () =>
      liveOrDemo(
        async () => (await api.notifications.list()).data,
        () => demoFetchNotifications(state, userId),
      ),
    enabled: userId !== null,
    placeholderData: (prev: MuskNotification[] | undefined) => prev,
  })
}

export function useCommunities(q?: string) {
  const { state } = useStore()
  const apiStatus = useUiStore((s) => s.apiStatus)
  return useQuery<Community[]>({
    queryKey: ['communities', apiStatus, q ?? '', state.communities.map((c) => `${c.id}:${c.members.length}`).join('|')],
    queryFn: () =>
      liveOrDemo(
        async () => {
          const rows = (await api.communities.list(q ? { q } : undefined)).data
          // The live API returns a slim CommunityOut (id, name, slug,
          // description, category, memberCount, createdAt) — no member
          // roster, channels or moderation lists. Fill the full shape so
          // the Communities page (which reads members/channels/bannedIds)
          // cannot crash on live data.
          return rows.map((c) => {
            const live = c as unknown as Partial<Community> & { memberCount?: number }
            return {
              ...c,
              color: live.color ?? '#142B4A',
              members: live.members ?? [],
              channels: live.channels ?? [
                { id: `${c.id}-general`, communityId: c.id, name: 'general', description: '', type: 'text' as const },
              ],
              isPrivate: live.isPrivate ?? false,
              rules: live.rules ?? [],
              joinQuestions: live.joinQuestions ?? [],
              bannedIds: live.bannedIds ?? [],
              mutedIds: live.mutedIds ?? [],
              memberCount: live.memberCount,
            }
          })
        },
        () => demoFetchCommunities(state, q),
      ),
    placeholderData: (prev: Community[] | undefined) => prev,
  })
}

export function useArticles(q?: string) {
  const { state } = useStore()
  const apiStatus = useUiStore((s) => s.apiStatus)
  return useQuery<Article[]>({
    queryKey: ['articles', apiStatus, q ?? '', state.articles.map((a) => `${a.id}:${a.status}:${a.likes.length}`).join('|')],
    queryFn: () =>
      liveOrDemo(
        async () => (await api.articles.list(q ? { q } : undefined)).data,
        () => demoFetchArticles(state, q),
      ),
    placeholderData: (prev: Article[] | undefined) => prev,
  })
}

export function useEvents(q?: string) {
  const { state } = useStore()
  const apiStatus = useUiStore((s) => s.apiStatus)
  return useQuery<MuskEvent[]>({
    queryKey: ['events', apiStatus, q ?? '', state.events.map((e) => `${e.id}:${e.rsvpIds.length}`).join('|')],
    queryFn: () =>
      liveOrDemo(
        async () => (await api.events.list(q ? { q } : undefined)).data,
        () => demoFetchEvents(state, q),
      ),
    placeholderData: (prev: MuskEvent[] | undefined) => prev,
  })
}
