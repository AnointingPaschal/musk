import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Building2, CalendarDays, Eye, FileText, Hash, Heart, MessageCircle, Mic, Play,
  Radio, Search, TrendingUp, Users, Video,
} from 'lucide-react'
import { Avatar, Badge, Btn, Card, EmptyState, Input, PageHeader, Skeleton } from '../components/ui'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import type { Post } from '../lib/types'

function Section({ title, icon, children, to }: { title: string; icon: React.ReactNode; children: React.ReactNode; to?: string }) {
  return (
    <section className="mt-8 first:mt-0">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-bold">{icon}{title}</h2>
        {to && <Link to={to} className="text-sm font-semibold text-royal">See all</Link>}
      </div>
      {children}
    </section>
  )
}

function PostCard({ post }: { post: Post }) {
  const { state, toggleLike, me } = useStore()
  const author = state.users.find((u) => u.id === post.authorId)
  const community = post.communityId ? state.communities.find((c) => c.id === post.communityId) : undefined
  const liked = me ? post.likes.includes(me.id) : false
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <Link to={`/profile/${author?.username ?? ''}`}><Avatar user={author} size={40} /></Link>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">
            {author?.displayName} <span className="font-normal text-textgrey">· {timeAgo(post.createdAt)}</span>
            {community && <span className="font-normal text-textgrey"> · in {community.name}</span>}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-sm">{post.text}</p>
          {post.imageUrl && <img src={post.imageUrl} alt={post.altText ?? 'Post image'} className="mt-2 max-h-56 w-full rounded-[10px] object-cover" />}
          <div className="mt-3 flex items-center gap-4 text-xs text-textgrey">
            <button onClick={() => toggleLike(post.id)} disabled={!me} className={`flex items-center gap-1 ${liked ? 'font-semibold text-rose-600' : ''}`} aria-label="Like post">
              <Heart size={15} fill={liked ? 'currentColor' : 'none'} /> {post.likes.length}
            </button>
            <span className="flex items-center gap-1"><MessageCircle size={15} /> {post.comments.length}</span>
            <span className="flex items-center gap-1"><Eye size={15} /> {post.views ?? 0}</span>
          </div>
        </div>
      </div>
    </Card>
  )
}

export default function ExplorePage() {
  const { state, me, follow, unfollow, joinCommunity, leaveCommunity, joinRoom, leaveRoom, rsvpEvent, cancelRsvpEvent } = useStore()
  const [query, setQuery] = useState('')
  const [loading] = useState(false) // data is local; kept for the loading-state contract

  const hashtags = useMemo(() => {
    const counts = new Map<string, number>()
    state.posts.forEach((p) => {
      for (const m of p.text.matchAll(/#([\p{L}\p{N}_-]+)/gu)) {
        const tag = m[1].toLowerCase()
        counts.set(tag, (counts.get(tag) ?? 0) + 1)
      }
    })
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10)
  }, [state.posts])

  const popular = useMemo(
    () => [...state.posts].sort((a, b) => (b.likes.length + b.comments.length * 2) - (a.likes.length + a.comments.length * 2)).slice(0, 5),
    [state.posts],
  )

  const suggested = useMemo(() => {
    const others = state.users.filter((u) => u.id !== me?.id && !(me?.following.includes(u.id)))
    return [...others].sort((a, b) => b.followers.length - a.followers.length).slice(0, 6)
  }, [state.users, me])

  const recommendedCommunities = useMemo(
    () => [...state.communities].filter((c) => !me || !c.members.some((m) => m.userId === me.id)).sort((a, b) => b.members.length - a.members.length).slice(0, 6),
    [state.communities, me],
  )

  const videos = useMemo(() => state.media.filter((m) => m.kind === 'video').slice(0, 6), [state.media])
  const liveRooms = useMemo(() => [...state.liveRooms].sort((a, b) => Number(b.live) - Number(a.live)), [state.liveRooms])
  const upcomingEvents = useMemo(
    () => state.events.filter((e) => new Date(e.startAt).getTime() >= Date.now()).sort((a, b) => a.startAt.localeCompare(b.startAt)).slice(0, 4),
    [state.events],
  )
  const publishedArticles = useMemo(
    () => state.articles.filter((a) => a.status === 'published').sort((a, b) => b.views - a.views).slice(0, 4),
    [state.articles],
  )
  const businessProfiles = useMemo(() => [...state.businesses].sort((a, b) => Number(b.verified) - Number(a.verified)).slice(0, 4), [state.businesses])

  const q = query.trim().toLowerCase()
  const filteredPosts = q ? popular.filter((p) => p.text.toLowerCase().includes(q)) : popular
  const filteredCommunities = q ? recommendedCommunities.filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)) : recommendedCommunities

  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  const fmtSize = (bytes: number) => bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <PageHeader title="Explore" subtitle="Trending topics, popular discussions, people and communities to discover." />
      <div className="relative mb-6">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textgrey" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter explore results…" className="pl-9" aria-label="Filter explore" />
      </div>

      <Section title="Trending topics" icon={<TrendingUp size={18} className="text-royal" />}>
        {loading ? (
          <div className="flex flex-wrap gap-2"><Skeleton className="h-8 w-24" /><Skeleton className="h-8 w-32" /><Skeleton className="h-8 w-20" /></div>
        ) : hashtags.length === 0 ? (
          <EmptyState icon={<Hash size={24} />} title="No trending topics yet" body="Hashtags appear here once people start using them in posts." />
        ) : (
          <div className="flex flex-wrap gap-2">
            {hashtags.map(([tag, count]) => (
              <Link key={tag} to={`/search?q=${encodeURIComponent(`#${tag}`)}`}>
                <Badge tone="violet" className="px-3 py-1.5 text-sm">#{tag} · {count} {count === 1 ? 'post' : 'posts'}</Badge>
              </Link>
            ))}
          </div>
        )}
      </Section>

      <Section title="Popular discussions" icon={<MessageCircle size={18} className="text-royal" />} to="/search">
        {filteredPosts.length === 0 ? (
          <EmptyState icon={<MessageCircle size={24} />} title="No discussions found" body={q ? `Nothing matches "${query}".` : 'No posts yet.'} />
        ) : (
          <div className="space-y-3">{filteredPosts.map((p) => <PostCard key={p.id} post={p} />)}</div>
        )}
      </Section>

      <Section title="Suggested accounts" icon={<Users size={18} className="text-royal" />}>
        {suggested.length === 0 ? (
          <EmptyState icon={<Users size={24} />} title="You follow everyone" body="There is nobody new to suggest right now." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {suggested.map((u) => {
              const following = me?.following.includes(u.id) ?? false
              return (
                <Card key={u.id} className="flex items-center gap-3 p-4">
                  <Link to={`/profile/${u.username}`}><Avatar user={u} size={44} showOnline /></Link>
                  <div className="min-w-0 flex-1">
                    <Link to={`/profile/${u.username}`} className="block truncate text-sm font-semibold">{u.displayName}</Link>
                    <p className="truncate text-xs text-textgrey">@{u.username} · {u.followers.length} followers</p>
                    <p className="truncate text-xs text-textgrey">{u.bio}</p>
                  </div>
                  <Btn variant={following ? 'secondary' : 'primary'} className="shrink-0 px-3 py-1.5 text-xs" disabled={!me} onClick={() => (following ? unfollow(u.id) : follow(u.id))}>
                    {following ? 'Following' : 'Follow'}
                  </Btn>
                </Card>
              )
            })}
          </div>
        )}
      </Section>

      <Section title="Recommended communities" icon={<Hash size={18} className="text-royal" />} to="/communities">
        {filteredCommunities.length === 0 ? (
          <EmptyState icon={<Users size={24} />} title="No communities found" body={q ? `Nothing matches "${query}".` : 'You are a member of every community.'} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {filteredCommunities.map((c) => {
              const member = me ? c.members.some((m) => m.userId === me.id) : false
              return (
                <Card key={c.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ background: c.color }}>{c.name.slice(0, 2).toUpperCase()}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{c.name}</p>
                      <p className="line-clamp-2 text-xs text-textgrey">{c.description}</p>
                      <p className="mt-1 text-xs text-textgrey">{c.members.length} members · {c.category}</p>
                    </div>
                  </div>
                  <Btn variant={member ? 'secondary' : 'primary'} className="mt-3 w-full py-2 text-xs" disabled={!me} onClick={() => (member ? leaveCommunity(c.id) : joinCommunity(c.id))}>
                    {member ? 'Joined' : 'Join community'}
                  </Btn>
                </Card>
              )
            })}
          </div>
        )}
      </Section>

      <Section title="Popular videos" icon={<Video size={18} className="text-royal" />}>
        {videos.length === 0 ? (
          <EmptyState icon={<Play size={24} />} title="No videos yet" body="Videos shared in MUSK will appear here." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {videos.map((v) => {
              const owner = state.users.find((u) => u.id === v.ownerId)
              return (
                <Card key={v.id} className="p-4">
                  <div className="flex h-28 items-center justify-center rounded-[10px] bg-navy-900 text-white"><Play size={28} /></div>
                  <p className="mt-3 truncate text-sm font-semibold">{v.name}</p>
                  <p className="mt-0.5 text-xs text-textgrey">by {owner?.displayName ?? 'Unknown'} · {fmtSize(v.sizeBytes)} · {timeAgo(v.createdAt)}</p>
                </Card>
              )
            })}
          </div>
        )}
      </Section>

      <Section title="Live rooms" icon={<Radio size={18} className="text-royal" />} to="/live">
        {liveRooms.length === 0 ? (
          <EmptyState icon={<Radio size={24} />} title="No live rooms" body="When someone goes live, their room shows up here." />
        ) : (
          <div className="space-y-3">
            {liveRooms.map((r) => {
              const host = state.users.find((u) => u.id === r.hostId)
              const inRoom = me ? r.audienceIds.includes(me.id) || r.speakers.includes(me.id) : false
              return (
                <Card key={r.id} className="flex flex-wrap items-center gap-3 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800">{r.kind === 'video' ? <Video size={18} /> : <Mic size={18} />}</span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      {r.title}
                      {r.live ? <Badge tone="rose">● Live</Badge> : <Badge tone="slate">Scheduled {r.scheduledAt ? fmtDate(r.scheduledAt) : ''}</Badge>}
                    </p>
                    <p className="truncate text-xs text-textgrey">{r.topic} · hosted by {host?.displayName} · {r.audienceIds.length + r.speakers.length} listening</p>
                  </div>
                  <Btn variant={inRoom ? 'secondary' : 'primary'} className="px-3 py-1.5 text-xs" disabled={!me} onClick={() => (inRoom ? leaveRoom(r.id) : joinRoom(r.id))}>
                    {inRoom ? 'Leave room' : r.live ? 'Join live' : 'Join room'}
                  </Btn>
                </Card>
              )
            })}
          </div>
        )}
      </Section>

      <Section title="Upcoming events" icon={<CalendarDays size={18} className="text-royal" />} to="/events">
        {upcomingEvents.length === 0 ? (
          <EmptyState icon={<CalendarDays size={24} />} title="No upcoming events" body="Community events will appear here when they are scheduled." />
        ) : (
          <div className="space-y-3">
            {upcomingEvents.map((e) => {
              const going = me ? e.rsvpIds.includes(me.id) : false
              return (
                <Card key={e.id} className="flex flex-wrap items-center gap-3 p-4">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800"><CalendarDays size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{e.title}</p>
                    <p className="text-xs text-textgrey">{fmtDate(e.startAt)} · {e.online ? 'Online' : e.location} · {e.rsvpIds.length} going</p>
                  </div>
                  <Btn variant={going ? 'secondary' : 'primary'} className="px-3 py-1.5 text-xs" disabled={!me} onClick={() => (going ? cancelRsvpEvent(e.id) : rsvpEvent(e.id))}>
                    {going ? 'Going ✓' : 'RSVP'}
                  </Btn>
                </Card>
              )
            })}
          </div>
        )}
      </Section>

      <Section title="Articles worth reading" icon={<FileText size={18} className="text-royal" />} to="/articles">
        {publishedArticles.length === 0 ? (
          <EmptyState icon={<FileText size={24} />} title="No articles yet" body="Published articles will appear here." />
        ) : (
          <div className="space-y-3">
            {publishedArticles.map((a) => {
              const author = state.users.find((u) => u.id === a.authorId)
              return (
                <Card key={a.id} className="p-4">
                  <Link to={`/articles/${a.slug}`} className="text-sm font-semibold hover:text-royal">{a.title}</Link>
                  <p className="mt-1 line-clamp-2 text-sm text-textgrey dark:text-slate-400">{a.excerpt}</p>
                  <p className="mt-2 flex items-center gap-2 text-xs text-textgrey"><Avatar user={author} size={20} /> {author?.displayName} · {a.views} views · {a.likes.length} likes · {a.tags.join(', ')}</p>
                </Card>
              )
            })}
          </div>
        )}
      </Section>

      <Section title="Business profiles" icon={<Building2 size={18} className="text-royal" />} to="/business">
        {businessProfiles.length === 0 ? (
          <EmptyState icon={<Building2 size={24} />} title="No businesses yet" body="Business profiles will appear here when they are created." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {businessProfiles.map((b) => (
              <Card key={b.id} className="p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-navy-900 text-white"><Building2 size={18} /></span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{b.name} {b.verified && <Badge tone="green">Verified</Badge>}</p>
                    <p className="line-clamp-2 text-xs text-textgrey">{b.description}</p>
                    <p className="mt-1 text-xs text-textgrey">{b.category} · {b.catalogue.length} products</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </Section>
    </div>
  )
}
