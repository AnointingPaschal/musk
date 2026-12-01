import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Bookmark, Building2, CalendarDays, FileText, Hash, MessageCircle, Search as SearchIcon,
  Trash2, Users, X,
} from 'lucide-react'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, PageHeader } from '../components/ui'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import type { Article, Business, Community, MuskEvent, Post, User } from '../lib/types'

type Tab = 'all' | 'people' | 'posts' | 'communities' | 'articles' | 'events' | 'businesses'

const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'people', label: 'People' },
  { id: 'posts', label: 'Posts' },
  { id: 'communities', label: 'Communities' },
  { id: 'articles', label: 'Articles' },
  { id: 'events', label: 'Events' },
  { id: 'businesses', label: 'Businesses' },
]

function UserRow({ user }: { user: User }) {
  const { me, follow, unfollow } = useStore()
  const following = me ? me.following.includes(user.id) : false
  return (
    <Card className="flex items-center gap-3 p-4">
      <Link to={`/profile/${user.username}`}><Avatar user={user} size={44} showOnline /></Link>
      <div className="min-w-0 flex-1">
        <Link to={`/profile/${user.username}`} className="block truncate text-sm font-semibold">{user.displayName}</Link>
        <p className="truncate text-xs text-textgrey">@{user.username} · {user.followers.length} followers</p>
        <p className="truncate text-xs text-textgrey">{user.bio}</p>
      </div>
      {me && me.id !== user.id && (
        <Btn variant={following ? 'secondary' : 'primary'} className="shrink-0 px-3 py-1.5 text-xs" onClick={() => (following ? unfollow(user.id) : follow(user.id))}>
          {following ? 'Following' : 'Follow'}
        </Btn>
      )}
    </Card>
  )
}

export default function SearchPage() {
  const { state, me, saveSearch, removeSavedSearch, pushToast } = useStore()
  const [params, setParams] = useSearchParams()
  const urlQ = params.get('q') ?? ''
  const [input, setInput] = useState(urlQ)
  const [query, setQuery] = useState(urlQ)
  const [tab, setTab] = useState<Tab>('all')
  const [showSuggest, setShowSuggest] = useState(false)
  const [dateFilter, setDateFilter] = useState<'any' | 'today' | 'week' | 'month'>('any')
  const [sort, setSort] = useState<'relevance' | 'popular' | 'recent'>('relevance')
  const [mediaFilter, setMediaFilter] = useState<'any' | 'image' | 'none'>('any')
  const [authorFilter, setAuthorFilter] = useState('')
  const [communityFilter, setCommunityFilter] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)

  // Keep the input in sync when the URL changes (e.g. a hashtag link from Explore).
  useEffect(() => {
    setInput(urlQ)
    setQuery(urlQ)
  }, [urlQ])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setShowSuggest(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const runSearch = (q: string) => {
    const clean = q.trim()
    setQuery(clean)
    setParams(clean ? { q: clean } : {}, { replace: true })
    setShowSuggest(false)
    if (clean) saveSearch(clean)
  }

  const suggestions = useMemo(() => {
    const q = input.trim().toLowerCase()
    if (q.length < 2) return []
    const out: { label: string; kind: string; value: string }[] = []
    state.users.filter((u) => u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q)).slice(0, 3)
      .forEach((u) => out.push({ label: `${u.displayName} (@${u.username})`, kind: 'Person', value: u.displayName }))
    state.communities.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 3)
      .forEach((c) => out.push({ label: c.name, kind: 'Community', value: c.name }))
    state.articles.filter((a) => a.title.toLowerCase().includes(q)).slice(0, 3)
      .forEach((a) => out.push({ label: a.title, kind: 'Article', value: a.title }))
    const tags = new Set<string>()
    state.posts.forEach((p) => { for (const m of p.text.matchAll(/#([\p{L}\p{N}_-]+)/gu)) tags.add(m[1].toLowerCase()) })
    ;[...tags].filter((t) => t.includes(q.replace(/^#/, ''))).slice(0, 3)
      .forEach((t) => out.push({ label: `#${t}`, kind: 'Hashtag', value: `#${t}` }))
    return out.slice(0, 8)
  }, [input, state.users, state.communities, state.articles, state.posts])

  const inDateRange = (iso: string) => {
    if (dateFilter === 'any') return true
    const age = Date.now() - new Date(iso).getTime()
    if (dateFilter === 'today') return age < 86400000
    if (dateFilter === 'week') return age < 7 * 86400000
    return age < 30 * 86400000
  }

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return null
    const has = (s: string | undefined) => (s ?? '').toLowerCase().includes(q)
    const people: User[] = state.users.filter((u) => has(u.displayName) || has(u.username) || has(u.bio) || has(u.email))
    let posts: Post[] = state.posts.filter((p) =>
      has(p.text) ||
      p.comments.some((c) => has(c.text)) ||
      (p.text.match(/#([\p{L}\p{N}_-]+)/gu) ?? []).some((t) => t.toLowerCase().includes(q)),
    )
    if (authorFilter) posts = posts.filter((p) => p.authorId === authorFilter)
    if (communityFilter) posts = posts.filter((p) => p.communityId === communityFilter)
    if (mediaFilter === 'image') posts = posts.filter((p) => p.imageUrl || (p.mediaUrls?.length ?? 0) > 0)
    if (mediaFilter === 'none') posts = posts.filter((p) => !p.imageUrl && (p.mediaUrls?.length ?? 0) === 0)
    posts = posts.filter((p) => inDateRange(p.createdAt))
    if (sort === 'popular') posts = [...posts].sort((a, b) => (b.likes.length + b.comments.length) - (a.likes.length + a.comments.length))
    else if (sort === 'recent') posts = [...posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const communities: Community[] = state.communities.filter((c) => has(c.name) || has(c.description) || has(c.category) || c.channels.some((ch) => has(ch.name) || has(ch.description)))
    const articles: Article[] = state.articles.filter((a) => a.status === 'published' && (has(a.title) || has(a.excerpt) || has(a.body) || a.tags.some((t) => has(t))))
    const events: MuskEvent[] = state.events.filter((e) => has(e.title) || has(e.description) || has(e.location))
    const businesses: Business[] = state.businesses.filter((b) => has(b.name) || has(b.description) || has(b.category))
    const hashtags = [...new Set(state.posts.flatMap((p) => [...p.text.matchAll(/#([\p{L}\p{N}_-]+)/gu)].map((m) => m[1].toLowerCase())))].filter((t) => t.includes(q.replace(/^#/, '')))
    return { people, posts, communities, articles, events, businesses, hashtags }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, state, authorFilter, communityFilter, mediaFilter, dateFilter, sort])

  const total = results ? results.people.length + results.posts.length + results.communities.length + results.articles.length + results.events.length + results.businesses.length : 0
  const show = (t: Tab) => tab === 'all' || tab === t

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <PageHeader title="Search" subtitle="Search people, posts, communities, articles, events and businesses." />

      <div ref={boxRef} className="relative">
        <form onSubmit={(e) => { e.preventDefault(); runSearch(input) }}>
          <div className="relative">
            <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textgrey" />
            <Input
              value={input}
              onChange={(e) => { setInput(e.target.value); setShowSuggest(true) }}
              onFocus={() => setShowSuggest(true)}
              placeholder="Search MUSK…"
              className="py-3 pl-9 pr-9"
              aria-label="Search MUSK"
              autoComplete="off"
            />
            {input && (
              <button type="button" aria-label="Clear search" className="absolute right-3 top-1/2 -translate-y-1/2 text-textgrey" onClick={() => { setInput(''); setQuery(''); setParams({}, { replace: true }) }}>
                <X size={16} />
              </button>
            )}
          </div>
        </form>
        {showSuggest && suggestions.length > 0 && (
          <Card className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden py-1 shadow-lift">
            {suggestions.map((s) => (
              <button key={`${s.kind}-${s.label}`} type="button" className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm hover:bg-mist dark:hover:bg-navy-800" onClick={() => { setInput(s.value); runSearch(s.value) }}>
                <span className="text-xs font-semibold text-royal">{s.kind}</span>
                <span className="truncate">{s.label}</span>
              </button>
            ))}
          </Card>
        )}
      </div>

      <p className="mt-3 flex items-start gap-2 rounded-[10px] bg-lightblue px-3.5 py-2.5 text-xs text-navy-900 dark:bg-navy-800 dark:text-slate-200">
        <span className="mt-0.5 shrink-0 font-bold">Privacy:</span>
        Private messages and workspaces never appear in search for people who are not members.
      </p>

      {!query && (
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-sm font-bold">Recent searches</h2>
            {state.recentSearches.length === 0 ? (
              <p className="mt-2 text-sm text-textgrey">No recent searches yet.</p>
            ) : (
              <ul className="mt-3 space-y-1">
                {state.recentSearches.map((r) => (
                  <li key={r}><button className="w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-mist dark:hover:bg-navy-800" onClick={() => { setInput(r); runSearch(r) }}>{r}</button></li>
                ))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-bold">Saved searches</h2>
            {state.savedSearches.length === 0 ? (
              <p className="mt-2 text-sm text-textgrey">Save a search to get back to it quickly.</p>
            ) : (
              <ul className="mt-3 space-y-1">
                {state.savedSearches.map((r) => (
                  <li key={r} className="flex items-center gap-1">
                    <button className="flex-1 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-mist dark:hover:bg-navy-800" onClick={() => { setInput(r); runSearch(r) }}>{r}</button>
                    <button aria-label={`Remove saved search ${r}`} className="rounded-lg p-1.5 text-textgrey hover:text-rose-600" onClick={() => removeSavedSearch(r)}><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      {query && results && (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${tab === t.id ? 'bg-navy-900 text-white' : 'border border-border bg-white text-slate-600 hover:bg-mist dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300'}`}>
                {t.label}
              </button>
            ))}
            <Btn variant="secondary" className="ml-auto px-3 py-1.5 text-xs" onClick={() => { saveSearch(query); pushToast({ title: 'Search saved', body: `"${query}" is now in your saved searches.`, kind: 'success' }) }}>
              <Bookmark size={14} /> Save search
            </Btn>
          </div>

          <div className="mt-4 grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-navy-700 dark:bg-navy-900">
            <div>
              <Label htmlFor="f-date">Date</Label>
              <select id="f-date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)} className="w-full rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
                <option value="any">Any time</option><option value="today">Today</option><option value="week">Past week</option><option value="month">Past month</option>
              </select>
            </div>
            <div>
              <Label htmlFor="f-sort">Sort by</Label>
              <select id="f-sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="w-full rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
                <option value="relevance">Relevance</option><option value="popular">Most popular</option><option value="recent">Most recent</option>
              </select>
            </div>
            <div>
              <Label htmlFor="f-media">Media</Label>
              <select id="f-media" value={mediaFilter} onChange={(e) => setMediaFilter(e.target.value as typeof mediaFilter)} className="w-full rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
                <option value="any">Any media</option><option value="image">With image</option><option value="none">Text only</option>
              </select>
            </div>
            <div>
              <Label htmlFor="f-author">Author</Label>
              <select id="f-author" value={authorFilter} onChange={(e) => setAuthorFilter(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
                <option value="">Anyone</option>
                {state.users.map((u) => <option key={u.id} value={u.id}>{u.displayName}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="f-community">Community</Label>
              <select id="f-community" value={communityFilter} onChange={(e) => setCommunityFilter(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
                <option value="">Any community</option>
                {state.communities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="flex items-end">
              <Btn variant="ghost" className="w-full" onClick={() => { setDateFilter('any'); setSort('relevance'); setMediaFilter('any'); setAuthorFilter(''); setCommunityFilter('') }}>Clear filters</Btn>
            </div>
          </div>

          <p className="mt-5 text-sm text-textgrey">{total} {total === 1 ? 'result' : 'results'} for “{query}”</p>

          {total === 0 ? (
            <EmptyState icon={<SearchIcon size={24} />} title="No results" body={`Nothing on MUSK matches "${query}". Try different words or clear a filter.`} action={<Btn variant="secondary" onClick={() => { setDateFilter('any'); setSort('relevance'); setMediaFilter('any'); setAuthorFilter(''); setCommunityFilter('') }}>Clear filters</Btn>} />
          ) : (
            <div className="mt-4 space-y-8">
              {results.hashtags.length > 0 && show('posts') && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Hash size={16} className="text-royal" /> Hashtags</h2>
                  <div className="flex flex-wrap gap-2">
                    {results.hashtags.map((t) => <Badge key={t} tone="violet" className="px-3 py-1.5 text-sm">#{t}</Badge>)}
                  </div>
                </section>
              )}
              {show('people') && results.people.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Users size={16} className="text-royal" /> People ({results.people.length})</h2>
                  <div className="space-y-3">{results.people.map((u) => <UserRow key={u.id} user={u} />)}</div>
                </section>
              )}
              {show('posts') && results.posts.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><MessageCircle size={16} className="text-royal" /> Posts ({results.posts.length})</h2>
                  <div className="space-y-3">
                    {results.posts.map((p) => {
                      const a = state.users.find((u) => u.id === p.authorId)
                      const matchingComment = p.comments.find((c) => c.text.toLowerCase().includes(query.trim().toLowerCase()))
                      return (
                        <Card key={p.id} className="p-4">
                          <div className="flex items-start gap-3">
                            <Avatar user={a} size={36} />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold">{a?.displayName} <span className="font-normal text-textgrey">· {timeAgo(p.createdAt)}</span></p>
                              <p className="mt-1 whitespace-pre-wrap text-sm">{p.text}</p>
                              {matchingComment && <p className="mt-2 rounded-[10px] bg-lightblue px-3 py-2 text-xs dark:bg-navy-800">Matching reply: “{matchingComment.text}”</p>}
                              <p className="mt-2 text-xs text-textgrey">{p.likes.length} likes · {p.comments.length} comments</p>
                            </div>
                          </div>
                        </Card>
                      )
                    })}
                  </div>
                </section>
              )}
              {show('communities') && results.communities.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Users size={16} className="text-royal" /> Communities & channels ({results.communities.length})</h2>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {results.communities.map((c) => (
                      <Card key={c.id} className="p-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold text-white" style={{ background: c.color }}>{c.name.slice(0, 2).toUpperCase()}</span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">{c.name}</p>
                            <p className="truncate text-xs text-textgrey">{c.members.length} members · {c.category}</p>
                          </div>
                        </div>
                        <p className="mt-2 line-clamp-2 text-xs text-textgrey">{c.description}</p>
                      </Card>
                    ))}
                  </div>
                </section>
              )}
              {show('articles') && results.articles.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><FileText size={16} className="text-royal" /> Articles ({results.articles.length})</h2>
                  <div className="space-y-3">
                    {results.articles.map((a) => (
                      <Card key={a.id} className="p-4">
                        <Link to={`/articles/${a.slug}`} className="text-sm font-semibold hover:text-royal">{a.title}</Link>
                        <p className="mt-1 line-clamp-2 text-sm text-textgrey">{a.excerpt}</p>
                        <p className="mt-2 text-xs text-textgrey">{a.tags.join(', ')} · {a.views} views</p>
                      </Card>
                    ))}
                  </div>
                </section>
              )}
              {show('events') && results.events.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><CalendarDays size={16} className="text-royal" /> Events ({results.events.length})</h2>
                  <div className="space-y-3">
                    {results.events.map((e) => (
                      <Card key={e.id} className="p-4">
                        <p className="text-sm font-semibold">{e.title}</p>
                        <p className="mt-1 text-xs text-textgrey">{new Date(e.startAt).toLocaleString()} · {e.online ? 'Online' : e.location} · {e.rsvpIds.length} going</p>
                      </Card>
                    ))}
                  </div>
                </section>
              )}
              {show('businesses') && results.businesses.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-bold"><Building2 size={16} className="text-royal" /> Businesses ({results.businesses.length})</h2>
                  <div className="space-y-3">
                    {results.businesses.map((b) => (
                      <Card key={b.id} className="p-4">
                        <p className="text-sm font-semibold">{b.name} {b.verified && <Badge tone="green">Verified</Badge>}</p>
                        <p className="mt-1 line-clamp-2 text-sm text-textgrey">{b.description}</p>
                        <p className="mt-2 text-xs text-textgrey">{b.category}</p>
                      </Card>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}
      {me === null && <p className="mt-6 text-center text-xs text-textgrey">You are browsing as a guest. <Link to="/login" className="font-semibold text-royal">Sign in</Link> to follow people and save searches.</p>}
    </div>
  )
}
