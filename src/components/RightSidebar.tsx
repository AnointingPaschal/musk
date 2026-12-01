import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Archive, Bell, BellOff, Calendar, CheckSquare, Folder, LayoutDashboard, Megaphone, MessageCircle,
  Paperclip, Radio, Search, TrendingUp, UserSearch, Users, VolumeX, Zap,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { getTrendingHashtags } from '../lib/trending'
import { Avatar, Btn, Card, EmptyState, VerifiedBadge } from './ui'
import { cx, timeAgo } from '../lib/utils'

/**
 * Contextual right rail (300px). Every widget derives its data from the store
 * — no hardcoded counts. `variant` picks which widgets render; optional
 * context ids narrow the messages / profile / community / business variants.
 */

export type RightRailVariant = 'home' | 'profile' | 'messages' | 'community' | 'workspace' | 'business'

export interface RightSidebarProps {
  variant?: RightRailVariant
  /** Username of the profile being viewed (profile variant). Defaults to me. */
  profileUsername?: string
  conversationId?: string
  communityId?: string
  businessId?: string
  className?: string
}

function Widget({ title, icon, children, action }: { title: string; icon: React.ReactNode; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex min-w-0 items-center gap-2 text-sm font-bold">{icon}<span className="truncate">{title}</span></h2>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </Card>
  )
}

function UserRow({ userId, action }: { userId: string; action?: React.ReactNode }) {
  const { state } = useStore()
  const u = state.users.find((x) => x.id === userId)
  if (!u) return null
  return (
    <li className="flex items-center gap-2.5">
      <Link to={`/profile/${u.username}`} className="shrink-0"><Avatar user={u} size={36} /></Link>
      <Link to={`/profile/${u.username}`} className="min-w-0 flex-1">
        <span className="flex items-center gap-1 truncate text-sm font-semibold">{u.displayName}{u.verified && <VerifiedBadge size={13} />}</span>
        <span className="block truncate text-xs text-textgrey">@{u.username} · {u.followers.length} followers</span>
      </Link>
      {action}
    </li>
  )
}

export default function RightSidebar({ variant = 'home', profileUsername, conversationId, communityId, businessId, className }: RightSidebarProps) {
  const { state, me, follow, unfollow, joinCommunity, rsvpEvent, cancelRsvpEvent, toggleMute, toggleArchive } = useStore()
  const navigate = useNavigate()
  const [query, setQuery] = React.useState('')

  const trending = React.useMemo(() => getTrendingHashtags(state.posts), [state.posts])
  const whoToFollow = React.useMemo(
    () =>
      state.users
        .filter((u) => u.id !== me?.id && u.status === 'active' && !(me?.following ?? []).includes(u.id))
        .sort((a, b) => b.followers.length - a.followers.length)
        .slice(0, 3),
    [state.users, me],
  )
  const communitiesToJoin = React.useMemo(
    () =>
      state.communities
        .filter((c) => !c.members.some((m) => m.userId === me?.id))
        .sort((a, b) => b.members.length - a.members.length)
        .slice(0, 3),
    [state.communities, me],
  )
  const liveRooms = state.liveRooms.filter((r) => r.live).slice(0, 3)
  const upcomingEvents = React.useMemo(
    () =>
      state.events
        .filter((e) => new Date(e.startAt).getTime() >= Date.now())
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
        .slice(0, 3),
    [state.events],
  )
  const announcements = [...state.announcements].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 3)
  const userById = (id: string) => state.users.find((u) => u.id === id)

  const doSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)
  }

  // ---- Profile variant data ----
  const profileUser = profileUsername ? state.users.find((u) => u.username === profileUsername) : me
  const mutualFollowers = React.useMemo(() => {
    if (!profileUser) return []
    return state.users.filter((u) => u.id !== profileUser.id && profileUser.followers.includes(u.id) && profileUser.following.includes(u.id)).slice(0, 3)
  }, [state.users, profileUser])
  const relatedAccounts = React.useMemo(() => {
    if (!profileUser) return []
    const mine = new Set(profileUser.interests ?? [])
    return state.users
      .filter((u) => u.id !== profileUser.id && u.status === 'active' && !(profileUser.following ?? []).includes(u.id) && (u.interests ?? []).some((i) => mine.has(i)))
      .sort((a, b) => b.followers.length - a.followers.length)
      .slice(0, 3)
  }, [state.users, profileUser])

  // ---- Messages variant data ----
  const conversation = conversationId ? state.conversations.find((c) => c.id === conversationId) : undefined
  const conversationMessages = conversationId ? state.messages.filter((m) => m.conversationId === conversationId && !m.deleted) : []
  const sharedMediaCount = conversationMessages.filter((m) => m.kind === 'image' || m.kind === 'file' || !!m.attachmentUrl).length

  // ---- Community variant data ----
  const recommendedCommunities = React.useMemo(
    () =>
      state.communities
        .filter((c) => c.id !== communityId && !c.members.some((m) => m.userId === me?.id))
        .sort((a, b) => b.members.length - a.members.length)
        .slice(0, 5),
    [state.communities, communityId, me],
  )

  // ---- Workspace variant data ----
  const recentTasks = React.useMemo(
    () =>
      state.projects
        .flatMap((p) => p.tasks.map((t) => ({ project: p, task: t })))
        .filter(({ task }) => task.status !== 'done')
        .slice(0, 5),
    [state.projects],
  )

  // ---- Business variant data ----
  const myBusinesses = state.businesses.filter((b) => b.ownerId === me?.id)
  const shownBusiness = businessId ? state.businesses.find((b) => b.id === businessId) : myBusinesses[0]
  const myInvoices = state.invoices.filter((i) => i.userId === me?.id)
  const paidInvoices = myInvoices.filter((i) => i.status === 'paid')
  const totalPaid = paidInvoices.reduce((n, i) => n + i.amount, 0)

  return (
    <aside className={cx('flex w-[300px] flex-col gap-4 overflow-y-auto', className)} aria-label="Context">
      {variant === 'home' && (
        <>
          <form onSubmit={doSearch} className="relative" role="search">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search MUSK"
              aria-label="Search MUSK"
              className="w-full rounded-full border border-border bg-mist py-2.5 pl-10 pr-4 text-sm dark:border-navy-700 dark:bg-navy-800"
            />
          </form>

          <Widget title="Trending on MUSK" icon={<TrendingUp size={16} className="shrink-0 text-royal" />}>
            {trending.length === 0 ? (
              <p className="text-sm text-textgrey">No trending topics yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {trending.map(({ tag, count }) => (
                  <li key={tag}>
                    <Link to={`/search?q=${encodeURIComponent(tag)}`} className="block rounded-lg px-1 py-0.5 hover:bg-mist dark:hover:bg-navy-800">
                      <span className="block truncate text-sm font-semibold text-navy-900 dark:text-white">{tag}</span>
                      <span className="block text-xs text-textgrey">{count} {count === 1 ? 'post' : 'posts'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Widget>

          <Widget title="Who to follow" icon={<Users size={16} className="shrink-0 text-royal" />}>
            {whoToFollow.length === 0 ? (
              <p className="text-sm text-textgrey">You follow everyone here.</p>
            ) : (
              <ul className="space-y-3">
                {whoToFollow.map((u) => {
                  const following = (me?.following ?? []).includes(u.id)
                  return (
                    <UserRow
                      key={u.id}
                      userId={u.id}
                      action={
                        <Btn variant={following ? 'secondary' : 'primary'} className="!px-3 !py-1.5 !text-xs" onClick={() => (following ? unfollow(u.id) : follow(u.id))}>
                          {following ? 'Following' : 'Follow'}
                        </Btn>
                      }
                    />
                  )
                })}
              </ul>
            )}
          </Widget>

          <Widget title="Communities to join" icon={<Users size={16} className="shrink-0 text-royal" />}>
            {communitiesToJoin.length === 0 ? (
              <p className="text-sm text-textgrey">You are in every community.</p>
            ) : (
              <ul className="space-y-3">
                {communitiesToJoin.map((c) => (
                  <li key={c.id} className="flex items-center gap-2.5">
                    <Link to={`/communities/${c.id}`} className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{c.name}</span>
                      <span className="block truncate text-xs text-textgrey">{c.members.length} members · {c.category}</span>
                    </Link>
                    <Btn variant="secondary" className="!px-3 !py-1.5 !text-xs" onClick={() => joinCommunity(c.id)}>Join</Btn>
                  </li>
                ))}
              </ul>
            )}
          </Widget>

          {state.featureFlags.liveRooms && (
            <Widget title="Live now" icon={<Radio size={16} className="shrink-0 text-royal" />} action={<Link to="/live" className="text-xs font-semibold text-royal hover:underline">See all</Link>}>
              {liveRooms.length === 0 ? (
                <p className="text-sm text-textgrey">No rooms are live right now.</p>
              ) : (
                <ul className="space-y-3">
                  {liveRooms.map((r) => {
                    const host = userById(r.hostId)
                    return (
                      <li key={r.id}>
                        <Link to="/live" className="block rounded-lg px-1 py-0.5 hover:bg-mist dark:hover:bg-navy-800">
                          <span className="flex items-center gap-1.5 text-sm font-semibold text-navy-900 dark:text-white">
                            <span className="h-2 w-2 shrink-0 animate-pulseDot rounded-full bg-success" aria-hidden="true" />
                            <span className="min-w-0 truncate">{r.title}</span>
                          </span>
                          <span className="block truncate text-xs text-textgrey">{host?.displayName ?? 'Unknown host'} · {r.audienceIds.length + r.speakers.length} listening</span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Widget>
          )}

          {state.featureFlags.events && (
            <Widget title="Upcoming events" icon={<Calendar size={16} className="shrink-0 text-royal" />} action={<Link to="/events" className="text-xs font-semibold text-royal hover:underline">See all</Link>}>
              {upcomingEvents.length === 0 ? (
                <p className="text-sm text-textgrey">No upcoming events.</p>
              ) : (
                <ul className="space-y-3">
                  {upcomingEvents.map((e) => {
                    const rsvpd = e.rsvpIds.includes(me?.id ?? '')
                    return (
                      <li key={e.id} className="flex items-center gap-2.5">
                        <Link to={`/events/${e.id}`} className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{e.title}</span>
                          <span className="block truncate text-xs text-textgrey">{new Date(e.startAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {e.rsvpIds.length} going</span>
                        </Link>
                        <Btn variant={rsvpd ? 'secondary' : 'primary'} className="!px-3 !py-1.5 !text-xs" onClick={() => (rsvpd ? cancelRsvpEvent(e.id) : rsvpEvent(e.id))}>
                          {rsvpd ? 'Going' : 'RSVP'}
                        </Btn>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Widget>
          )}

          <Widget title="MUSK news" icon={<Megaphone size={16} className="shrink-0 text-royal" />}>
            {announcements.length === 0 ? (
              <p className="text-sm text-textgrey">No announcements yet.</p>
            ) : (
              <ul className="space-y-3">
                {announcements.map((a) => (
                  <li key={a.id}>
                    <span className="block text-sm font-semibold">{a.title}</span>
                    <span className="block text-xs text-textgrey">{timeAgo(a.createdAt)}</span>
                    <span className="mt-0.5 block text-sm text-slate-600 dark:text-slate-300">{a.body}</span>
                  </li>
                ))}
              </ul>
            )}
          </Widget>

          <nav className="flex flex-wrap gap-x-3 gap-y-1 px-2 text-xs text-textgrey" aria-label="Footer">
            <Link to="/about" className="hover:underline">About</Link>
            <Link to="/terms" className="hover:underline">Terms</Link>
            <Link to="/privacy" className="hover:underline">Privacy</Link>
            <Link to="/help" className="hover:underline">Help</Link>
            {/* No /accessibility route exists yet; Help covers accessibility support. */}
            <Link to="/help" className="hover:underline">Accessibility</Link>
            <Link to="/developers" className="hover:underline">Developers</Link>
            <Link to="/contact" className="hover:underline">Contact</Link>
            <span className="w-full">© 2026 MUSK</span>
          </nav>
        </>
      )}

      {variant === 'profile' && (
        <>
          <Widget title="Mutual followers" icon={<Users size={16} className="shrink-0 text-royal" />}>
            {mutualFollowers.length === 0 ? (
              <p className="text-sm text-textgrey">No mutual followers yet.</p>
            ) : (
              <ul className="space-y-3">
                {mutualFollowers.map((u) => <UserRow key={u.id} userId={u.id} />)}
              </ul>
            )}
          </Widget>
          <Widget title="Related accounts" icon={<UserSearch size={16} className="shrink-0 text-royal" />}>
            {relatedAccounts.length === 0 ? (
              <p className="text-sm text-textgrey">No related accounts found.</p>
            ) : (
              <ul className="space-y-3">
                {relatedAccounts.map((u) => {
                  const following = (me?.following ?? []).includes(u.id)
                  return (
                    <UserRow
                      key={u.id}
                      userId={u.id}
                      action={
                        <Btn variant={following ? 'secondary' : 'primary'} className="!px-3 !py-1.5 !text-xs" onClick={() => (following ? unfollow(u.id) : follow(u.id))}>
                          {following ? 'Following' : 'Follow'}
                        </Btn>
                      }
                    />
                  )
                })}
              </ul>
            )}
          </Widget>
        </>
      )}

      {variant === 'messages' && (
        <>
          {!conversation ? (
            <Card className="p-4">
              <EmptyState icon={<MessageCircle size={24} />} title="No conversation selected" body="Pick a conversation to see its details here." />
            </Card>
          ) : (
            <>
              <Widget title="Conversation details" icon={<Users size={16} className="shrink-0 text-royal" />}>
                <ul className="space-y-3">
                  {conversation.memberIds.map((id) => <UserRow key={id} userId={id} />)}
                </ul>
                <p className="mt-3 flex items-center gap-2 text-sm text-textgrey">
                  <Paperclip size={15} className="shrink-0" /> {sharedMediaCount} shared {sharedMediaCount === 1 ? 'file' : 'files'}
                </p>
                <p className="mt-1 text-xs text-textgrey">Created {timeAgo(conversation.createdAt)}</p>
              </Widget>
              <Widget title="Conversation settings" icon={<Bell size={16} className="shrink-0 text-royal" />}>
                <div className="space-y-2">
                  <Btn variant="secondary" className="w-full justify-start" onClick={() => toggleMute(conversation.id)}>
                    {conversation.muted ? <VolumeX size={16} /> : <BellOff size={16} />} {conversation.muted ? 'Unmute notifications' : 'Mute notifications'}
                  </Btn>
                  <Btn variant="secondary" className="w-full justify-start" onClick={() => toggleArchive(conversation.id)}>
                    <Archive size={16} /> {conversation.archived ? 'Unarchive conversation' : 'Archive conversation'}
                  </Btn>
                </div>
              </Widget>
            </>
          )}
        </>
      )}

      {variant === 'community' && (
        <Widget title="Recommended communities" icon={<Users size={16} className="shrink-0 text-royal" />} action={<Link to="/communities" className="text-xs font-semibold text-royal hover:underline">See all</Link>}>
          {recommendedCommunities.length === 0 ? (
            <p className="text-sm text-textgrey">You have joined every community.</p>
          ) : (
            <ul className="space-y-3">
              {recommendedCommunities.map((c) => (
                <li key={c.id} className="flex items-center gap-2.5">
                  <Link to={`/communities/${c.id}`} className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{c.name}</span>
                    <span className="block truncate text-xs text-textgrey">{c.members.length} members · {c.category}</span>
                  </Link>
                  <Btn variant="secondary" className="!px-3 !py-1.5 !text-xs" onClick={() => joinCommunity(c.id)}>Join</Btn>
                </li>
              ))}
            </ul>
          )}
        </Widget>
      )}

      {variant === 'workspace' && (
        <>
          <Widget title="Recent tasks" icon={<CheckSquare size={16} className="shrink-0 text-royal" />} action={<Link to="/workspace" className="text-xs font-semibold text-royal hover:underline">Open workspace</Link>}>
            {recentTasks.length === 0 ? (
              <p className="text-sm text-textgrey">No open tasks. Create a project to get started.</p>
            ) : (
              <ul className="space-y-2.5">
                {recentTasks.map(({ project, task }) => (
                  <li key={task.id}>
                    <Link to={`/workspace/${project.id}`} className="block rounded-lg px-1 py-0.5 hover:bg-mist dark:hover:bg-navy-800">
                      <span className="block truncate text-sm font-semibold">{task.title}</span>
                      <span className="block truncate text-xs text-textgrey">{project.name} · {task.status === 'doing' ? 'In progress' : 'To do'}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Widget>
          <Widget title="Your teams" icon={<Folder size={16} className="shrink-0 text-royal" />}>
            {state.teams.length === 0 ? (
              <p className="text-sm text-textgrey">No teams yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {state.teams.slice(0, 5).map((t) => {
                  const projectCount = state.projects.filter((p) => p.teamId === t.id).length
                  return (
                    <li key={t.id}>
                      <Link to="/workspace" className="block rounded-lg px-1 py-0.5 hover:bg-mist dark:hover:bg-navy-800">
                        <span className="block truncate text-sm font-semibold">{t.name}</span>
                        <span className="block truncate text-xs text-textgrey">{t.memberIds.length} members · {projectCount} {projectCount === 1 ? 'project' : 'projects'}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </Widget>
        </>
      )}

      {variant === 'business' && (
        <>
          <Widget title="Business overview" icon={<LayoutDashboard size={16} className="shrink-0 text-royal" />} action={<Link to="/business" className="text-xs font-semibold text-royal hover:underline">Dashboard</Link>}>
            {!shownBusiness ? (
              <p className="text-sm text-textgrey">You have no business profile yet.</p>
            ) : (
              <dl className="space-y-2 text-sm">
                <div className="flex items-center justify-between"><dt className="text-textgrey">{shownBusiness.name} · catalogue</dt><dd className="font-bold">{shownBusiness.catalogue.length} items</dd></div>
                <div className="flex items-center justify-between"><dt className="text-textgrey">Team members</dt><dd className="font-bold">{shownBusiness.teamMemberIds.length}</dd></div>
                <div className="flex items-center justify-between"><dt className="text-textgrey">Announcements</dt><dd className="font-bold">{shownBusiness.announcements.length}</dd></div>
                <div className="flex items-center justify-between"><dt className="text-textgrey">Paid invoices</dt><dd className="font-bold">{paidInvoices.length}</dd></div>
                <div className="flex items-center justify-between"><dt className="text-textgrey">Total paid</dt><dd className="font-bold">${totalPaid.toFixed(2)}</dd></div>
              </dl>
            )}
          </Widget>
          <Widget title="Shortcuts" icon={<Zap size={16} className="shrink-0 text-royal" />}>
            <div className="flex flex-col gap-2">
              <Btn variant="secondary" className="w-full justify-start" onClick={() => navigate('/business')}>Business dashboard</Btn>
              <Btn variant="secondary" className="w-full justify-start" onClick={() => navigate('/premium')}>Plans &amp; pricing</Btn>
              <Btn variant="secondary" className="w-full justify-start" onClick={() => navigate('/settings/billing')}>Billing settings</Btn>
            </div>
          </Widget>
        </>
      )}
    </aside>
  )
}
