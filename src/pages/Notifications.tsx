import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AtSign, BadgeCheck, Bell, BellOff, Briefcase, CheckCheck, Clock, Heart, Megaphone, MessageCircle, Radio, Repeat2, ShieldAlert, UserPlus, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { useNotifications } from '../lib/queries'
import { cx, timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, PageHeader, Skeleton, Toggle } from '../components/ui'
import type { MuskNotification, User } from '../lib/types'

type CategoryId = 'followers' | 'mentions' | 'verified' | 'likes' | 'replies' | 'reposts' | 'messages' | 'announcements' | 'live' | 'workspace' | 'business' | 'security'

const CATEGORIES: { id: CategoryId; label: string; match: (n: MuskNotification, users: User[]) => boolean }[] = [
  { id: 'followers', label: 'Followers', match: (n) => n.kind === 'follow' },
  { id: 'mentions', label: 'Mentions', match: (n) => n.kind === 'mention' },
  { id: 'verified', label: 'Verified', match: (n, users) => !!n.actorId && !!users.find((u) => u.id === n.actorId)?.verified },
  { id: 'likes', label: 'Likes', match: (n) => n.kind === 'like' },
  { id: 'replies', label: 'Replies', match: (n) => n.kind === 'message' && /replied|reply/i.test(n.title + n.body) },
  { id: 'reposts', label: 'Reposts', match: (n) => n.kind === 'like' && /repost/i.test(n.title + n.body) },
  { id: 'messages', label: 'Messages', match: (n) => n.kind === 'message' },
  { id: 'announcements', label: 'Community invites & announcements', match: (n) => n.kind === 'announcement' },
  { id: 'live', label: 'Live events', match: (n) => n.kind === 'live' },
  { id: 'workspace', label: 'Workspace', match: (n) => n.kind === 'system' && !/security|password|login|sign-in/i.test(n.title + n.body) },
  { id: 'business', label: 'Business', match: (n) => n.kind === 'business' },
  { id: 'security', label: 'Security', match: (n) => n.kind === 'system' && /security|password|login|sign-in/i.test(n.title + n.body) },
]

const KIND_ICON: Record<MuskNotification['kind'], React.ReactNode> = {
  like: <Heart size={15} className="text-rose-500" />,
  follow: <UserPlus size={15} className="text-royal" />,
  mention: <AtSign size={15} className="text-amber-500" />,
  message: <MessageCircle size={15} className="text-royal" />,
  announcement: <Megaphone size={15} className="text-royal" />,
  system: <Bell size={15} className="text-slate-500" />,
  live: <Radio size={15} className="text-rose-500" />,
  business: <Briefcase size={15} className="text-success" />,
}

const CATEGORY_ICON: Record<CategoryId, React.ReactNode> = {
  followers: <UserPlus size={15} />,
  mentions: <AtSign size={15} />,
  verified: <BadgeCheck size={15} />,
  likes: <Heart size={15} />,
  replies: <MessageCircle size={15} />,
  reposts: <Repeat2 size={15} />,
  messages: <MessageCircle size={15} />,
  announcements: <Megaphone size={15} />,
  live: <Radio size={15} />,
  workspace: <Users size={15} />,
  business: <Briefcase size={15} />,
  security: <ShieldAlert size={15} />,
}

function dayLabel(iso: string): string {
  const d = new Date(iso)
  const now = new Date()
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const diffDays = Math.round((startOf(now) - startOf(d)) / 86400000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
}

export default function NotificationsPage() {
  const { state, me, markNotificationRead, markAllNotificationsRead, setNotifPref, setQuietHours, toggleMutedCategory, pushToast } = useStore()
  const navigate = useNavigate()
  const [category, setCategory] = useState<CategoryId | 'all'>('all')
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all')
  const [qhEnabled, setQhEnabled] = useState(state.quietHours.enabled)
  const [qhStart, setQhStart] = useState(state.quietHours.start)
  const [qhEnd, setQhEnd] = useState(state.quietHours.end)
  const [qhSaved, setQhSaved] = useState(false)

  // Notifications come through TanStack Query (src/lib/queries.ts); the
  // queryFn is the demo wrapper in src/lib/api.ts. Marking read / muting
  // categories / quiet hours still go through the context store, and the
  // query refetches because its key carries a notifications signature.
  const notifQuery = useNotifications()
  const mine = useMemo(() => notifQuery.data ?? [], [notifQuery.data])

  const unreadCount = mine.filter((n) => !n.read).length
  const muted = state.mutedCategories

  const visible = useMemo(() => {
    let list = mine
    if (readFilter === 'unread') list = list.filter((n) => !n.read)
    if (readFilter === 'read') list = list.filter((n) => n.read)
    if (category !== 'all') {
      const cat = CATEGORIES.find((c) => c.id === category)
      if (cat) list = list.filter((n) => cat.match(n, state.users))
    }
    // Muted categories are hidden from the inbox (they stay in history counts).
    return list.filter((n) => {
      const cat = CATEGORIES.find((c) => c.match(n, state.users))
      return !cat || !muted.includes(cat.id)
    })
  }, [mine, readFilter, category, muted, state.users])

  const groups = useMemo(() => {
    const out: { label: string; items: MuskNotification[] }[] = []
    for (const n of visible) {
      const label = dayLabel(n.createdAt)
      const g = out.find((x) => x.label === label)
      if (g) g.items.push(n)
      else out.push({ label, items: [n] })
    }
    return out
  }, [visible])

  const countFor = (id: CategoryId) => mine.filter((n) => CATEGORIES.find((c) => c.id === id)!.match(n, state.users)).length

  const handleOpen = (n: MuskNotification) => {
    if (!n.read) markNotificationRead(n.id)
    if (n.kind === 'message') navigate('/chat')
    else if (n.kind === 'like' || n.kind === 'follow' || n.kind === 'mention') navigate('/')
    else if (n.kind === 'live') navigate('/live')
    else if (n.kind === 'announcement') navigate('/communities')
  }

  const handleMarkAll = () => {
    markAllNotificationsRead()
    pushToast({ title: 'All notifications marked as read', kind: 'success' })
  }

  const saveQuietHours = () => {
    if (!/^\d{2}:\d{2}$/.test(qhStart) || !/^\d{2}:\d{2}$/.test(qhEnd)) {
      pushToast({ title: 'Quiet hours need a start and end time (HH:MM)', kind: 'error' })
      return
    }
    setQuietHours({ enabled: qhEnabled, start: qhStart, end: qhEnd })
    setQhSaved(true)
    pushToast({ title: qhEnabled ? `Quiet hours on: ${qhStart} – ${qhEnd}` : 'Quiet hours turned off', kind: 'success' })
  }

  if (!me) return null

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `You have ${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}.` : 'You are all caught up.'}
        action={
          unreadCount > 0 ? (
            <Btn variant="outline" onClick={handleMarkAll}><CheckCheck size={15} /> Mark all read</Btn>
          ) : undefined
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2" role="tablist" aria-label="Read filter">
        {([
          { id: 'all', label: 'All' },
          { id: 'unread', label: 'Unread' },
          { id: 'read', label: 'Read' },
        ] as const).map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={readFilter === f.id} onClick={() => setReadFilter(f.id)} className={cx('inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors', readFilter === f.id ? 'bg-navy-900 text-white shadow-soft dark:bg-royal' : 'bg-white text-slate-600 border border-border hover:bg-mist dark:bg-navy-900 dark:text-slate-300 dark:border-navy-700 dark:hover:bg-navy-800')}>
            {f.label}
            {f.id === 'unread' && unreadCount > 0 && <Badge tone="rose" className="!px-1.5">{unreadCount}</Badge>}
          </button>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter by category">
        <button type="button" role="tab" aria-selected={category === 'all'} onClick={() => setCategory('all')} className={cx('rounded-full px-3.5 py-2 text-sm font-semibold transition-colors', category === 'all' ? 'bg-navy-900 text-white shadow-soft dark:bg-royal' : 'bg-white text-slate-600 border border-border hover:bg-mist dark:bg-navy-900 dark:text-slate-300 dark:border-navy-700 dark:hover:bg-navy-800')}>
          All categories
        </button>
        {CATEGORIES.map((c) => {
          const count = countFor(c.id)
          const isMuted = muted.includes(c.id)
          return (
            <button key={c.id} type="button" role="tab" aria-selected={category === c.id} onClick={() => setCategory(c.id)} className={cx('inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors', category === c.id ? 'bg-navy-900 text-white shadow-soft dark:bg-royal' : 'bg-white text-slate-600 border border-border hover:bg-mist dark:bg-navy-900 dark:text-slate-300 dark:border-navy-700 dark:hover:bg-navy-800', isMuted && 'opacity-60')}>
              <span className="text-royal dark:text-blue-300">{CATEGORY_ICON[c.id]}</span>
              {c.label}
              {count > 0 && <span className="text-xs font-bold text-textgrey dark:text-slate-400">{count}</span>}
              {isMuted && <BellOff size={12} />}
            </button>
          )
        })}
      </div>

      {muted.length > 0 && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-mist px-3 py-2 text-xs text-textgrey dark:bg-navy-800 dark:text-slate-400">
          <BellOff size={14} /> Muted categories are hidden here: {muted.join(', ')}. Unmute them below to see their notifications again.
        </p>
      )}

      {notifQuery.isPending && (
        <div className="space-y-3" aria-label="Loading notifications">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="p-4">
              <div className="flex gap-3"><Skeleton className="h-11 w-11 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-full" /></div></div>
            </Card>
          ))}
        </div>
      )}

      {notifQuery.isError && (
        <Card>
          <EmptyState
            icon={<Bell size={26} />}
            title="Could not load notifications"
            body="Something went wrong while loading your notifications. Try again."
            action={<Btn onClick={() => void notifQuery.refetch()}>Try again</Btn>}
          />
        </Card>
      )}

      {!notifQuery.isPending && !notifQuery.isError && groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bell size={26} />}
            title={readFilter === 'unread' ? 'No unread notifications' : category === 'all' ? 'No notifications yet' : `No ${CATEGORIES.find((c) => c.id === category)?.label ?? ''} notifications`}
            body={category === 'all' && readFilter === 'all' ? 'Likes, follows, mentions and messages will show up here.' : 'Try a different filter, or unmute a category below.'}
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-textgrey dark:text-slate-400">{g.label}</h2>
              <Card className="divide-y divide-border overflow-hidden dark:divide-navy-700">
                {g.items.map((n) => {
                  const actor = n.actorId ? state.users.find((u) => u.id === n.actorId) : undefined
                  return (
                    <button key={n.id} type="button" onClick={() => handleOpen(n)} className={cx('flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-mist dark:hover:bg-navy-800/60', !n.read && 'bg-lightblue/60 dark:bg-navy-800/50')} aria-label={`${n.title}${n.read ? '' : ', unread'}`}>
                      <Avatar user={actor} size={42} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mist dark:bg-navy-800">{KIND_ICON[n.kind]}</span>
                          <span className="truncate text-sm font-bold">{n.title}</span>
                          {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-royal" aria-label="Unread" />}
                        </span>
                        {n.body && <span className="mt-1 block text-sm leading-relaxed text-slate-600 dark:text-slate-300">{n.body}</span>}
                        <span className="mt-1 block text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                      </span>
                    </button>
                  )
                })}
              </Card>
            </section>
          ))}
        </div>
      )}

      <Card className="mt-6 p-5">
        <h2 className="text-base font-bold">Notification history</h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          {mine.length} notification{mine.length === 1 ? '' : 's'} in total · {mine.filter((n) => n.read).length} read · {unreadCount} unread.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {CATEGORIES.map((c) => (
            <p key={c.id} className="rounded-xl bg-mist px-3 py-2 text-xs dark:bg-navy-800">
              <span className="font-semibold">{c.label}</span> · {countFor(c.id)}
            </p>
          ))}
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <h2 className="flex items-center gap-2 text-base font-bold"><Clock size={17} className="text-royal" /> Quiet hours</h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Pause notifications during these hours each day.</p>
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">Quiet hours</span>
            <Toggle checked={qhEnabled} onChange={setQhEnabled} label="Quiet hours" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="qh-start">Start</Label>
              <Input id="qh-start" type="time" value={qhStart} onChange={(e) => { setQhStart(e.target.value); setQhSaved(false) }} />
            </div>
            <div>
              <Label htmlFor="qh-end">End</Label>
              <Input id="qh-end" type="time" value={qhEnd} onChange={(e) => { setQhEnd(e.target.value); setQhSaved(false) }} />
            </div>
          </div>
          <Btn onClick={saveQuietHours}>{qhSaved ? 'Saved ✓' : 'Save quiet hours'}</Btn>
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <h2 className="text-base font-bold">Mute categories</h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Muted categories are hidden from your inbox until you unmute them.</p>
        <div className="mt-4 space-y-3">
          {CATEGORIES.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm font-semibold"><span className="text-royal">{CATEGORY_ICON[c.id]}</span>{c.label}</span>
              <Toggle checked={!muted.includes(c.id)} onChange={() => toggleMutedCategory(c.id)} label={`Notifications for ${c.label}`} />
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <h2 className="text-base font-bold">Delivery preferences</h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Choose what you want to hear about, per module.</p>
        <div className="mt-4 space-y-3">
          {([
            { key: 'likes', label: 'Likes' },
            { key: 'follows', label: 'New followers' },
            { key: 'messages', label: 'Messages' },
            { key: 'mentions', label: 'Mentions' },
            { key: 'announcements', label: 'Announcements' },
            { key: 'live', label: 'Live rooms' },
          ] as const).map((p) => (
            <div key={p.key} className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">{p.label}</span>
              <Toggle checked={state.settings.notifications[p.key]} onChange={(v) => setNotifPref(p.key, v)} label={p.label} />
            </div>
          ))}
        </div>
        <Btn variant="outline" className="mt-5" onClick={() => navigate('/settings')}>More settings</Btn>
      </Card>
    </div>
  )
}
