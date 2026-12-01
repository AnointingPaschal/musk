import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Bot, CalendarDays, Flag, Hash, Megaphone, Mic, Plus, Search, Settings, Shield,
  Trash2, Users, Video, FolderOpen, Image as ImageIcon, CalendarClock, Lock, Globe,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { useCommunities } from '../lib/queries'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, Stat, Textarea, Toggle } from '../components/ui'
import { cx, uid } from '../lib/utils'
import type { Channel, Community, Post } from '../lib/types'

type ChannelType = Channel['type']

/** Live-API communities report a member count instead of a roster. */
const memberCountOf = (c: Community) => c.memberCount ?? c.members.length
const ALL_CHANNEL_TYPES: { type: ChannelType; label: string; icon: typeof Hash }[] = [
  { type: 'text', label: 'Discussion', icon: Hash },
  { type: 'announcement', label: 'Announcements', icon: Megaphone },
  { type: 'media', label: 'Media', icon: ImageIcon },
  { type: 'voice', label: 'Voice', icon: Mic },
  { type: 'video', label: 'Video', icon: Video },
  { type: 'events', label: 'Events', icon: CalendarClock },
  { type: 'resources', label: 'Resources', icon: FolderOpen },
]
const CHANNEL_TYPE_LABEL: Record<ChannelType, string> = {
  text: 'Discussion', announcement: 'Announcements', media: 'Media', voice: 'Voice', video: 'Video', events: 'Events', resources: 'Resources',
}
const CHANNEL_ICON: Record<ChannelType, typeof Hash> = {
  text: Hash, announcement: Megaphone, media: ImageIcon, voice: Mic, video: Video, events: CalendarClock, resources: FolderOpen,
}

interface CommunityExtras { slug?: string; logoUrl?: string; coverUrl?: string; isPrivate?: boolean; rules?: string[]; guidelines?: string; joinQuestions?: string[]; slowModeSec?: number }
interface LocalChannel { id: string; communityId: string; name: string; description: string; type: ChannelType }

function loadJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback } catch { return fallback }
}
function saveJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage unavailable */ }
}
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

function PostRow({ post }: { post: Post }) {
  const { state, me, toggleLike, addComment, toggleRepost, toggleSave, votePoll, reportPost, pushToast } = useStore()
  const author = state.users.find((u) => u.id === post.authorId)
  const [showComments, setShowComments] = useState(false)
  const [commentText, setCommentText] = useState('')
  if (!me || !author) return null
  const liked = post.likes.includes(me.id)
  const reposted = post.reposts.includes(me.id)
  const saved = post.savedBy.includes(me.id)
  const submit = () => {
    const t = commentText.trim()
    if (!t) return
    addComment(post.id, t)
    setCommentText('')
  }
  const totalVotes = post.poll ? post.poll.options.reduce((n, o) => n + o.votes.length, 0) : 0
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <Avatar user={author} size={40} />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
            <span className="font-bold">{author.displayName}</span>
            {author.verified && <span className="text-royal">✓</span>}
            <span className="text-slate-500 dark:text-slate-400">@{author.username} · {timeAgo(post.createdAt)}</span>
            {post.reported && <Badge tone="rose">Reported</Badge>}
          </p>
          <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">{post.text}</p>
          {post.imageUrl && <img src={post.imageUrl} alt="Post attachment" className="mt-2 max-h-72 w-full rounded-2xl object-cover" />}
          {post.poll && (
            <div className="mt-2 rounded-xl border border-border p-3 text-sm dark:border-navy-700">
              <strong>{post.poll.question}</strong>
              <div className="mt-2 space-y-1.5">
                {post.poll.options.map((o) => (
                  <button key={o.id} onClick={() => votePoll(post.id, o.id)} className="block w-full rounded-lg bg-mist px-2.5 py-1.5 text-left dark:bg-navy-800" aria-pressed={o.votes.includes(me.id)}>
                    <span className="flex justify-between text-xs font-semibold"><span>{o.label}</span><span>{o.votes.length} · {totalVotes > 0 ? Math.round((o.votes.length / totalVotes) * 100) : 0}%</span></span>
                    <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-navy-700"><span className="block h-full rounded-full bg-royal" style={{ width: `${totalVotes > 0 ? (o.votes.length / totalVotes) * 100 : 0}%` }} /></span>
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-slate-500">{totalVotes} vote{totalVotes === 1 ? '' : 's'} · poll ends {timeAgo(post.poll.endsAt)}</p>
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1 text-sm">
            <button type="button" onClick={() => toggleLike(post.id)} aria-pressed={liked} aria-label="Like" className={cx('rounded-full px-2.5 py-1 font-medium', liked ? 'text-rose-600' : 'text-slate-500 dark:text-slate-400')}>♥ {post.likes.length}</button>
            <button type="button" onClick={() => setShowComments((v) => !v)} aria-label="Comments" aria-expanded={showComments} className="rounded-full px-2.5 py-1 font-medium text-slate-500 dark:text-slate-400">💬 {post.comments.length}</button>
            <button type="button" onClick={() => toggleRepost(post.id)} aria-pressed={reposted} aria-label="Repost" className={cx('rounded-full px-2.5 py-1 font-medium', reposted ? 'text-success' : 'text-slate-500 dark:text-slate-400')}>↻ {post.reposts.length}</button>
            <button type="button" onClick={() => toggleSave(post.id)} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save post'} className={cx('rounded-full px-2.5 py-1 font-medium', saved ? 'text-royal' : 'text-slate-500 dark:text-slate-400')}>{saved ? '★ Saved' : '☆ Save'}</button>
            <button type="button" onClick={() => { reportPost(post.id, 'Reported from community'); pushToast({ title: 'Post reported', body: 'Added to the community moderation queue.', kind: 'info' }) }} aria-label="Report post" className="rounded-full px-2.5 py-1 font-medium text-slate-500 dark:text-slate-400"><Flag size={14} className="inline" /> Report</button>
          </div>
          {showComments && (
            <div className="mt-2 space-y-2 border-t border-slate-100 pt-2 dark:border-navy-800">
              {post.comments.map((c) => {
                const cu = state.users.find((u) => u.id === c.authorId)
                if (!cu) return null
                return (
                  <div key={c.id} className="flex items-start gap-2">
                    <Avatar user={cu} size={28} />
                    <div className="rounded-2xl bg-mist px-3 py-1.5 text-sm dark:bg-navy-800"><strong className="text-xs">{cu.displayName}</strong><p>{c.text}</p></div>
                  </div>
                )
              })}
              <div className="flex gap-2">
                <Input value={commentText} onChange={(e) => setCommentText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit() }} placeholder="Write a comment…" aria-label="Write a comment" />
                <Btn onClick={submit} disabled={!commentText.trim()} className="shrink-0 px-3">Reply</Btn>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

export default function CommunitiesPage() {
  const { state, me, createCommunity, joinCommunity, leaveCommunity, createChannel, removeMember, createPost, pushToast, installBot, removeBot, createEvent, rsvpEvent, resolveReport, removePost, setUserRole, adminAction } = useStore()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  // Communities come through TanStack Query (src/lib/queries.ts): live API
  // when it is reachable, demo data from the store when it is not.
  const communitiesQuery = useCommunities()
  const communities = communitiesQuery.data ?? state.communities
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [ranking, setRanking] = useState<'members' | 'activity' | 'newest'>('members')
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newCategory, setNewCategory] = useState('Design')
  const [newLogo, setNewLogo] = useState('')
  const [newCover, setNewCover] = useState('')
  const [newPrivate, setNewPrivate] = useState(false)
  const [newRules, setNewRules] = useState('')
  const [newGuidelines, setNewGuidelines] = useState('')
  const [newQuestions, setNewQuestions] = useState('')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [channelName, setChannelName] = useState('')
  const [channelType, setChannelType] = useState<ChannelType>('text')
  const [selectedChannelId, setSelectedChannelId] = useState<string | null>(null)
  const [detailTab, setDetailTab] = useState<'posts' | 'members' | 'events' | 'moderation' | 'analytics' | 'bots'>('posts')
  const [composerText, setComposerText] = useState('')
  const [composerPoll, setComposerPoll] = useState(false)
  const [pollQ, setPollQ] = useState('')
  const [pollOpts, setPollOpts] = useState(['', ''])
  const [inviteOpen, setInviteOpen] = useState(false)
  const [eventTitle, setEventTitle] = useState('')
  const [eventStart, setEventStart] = useState('')
  const [eventEnd, setEventEnd] = useState('')
  const [extras, setExtras] = useState<Record<string, CommunityExtras>>(() => loadJson<Record<string, CommunityExtras>>('musk-community-extras', {}))
  const [localChannels, setLocalChannels] = useState<LocalChannel[]>(() => loadJson<LocalChannel[]>('musk-local-channels', []))
  const [joinedBots, setJoinedBots] = useState<Record<string, string[]>>(() => loadJson<Record<string, string[]>>('musk-bot-welcomes', {}))

  const community = id ? communities.find((c) => c.id === id || c.slug === id || extras[c.id]?.slug === id) : undefined
  const categories = useMemo(() => ['All', ...Array.from(new Set(communities.map((c) => c.category)))], [communities])

  useEffect(() => {
    setSelectedChannelId(community?.channels[0]?.id ?? null)
    setDetailTab('posts')
    setComposerText('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  if (!me) return null

  const saveExtras = (next: Record<string, CommunityExtras>) => { setExtras(next); saveJson('musk-community-extras', next) }
  const saveLocalChannels = (next: LocalChannel[]) => { setLocalChannels(next); saveJson('musk-local-channels', next) }

  // ---------- Detail view ----------
  if (id) {
    if (!community) {
      return (
        <Card>
          <EmptyState icon={<Users size={26} />} title="Community not found" body="It may have been removed, or the link is wrong." action={<Btn onClick={() => navigate('/communities')}>Browse communities</Btn>} />
        </Card>
      )
    }
    const ex = extras[community.id] ?? {}
    const isPrivate = ex.isPrivate ?? community.isPrivate
    const rules = ex.rules ?? community.rules
    const joinQuestions = ex.joinQuestions ?? community.joinQuestions
    const slowModeSec = ex.slowModeSec ?? community.slowModeSec
    const slug = ex.slug ?? community.slug ?? slugify(community.name)
    const myMembership = community.members.find((m) => m.userId === me.id)
    const isMember = !!myMembership
    const isOwner = myMembership?.role === 'owner'
    const isAdmin = isOwner || myMembership?.role === 'admin'
    const allChannels: (Channel | LocalChannel)[] = [
      ...community.channels,
      ...localChannels.filter((c) => c.communityId === community.id),
    ]
    const channel = allChannels.find((c) => c.id === selectedChannelId) ?? allChannels[0]
    const channelPosts = [...state.posts]
      .filter((p) => p.communityId === community.id && p.channelId === channel?.id)
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
    const canPostInChannel = isMember && !(channel?.type === 'announcement' && !isAdmin)
    const communityPosts = state.posts.filter((p) => p.communityId === community.id)
    const communityEvents = state.events.filter((e) => e.communityId === community.id).sort((a, b) => a.startAt.localeCompare(b.startAt))
    const communityReports = state.reports.filter((r) => r.targetType === 'post' && communityPosts.some((p) => p.id === r.targetId))
    const installedBots = state.bots.filter((b) => b.installedCommunityIds.includes(community.id))
    const availableBots = state.bots.filter((b) => !b.installedCommunityIds.includes(community.id))
    const auditEntries = state.auditLog.slice(0, 20)
    const welcomeNotes = joinedBots[community.id] ?? []

    const submitChannelPost = () => {
      if (!channel || !composerText.trim()) return
      const poll = composerPoll && pollQ.trim() && pollOpts.filter((o) => o.trim()).length >= 2
        ? { question: pollQ.trim(), options: pollOpts.filter((o) => o.trim()).map((label) => ({ id: uid(), label: label.trim(), votes: [] as string[] })), endsAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString() }
        : undefined
      createPost(composerText.trim(), { communityId: community.id, channelId: channel.id, poll })
      setComposerText(''); setComposerPoll(false); setPollQ(''); setPollOpts(['', ''])
      pushToast({ title: 'Posted to the community', kind: 'success' })
    }

    const doJoin = () => {
      joinCommunity(community.id)
      const botsHere = state.bots.filter((b) => b.installedCommunityIds.includes(community.id))
      if (botsHere.length > 0) {
        const notes = botsHere.map((b) => `${b.name}: Welcome to ${community.name}! Please read the rules${rules.length ? ` — ${rules[0]}` : ''} — and say hello in #general.`)
        const next = { ...joinedBots, [community.id]: [...(joinedBots[community.id] ?? []), ...notes] }
        setJoinedBots(next); saveJson('musk-bot-welcomes', next)
        pushToast({ title: `Welcome to ${community.name}`, body: `${botsHere[0].name} (automated) greeted you.`, kind: 'success' })
      } else {
        pushToast({ title: `Welcome to ${community.name}`, kind: 'success' })
      }
    }

    const submitChannel = () => {
      if (!channelName.trim()) { pushToast({ title: 'Give the channel a name', kind: 'error' }); return }
      const name = channelName.trim().toLowerCase().replace(/\s+/g, '-')
      if (channelType === 'text' || channelType === 'announcement') {
        createChannel(community.id, name, channelType)
      } else {
        // The store only supports text/announcement channels; other types are kept on this device.
        saveLocalChannels([...localChannels, { id: `local-${uid()}`, communityId: community.id, name, description: '', type: channelType }])
      }
      setChannelName('')
      pushToast({ title: 'Channel created', body: `#${name} (${CHANNEL_TYPE_LABEL[channelType]})`, kind: 'success' })
    }

    const submitEvent = () => {
      if (!eventTitle.trim() || !eventStart || !eventEnd) { pushToast({ title: 'Fill in the event title and times', kind: 'error' }); return }
      createEvent(eventTitle.trim(), new Date(eventStart).toISOString(), new Date(eventEnd).toISOString(), { communityId: community.id })
      setEventTitle(''); setEventStart(''); setEventEnd('')
    }

    const inviteLink = `${window.location.origin}/communities/${slug}?invite=${community.id.slice(0, 6)}`

    return (
      <div>
        <button type="button" onClick={() => navigate('/communities')} className="text-sm font-semibold text-royal">← All communities</button>
        <Card className="mt-3 overflow-hidden">
          {ex.coverUrl ? (
            <img src={ex.coverUrl} alt={`${community.name} cover`} className="h-24 w-full object-cover" />
          ) : (
            <div className="h-24 w-full bg-navy-900" aria-hidden="true" />
          )}
          <div className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {ex.logoUrl ? <img src={ex.logoUrl} alt={`${community.name} logo`} className="h-12 w-12 rounded-xl object-cover" /> : <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-lg font-bold text-white">{community.name.slice(0, 1)}</span>}
                <div>
                  <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">{community.name}
                    {isPrivate ? <Badge tone="slate"><Lock size={11} /> Private</Badge> : <Badge tone="royal"><Globe size={11} /> Public</Badge>}
                  </h1>
                  <p className="mt-1 max-w-xl text-sm text-slate-500 dark:text-slate-400">{community.description}</p>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                    <Badge tone="royal">{community.category}</Badge>
                    <span className="inline-flex items-center gap-1"><Users size={14} /> {memberCountOf(community)} member{memberCountOf(community) === 1 ? '' : 's'}</span>
                    <span>· {allChannels.length} channel{allChannels.length === 1 ? '' : 's'}</span>
                    <span>· /{slug}</span>
                    {slowModeSec != null && slowModeSec > 0 && <span>· Slow mode {slowModeSec}s</span>}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <Btn variant="outline" onClick={() => setSettingsOpen(true)} aria-label="Community settings"><Settings size={16} /> Settings</Btn>
                )}
                <Btn variant="outline" onClick={() => setInviteOpen(true)}>Invite</Btn>
                {isOwner ? (
                  <Btn variant="outline" disabled>You own this community</Btn>
                ) : isMember ? (
                  <Btn variant="outline" onClick={() => { leaveCommunity(community.id); pushToast({ title: `You left ${community.name}`, kind: 'info' }) }}>Leave</Btn>
                ) : (
                  <Btn onClick={doJoin}>Join community</Btn>
                )}
              </div>
            </div>
            {rules.length > 0 && (
              <div className="mt-4 rounded-xl bg-mist p-3 dark:bg-navy-800">
                <p className="text-xs font-bold uppercase tracking-wide text-textgrey">Community rules</p>
                <ul className="mt-1.5 space-y-0.5 text-sm text-slate-600 dark:text-slate-300">
                  {rules.map((r, i) => <li key={i}>• {r}</li>)}
                </ul>
                {ex.guidelines && <p className="mt-2 text-sm text-slate-600 dark:text-slate-300"><span className="font-semibold">Guidelines:</span> {ex.guidelines}</p>}
              </div>
            )}
            {welcomeNotes.length > 0 && (
              <div className="mt-3 space-y-2">
                {welcomeNotes.map((n, i) => (
                  <div key={i} className="flex items-start gap-2.5 rounded-xl border border-border bg-lightblue p-3 dark:border-navy-700 dark:bg-navy-800">
                    <Bot size={18} className="mt-0.5 shrink-0 text-royal" />
                    <p className="text-sm"><span className="font-semibold">Automated bot</span> · <span className="text-slate-600 dark:text-slate-300">{n}</span></p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Community">
          {(['posts', 'members', 'events', 'moderation', 'analytics', 'bots'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={detailTab === t} onClick={() => setDetailTab(t)} className={cx('rounded-full px-4 py-2 text-sm font-semibold capitalize', detailTab === t ? 'bg-navy-900 text-white shadow-soft dark:bg-royal' : 'border border-border bg-white text-slate-600 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300')}>
              {t === 'posts' ? 'Channels & posts' : t === 'members' ? `Members (${memberCountOf(community)})` : t === 'moderation' ? `Moderation (${communityReports.filter((r) => r.status === 'open').length})` : t}
            </button>
          ))}
        </div>

        {detailTab === 'members' && (
          <Card className="mt-4 p-4">
            <h2 className="text-base font-bold">Member directory</h2>
            <ul className="mt-3 divide-y divide-slate-100 dark:divide-navy-800">
              {community.members.map((m) => {
                const u = state.users.find((x) => x.id === m.userId)
                if (!u) return null
                const banned = community.bannedIds.includes(u.id)
                const muted = community.mutedIds.includes(u.id)
                return (
                  <li key={m.userId} className="flex items-center gap-3 py-3">
                    <Avatar user={u} size={40} showOnline />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-semibold">{u.displayName}{u.verified && <span className="text-royal">✓</span>}
                        <Badge tone={m.role === 'owner' ? 'royal' : m.role === 'admin' ? 'lightblue' : 'slate'}>{m.role}</Badge>
                        {banned && <Badge tone="rose">Banned</Badge>}
                        {muted && <Badge tone="amber">Muted</Badge>}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">@{u.username} · joined {timeAgo(community.createdAt)}</p>
                    </div>
                    {isAdmin && m.role !== 'owner' && m.userId !== me.id && (
                      <div className="flex items-center gap-1.5">
                        <select aria-label={`Platform role for ${u.displayName}`} value={u.role} onChange={(e) => { setUserRole(u.id, e.target.value as typeof u.role); pushToast({ title: `Platform role updated for ${u.displayName}`, kind: 'success' }) }} className="rounded-lg border border-border bg-white px-2 py-1.5 text-xs dark:border-navy-700 dark:bg-navy-800">
                          <option value="user">user</option><option value="moderator">moderator</option><option value="support">support</option><option value="admin">admin</option>
                        </select>
                        <Btn variant="ghost" className="text-rose-600" onClick={() => { removeMember(community.id, m.userId); pushToast({ title: `${u.displayName} was removed`, kind: 'info' }) }}><Trash2 size={15} /> Remove</Btn>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="mt-3 text-xs text-slate-500">Community member roles (owner / admin / member) are shown as stored. There is no store method to change a community role yet — the dropdown above changes the platform role, which moderators use across MUSK.</p>
          </Card>
        )}

        {detailTab === 'events' && (
          <Card className="mt-4 p-4">
            <h2 className="text-base font-bold">Community events</h2>
            {communityEvents.length === 0 && <p className="mt-2 text-sm text-slate-500">No events yet for this community.</p>}
            <ul className="mt-3 space-y-3">
              {communityEvents.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                  <CalendarDays size={18} className="text-royal" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{e.title}</p>
                    <p className="text-xs text-slate-500">{new Date(e.startAt).toLocaleString()} – {new Date(e.endAt).toLocaleString()} · {e.rsvpIds.length} going</p>
                  </div>
                  <Btn variant={e.rsvpIds.includes(me.id) ? 'secondary' : 'outline'} className="!py-1.5 text-xs" onClick={() => rsvpEvent(e.id)}>{e.rsvpIds.includes(me.id) ? 'Going ✓' : 'RSVP'}</Btn>
                </li>
              ))}
            </ul>
            {isMember && (
              <div className="mt-4 space-y-3 rounded-xl bg-mist p-4 dark:bg-navy-800">
                <h3 className="text-sm font-bold">Create an event</h3>
                <Input value={eventTitle} onChange={(e) => setEventTitle(e.target.value)} placeholder="Event title" aria-label="Event title" />
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><Label htmlFor="ev-start">Starts</Label><Input id="ev-start" type="datetime-local" value={eventStart} onChange={(e) => setEventStart(e.target.value)} /></div>
                  <div><Label htmlFor="ev-end">Ends</Label><Input id="ev-end" type="datetime-local" value={eventEnd} onChange={(e) => setEventEnd(e.target.value)} /></div>
                </div>
                <Btn onClick={submitEvent} disabled={!eventTitle.trim() || !eventStart || !eventEnd}>Create event</Btn>
              </div>
            )}
          </Card>
        )}

        {detailTab === 'moderation' && (
          <div className="mt-4 space-y-4">
            <Card className="p-4">
              <h2 className="flex items-center gap-2 text-base font-bold"><Shield size={18} className="text-royal" /> Moderation queue</h2>
              {communityReports.length === 0 && <p className="mt-2 text-sm text-slate-500">No reported posts in this community. Reports from the feed appear here for admins to resolve.</p>}
              <ul className="mt-3 space-y-2">
                {communityReports.map((r) => {
                  const post = communityPosts.find((p) => p.id === r.targetId)
                  const reporter = state.users.find((u) => u.id === r.reporterId)
                  return (
                    <li key={r.id} className="rounded-xl border border-border p-3 dark:border-navy-700">
                      <p className="text-sm"><span className="font-semibold">{reporter?.displayName ?? 'Someone'}</span> reported a post: “{r.reason}” · <Badge tone={r.status === 'open' ? 'amber' : 'green'}>{r.status}</Badge></p>
                      {post && <p className="mt-1 truncate text-xs text-slate-500">{post.text}</p>}
                      {isAdmin && r.status === 'open' && (
                        <div className="mt-2 flex gap-2">
                          <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => resolveReport(r.id, 'resolved')}>Resolve</Btn>
                          <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => resolveReport(r.id, 'dismissed')}>Dismiss</Btn>
                          {post && <Btn variant="danger" className="!py-1.5 text-xs" onClick={() => { removePost(post.id); pushToast({ title: 'Post removed', kind: 'info' }) }}>Remove post</Btn>}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-mist p-3 dark:bg-navy-800">
                  <p className="text-xs font-bold uppercase tracking-wide text-textgrey">Banned members ({community.bannedIds.length})</p>
                  {community.bannedIds.length === 0 ? <p className="mt-1 text-sm text-slate-500">Nobody is banned.</p> : community.bannedIds.map((id) => <p key={id} className="mt-1 text-sm">{state.users.find((u) => u.id === id)?.displayName ?? id}</p>)}
                </div>
                <div className="rounded-xl bg-mist p-3 dark:bg-navy-800">
                  <p className="text-xs font-bold uppercase tracking-wide text-textgrey">Muted members ({community.mutedIds.length})</p>
                  {community.mutedIds.length === 0 ? <p className="mt-1 text-sm text-slate-500">Nobody is muted.</p> : community.mutedIds.map((id) => <p key={id} className="mt-1 text-sm">{state.users.find((u) => u.id === id)?.displayName ?? id}</p>)}
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-500">Anti-spam: new members must answer the join questions, posts in announcement channels are admin-only{slowModeSec ? `, and slow mode (${slowModeSec}s between posts) applies where set` : ''}. Ban and mute actions need a store method — removal is available above; banning is listed as a store gap.</p>
            </Card>
            <Card className="p-4">
              <h2 className="text-base font-bold">Audit log</h2>
              {auditEntries.length === 0 ? <p className="mt-2 text-sm text-slate-500">No admin actions recorded yet.</p> : (
                <ul className="mt-3 space-y-2">
                  {auditEntries.map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-3 text-sm">
                      <span><span className="font-semibold">{a.action}</span> — {a.detail}</span>
                      <span className="shrink-0 text-xs text-slate-400">{timeAgo(a.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        )}

        {detailTab === 'analytics' && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Members" value={memberCountOf(community)} sub={`${community.members.filter((m) => m.role !== 'member').length} admins & owners`} />
            <Stat label="Posts" value={communityPosts.length} sub="In this community" />
            <Stat label="Channels" value={allChannels.length} sub={`${allChannels.filter((c) => c.type === 'announcement').length} announcement`} />
            <Stat label="Events" value={communityEvents.length} sub={`${communityEvents.reduce((n, e) => n + e.rsvpIds.length, 0)} RSVPs total`} />
          </div>
        )}

        {detailTab === 'bots' && (
          <div className="mt-4 space-y-4">
            <Card className="p-4">
              <h2 className="flex items-center gap-2 text-base font-bold"><Bot size={18} className="text-royal" /> Installed bots</h2>
              <p className="mt-1 text-xs text-slate-500">Bots are labelled <Badge tone="royal">Automated</Badge> everywhere they appear. When a member joins, installed bots post a welcome message on this page.</p>
              {installedBots.length === 0 && <p className="mt-3 text-sm text-slate-500">No bots installed yet.</p>}
              <ul className="mt-3 space-y-3">
                {installedBots.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ background: b.avatarColor }}><Bot size={18} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-semibold">{b.name} <Badge tone="royal">Automated</Badge></p>
                      <p className="text-xs text-slate-500">{b.description}</p>
                      <p className="mt-0.5 text-xs text-slate-400">Commands: {b.commands.join(' · ')}</p>
                    </div>
                    {isAdmin && <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => removeBot(b.id, community.id)}>Remove</Btn>}
                  </li>
                ))}
              </ul>
            </Card>
            {isAdmin && availableBots.length > 0 && (
              <Card className="p-4">
                <h2 className="text-base font-bold">Available bots</h2>
                <ul className="mt-3 space-y-3">
                  {availableBots.map((b) => (
                    <li key={b.id} className="flex items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full text-white" style={{ background: b.avatarColor }}><Bot size={18} /></span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-sm font-semibold">{b.name} <Badge tone="royal">Automated</Badge></p>
                        <p className="text-xs text-slate-500">{b.description}</p>
                      </div>
                      <Btn className="!py-1.5 text-xs" onClick={() => installBot(b.id, community.id)}>Install</Btn>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
          </div>
        )}

        {detailTab === 'posts' && (
          <div className="mt-4 grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
            <Card className="h-fit p-3">
              <h2 className="px-2 pb-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Channels</h2>
              {allChannels.length === 0 ? (
                <p className="px-2 py-2 text-sm text-slate-500 dark:text-slate-400">No channels yet.</p>
              ) : (
                <ul className="space-y-1">
                  {allChannels.map((ch) => {
                    const Icon = CHANNEL_ICON[ch.type]
                    return (
                      <li key={ch.id}>
                        <button type="button" onClick={() => setSelectedChannelId(ch.id)} aria-current={channel?.id === ch.id} className={cx('flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-sm font-medium', channel?.id === ch.id ? 'bg-lightblue text-royal dark:bg-navy-800' : 'text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800')}>
                          <Icon size={15} />
                          <span className="min-w-0 flex-1 truncate">{ch.name}</span>
                          <Badge tone="slate">{CHANNEL_TYPE_LABEL[ch.type]}</Badge>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>

            <div className="space-y-4">
              {channel ? (
                <>
                  <div className="flex items-center gap-2">
                    {(() => { const Icon = CHANNEL_ICON[channel.type]; return <Icon size={18} className="text-royal" /> })()}
                    <h2 className="text-lg font-bold">{channel.name}</h2>
                    {channel.description && <span className="truncate text-sm text-slate-500 dark:text-slate-400">— {channel.description}</span>}
                    <Badge tone="slate">{CHANNEL_TYPE_LABEL[channel.type]}</Badge>
                  </div>

                  {isMember ? (
                    canPostInChannel ? (
                      <Card className="p-4">
                        <div className="flex gap-3">
                          <Avatar user={me} size={40} />
                          <div className="flex-1">
                            <Textarea value={composerText} onChange={(e) => setComposerText(e.target.value)} rows={2} placeholder={`Share something in #${channel.name}…`} aria-label={`Post in ${channel.name}`} />
                            {composerPoll && (
                              <div className="mt-2 space-y-2 rounded-xl bg-mist p-3 dark:bg-navy-800">
                                <Input value={pollQ} onChange={(e) => setPollQ(e.target.value)} placeholder="Poll question" aria-label="Poll question" />
                                {pollOpts.map((o, i) => (
                                  <Input key={i} value={o} onChange={(e) => setPollOpts((prev) => prev.map((x, j) => j === i ? e.target.value : x))} placeholder={`Option ${i + 1}`} aria-label={`Poll option ${i + 1}`} />
                                ))}
                                <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => setPollOpts((prev) => [...prev, ''])}>Add option</Btn>
                              </div>
                            )}
                            <div className="mt-2 flex justify-between gap-2">
                              <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => setComposerPoll((v) => !v)}>{composerPoll ? 'Remove poll' : 'Add a poll'}</Btn>
                              <Btn onClick={submitChannelPost} disabled={!composerText.trim()}>Post</Btn>
                            </div>
                          </div>
                        </div>
                      </Card>
                    ) : (
                      <Card className="p-4"><p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><Megaphone size={16} className="text-amber-500" /> Only community owners and admins can post in announcement channels.</p></Card>
                    )
                  ) : (
                    <Card className="p-4">
                      <p className="text-sm text-slate-500 dark:text-slate-400">Join this community to post in its channels.</p>
                      <Btn className="mt-3" onClick={doJoin}>Join community</Btn>
                    </Card>
                  )}

                  {channelPosts.length === 0 ? (
                    <Card><EmptyState icon={<Hash size={26} />} title={`No posts in #${channel.name} yet`} body="Be the first to start the conversation here." /></Card>
                  ) : (
                    channelPosts.map((p) => <PostRow key={p.id} post={p} />)
                  )}
                </>
              ) : (
                <Card><EmptyState icon={<Hash size={26} />} title="No channel selected" body="Pick a channel from the list to see its posts." /></Card>
              )}
            </div>
          </div>
        )}

        <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title={`${community.name} settings`}>
          <h3 className="text-sm font-bold">Create a channel</h3>
          <div className="mt-2 space-y-3">
            <div>
              <Label htmlFor="channel-name">Channel name</Label>
              <Input id="channel-name" value={channelName} onChange={(e) => setChannelName(e.target.value)} placeholder="e.g. introductions" />
            </div>
            <div>
              <Label htmlFor="channel-type">Channel type</Label>
              <select id="channel-type" value={channelType} onChange={(e) => setChannelType(e.target.value as ChannelType)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                {ALL_CHANNEL_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}{t.type === 'announcement' ? ' (owners and admins only)' : ''}</option>)}
              </select>
              {(channelType !== 'text' && channelType !== 'announcement') && <p className="mt-1 text-[11px] text-slate-500">The store only creates text and announcement channels; {CHANNEL_TYPE_LABEL[channelType]} channels are stored on this device.</p>}
            </div>
            <Btn onClick={submitChannel}>Create channel</Btn>
          </div>
          <h3 className="mt-6 text-sm font-bold">Join questions</h3>
          {joinQuestions.length === 0 ? <p className="mt-1 text-sm text-slate-500">No join questions set.</p> : (
            <ul className="mt-1 space-y-1 text-sm text-slate-600 dark:text-slate-300">{joinQuestions.map((q, i) => <li key={i}>• {q}</li>)}</ul>
          )}
          <h3 className="mt-6 text-sm font-bold">Members ({memberCountOf(community)})</h3>
          {community.members.length === 0 && (
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {community.memberCount !== undefined
                ? 'The member roster is not served by the API yet — only the total count is shown.'
                : 'No members yet.'}
            </p>
          )}
          <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto">
            {community.members.map((m) => {
              const u = state.users.find((x) => x.id === m.userId)
              if (!u) return null
              return (
                <li key={m.userId} className="flex items-center gap-2.5">
                  <Avatar user={u} size={32} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{u.displayName} <span className="text-xs text-slate-500 dark:text-slate-400">· {m.role}</span></span>
                  {m.role !== 'owner' && m.userId !== me.id && (
                    <button type="button" aria-label={`Remove ${u.displayName}`} onClick={() => { removeMember(community.id, m.userId); pushToast({ title: `${u.displayName} was removed`, kind: 'info' }) }} className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"><Trash2 size={15} /></button>
                  )}
                </li>
              )
            })}
          </ul>
          {isOwner && (
            <div className="mt-4">
              <Btn variant="outline" onClick={() => { adminAction('request_verification', `Verification requested for community ${community.name}`); pushToast({ title: 'Verification requested', body: 'Your request is pending review.', kind: 'success' }) }}>Request verification</Btn>
            </div>
          )}
        </Modal>

        <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title={`Invite people to ${community.name}`}>
          <p className="text-sm text-slate-500 dark:text-slate-400">Share this link. New members {joinQuestions.length > 0 ? 'must answer the join questions first' : 'can join straight away'}.</p>
          <div className="mt-3 flex gap-2">
            <Input value={inviteLink} readOnly aria-label="Invite link" />
            <Btn variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(inviteLink); pushToast({ title: 'Invite link copied', kind: 'success' }) } catch { pushToast({ title: 'Copy failed', body: inviteLink, kind: 'error' }) } }}>Copy</Btn>
          </div>
          {joinQuestions.length > 0 && (
            <div className="mt-3">
              <p className="text-xs font-bold uppercase tracking-wide text-textgrey">Join questions</p>
              <ul className="mt-1 space-y-1 text-sm">{joinQuestions.map((q, i) => <li key={i}>• {q}</li>)}</ul>
            </div>
          )}
          <p className="mt-3 text-[11px] text-slate-500">Approval of new members is manual from the member directory for now — there is no store method for a join-approval queue yet.</p>
        </Modal>
      </div>
    )
  }

  // ---------- Discover view ----------
  const activityOf = (c: Community) => state.posts.filter((p) => p.communityId === c.id).length
  const filtered = communities
    .filter((c) => {
      const okCat = category === 'All' || c.category === category
      const needle = search.trim().toLowerCase()
      const okSearch = !needle || c.name.toLowerCase().includes(needle) || c.description.toLowerCase().includes(needle)
      return okCat && okSearch
    })
    .sort((a, b) => {
      if (ranking === 'members') return memberCountOf(b) - memberCountOf(a)
      if (ranking === 'activity') return activityOf(b) - activityOf(a)
      return b.createdAt.localeCompare(a.createdAt)
    })

  const submitCreate = () => {
    if (!newName.trim()) { pushToast({ title: 'Give your community a name', kind: 'error' }); return }
    const slug = slugify(newSlug.trim() || newName.trim())
    if (!slug) { pushToast({ title: 'Pick a usable slug', kind: 'error' }); return }
    if (communities.some((c) => (extras[c.id]?.slug ?? c.slug) === slug)) { pushToast({ title: 'That slug is taken', body: 'Try a different one.', kind: 'error' }); return }
    const rules = newRules.split('\n').map((r) => r.trim()).filter(Boolean)
    const questions = newQuestions.split('\n').map((q) => q.trim()).filter(Boolean)
    const newId = createCommunity(newName.trim(), newDesc.trim() || 'A new community on MUSK.', newCategory)
    // The store only persists name/description/category; the rest is kept on this device until a store patch method exists.
    const next = { ...extras, [newId]: { slug, logoUrl: newLogo.trim() || undefined, coverUrl: newCover.trim() || undefined, isPrivate: newPrivate, rules, guidelines: newGuidelines.trim() || undefined, joinQuestions: questions } }
    saveExtras(next)
    setCreateOpen(false)
    setNewName(''); setNewSlug(''); setNewDesc(''); setNewLogo(''); setNewCover(''); setNewPrivate(false); setNewRules(''); setNewGuidelines(''); setNewQuestions('')
    pushToast({ title: 'Community created', body: `${newName.trim()} is ready — /${slug}${newPrivate ? ' · private' : ''}.`, kind: 'success' })
    navigate(`/communities/${slug}`)
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Communities</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Find your people — or start a space of your own.</p>
        </div>
        <Btn onClick={() => setCreateOpen(true)}><Plus size={16} /> Create community</Btn>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search communities…" aria-label="Search communities" className="pl-10" />
        </div>
        <div className="flex gap-1.5" role="group" aria-label="Discovery ranking">
          {([['members', 'Most members'], ['activity', 'Most active'], ['newest', 'Newest']] as const).map(([k, label]) => (
            <button key={k} onClick={() => setRanking(k)} aria-pressed={ranking === k} className={cx('rounded-full px-3 py-1.5 text-xs font-semibold', ranking === k ? 'bg-navy-900 text-white dark:bg-royal' : 'border border-border bg-white text-textgrey dark:border-navy-700 dark:bg-navy-900')}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
        {categories.map((cat) => (
          <button key={cat} type="button" onClick={() => setCategory(cat)} aria-pressed={category === cat} className={cx('rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors', category === cat ? 'bg-navy-900 text-white shadow-soft dark:bg-royal' : 'border border-border bg-white text-slate-600 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300')}>
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card className="mt-5">
          <EmptyState icon={<Users size={26} />} title="No communities found" body={search ? 'Try a different search or category.' : 'No communities in this category yet — why not create one?'} action={<Btn onClick={() => setCreateOpen(true)}><Plus size={16} /> Create community</Btn>} />
        </Card>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const member = c.members.find((m) => m.userId === me.id)
            const isOwner = member?.role === 'owner'
            const ex = extras[c.id] ?? {}
            const slug = ex.slug ?? c.slug ?? slugify(c.name)
            return (
              <Card key={c.id} className="overflow-hidden">
                <button type="button" onClick={() => navigate(`/communities/${slug}`)} className="block w-full text-left" aria-label={`Open ${c.name}`}>
                  {ex.coverUrl ? (
                    <img src={ex.coverUrl} alt="" className="h-20 w-full object-cover" />
                  ) : (
                    <div className="flex h-20 items-end bg-navy-900 p-4">
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold text-white">{c.category}</span>
                    </div>
                  )}
                  <div className="p-4">
                    <h2 className="flex items-center gap-2 text-base font-bold">{c.name}{(ex.isPrivate ?? c.isPrivate) && <Lock size={13} className="text-textgrey" />}</h2>
                    <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500 dark:text-slate-400">{c.description}</p>
                    <p className="mt-2 inline-flex flex-wrap items-center gap-1 text-xs text-slate-500 dark:text-slate-400"><Users size={13} /> {memberCountOf(c)} member{memberCountOf(c) === 1 ? '' : 's'} · {c.channels.length} channel{c.channels.length === 1 ? '' : 's'} · {activityOf(c)} posts · /{slug}</p>
                  </div>
                </button>
                <div className="px-4 pb-4">
                  {isOwner ? (
                    <Btn variant="outline" className="w-full" disabled>You own this community</Btn>
                  ) : member ? (
                    <Btn variant="outline" className="w-full" onClick={() => { leaveCommunity(c.id); pushToast({ title: `You left ${c.name}`, kind: 'info' }) }}>Joined ✓ — Leave</Btn>
                  ) : (
                    <Btn className="w-full" onClick={() => { joinCommunity(c.id); pushToast({ title: `Welcome to ${c.name}`, kind: 'success' }) }}>Join</Btn>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create a community" wide>
        <div className="space-y-4">
          <div>
            <Label htmlFor="community-name">Name</Label>
            <Input id="community-name" value={newName} onChange={(e) => { setNewName(e.target.value); if (!newSlug) setNewSlug(slugify(e.target.value)) }} placeholder="e.g. Night Owls Club" />
          </div>
          <div>
            <Label htmlFor="community-slug">Slug (auto-generated, editable)</Label>
            <Input id="community-slug" value={newSlug} onChange={(e) => setNewSlug(slugify(e.target.value))} placeholder="night-owls-club" />
          </div>
          <div>
            <Label htmlFor="community-desc">Description</Label>
            <Textarea id="community-desc" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} rows={3} placeholder="What is this community about?" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="community-category">Category</Label>
              <select id="community-category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                {Array.from(new Set([...categories.filter((c) => c !== 'All'), 'Technology', 'Music', 'Sports', 'Gaming', 'Art', 'Food'])).map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
            <div>
              <Label>Visibility</Label>
              <div className="flex items-center justify-between rounded-[10px] border border-border px-3.5 py-2.5 dark:border-navy-700">
                <span className="text-sm font-semibold">{newPrivate ? 'Private — invite only' : 'Public — anyone can join'}</span>
                <Toggle checked={newPrivate} onChange={setNewPrivate} label="Private community" />
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="community-logo">Logo URL (optional)</Label>
              <Input id="community-logo" value={newLogo} onChange={(e) => setNewLogo(e.target.value)} placeholder="https://…/logo.png" />
            </div>
            <div>
              <Label htmlFor="community-cover">Cover URL (optional)</Label>
              <Input id="community-cover" value={newCover} onChange={(e) => setNewCover(e.target.value)} placeholder="https://…/cover.jpg" />
            </div>
          </div>
          <div>
            <Label htmlFor="community-rules">Membership rules (one per line)</Label>
            <Textarea id="community-rules" value={newRules} onChange={(e) => setNewRules(e.target.value)} rows={3} placeholder={'Be kind and specific in feedback.\nNo spam or misleading links.'} />
          </div>
          <div>
            <Label htmlFor="community-guidelines">Guidelines (shown with the rules)</Label>
            <Textarea id="community-guidelines" value={newGuidelines} onChange={(e) => setNewGuidelines(e.target.value)} rows={2} placeholder="Any extra guidelines for members." aria-label="Guidelines" />
          </div>
          <div>
            <Label htmlFor="community-questions">Join questions (one per line)</Label>
            <Textarea id="community-questions" value={newQuestions} onChange={(e) => setNewQuestions(e.target.value)} rows={2} placeholder="What do you hope to learn or share here?" />
          </div>
          <p className="text-[11px] text-slate-500">Slug, logo, cover, visibility, rules and join questions are stored on this device with the community — the store's createCommunity only saves name, description and category. A store patch method is needed to persist them for everyone.</p>
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Btn>
            <Btn onClick={submitCreate}>Create community</Btn>
          </div>
        </div>
      </Modal>
    </div>
  )
}
