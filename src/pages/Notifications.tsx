import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AtSign, Bell, CheckCheck, Heart, Megaphone, MessageCircle, Radio, UserPlus } from 'lucide-react'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, PageHeader, Toggle } from '../components/ui'
import type { MuskNotification } from '../lib/types'

type Filter = 'all' | 'unread' | 'mentions' | 'announcements'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'mentions', label: 'Mentions' },
  { id: 'announcements', label: 'Announcements' },
]

const KIND_ICON: Record<MuskNotification['kind'], React.ReactNode> = {
  like: <Heart size={15} className="text-rose-500" />,
  follow: <UserPlus size={15} className="text-violet dark:text-cyanx" />,
  mention: <AtSign size={15} className="text-amber-500" />,
  message: <MessageCircle size={15} className="text-cyan-600 dark:text-cyanx" />,
  announcement: <Megaphone size={15} className="text-violet dark:text-cyanx" />,
  system: <Bell size={15} className="text-slate-500" />,
  live: <Radio size={15} className="text-rose-500" />,
  business: <Megaphone size={15} className="text-emerald-500" />,
}

export default function NotificationsPage() {
  const { state, me, markNotificationRead, markAllNotificationsRead, setNotifPref, pushToast } = useStore()
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('all')

  const mine = useMemo(() => {
    if (!me) return []
    return state.notifications
      .filter((n) => n.userId === me.id)
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  }, [state.notifications, me])

  const unreadCount = mine.filter((n) => !n.read).length

  const visible = useMemo(() => {
    switch (filter) {
      case 'unread':
        return mine.filter((n) => !n.read)
      case 'mentions':
        return mine.filter((n) => n.kind === 'mention')
      case 'announcements':
        return mine.filter((n) => n.kind === 'announcement' || n.kind === 'business')
      default:
        return mine
    }
  }, [mine, filter])

  const handleOpen = (n: MuskNotification) => {
    if (!n.read) markNotificationRead(n.id)
    if (n.kind === 'message') navigate('/chat')
    else if (n.kind === 'like' || n.kind === 'follow' || n.kind === 'mention') navigate('/')
    // announcements, live, system and business stay on this page
  }

  const handleMarkAll = () => {
    markAllNotificationsRead()
    pushToast({ title: 'All notifications marked as read', kind: 'success' })
  }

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

      <div className="mb-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter notifications">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${filter === f.id ? 'gradient-bg text-white shadow-soft' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 dark:bg-navy-900 dark:text-slate-300 dark:border-navy-700 dark:hover:bg-navy-800'}`}
          >
            {f.label}
            {f.id === 'unread' && unreadCount > 0 && <Badge tone="rose" className="!px-1.5">{unreadCount}</Badge>}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Bell size={26} />}
            title={filter === 'unread' ? 'No unread notifications' : filter === 'mentions' ? 'No mentions yet' : filter === 'announcements' ? 'No announcements yet' : 'No notifications yet'}
            body={filter === 'all' ? 'Likes, follows, mentions and messages will show up here.' : 'Try a different filter to see more.'}
          />
        </Card>
      ) : (
        <Card className="divide-y divide-slate-100 overflow-hidden dark:divide-navy-700">
          {visible.map((n) => {
            const actor = n.actorId ? state.users.find((u) => u.id === n.actorId) : undefined
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => handleOpen(n)}
                className={`flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-slate-50 dark:hover:bg-navy-800/60 ${n.read ? '' : 'bg-violet/[0.04] dark:bg-cyan-500/[0.04]'}`}
                aria-label={`${n.title}${n.read ? '' : ', unread'}`}
              >
                <Avatar user={actor} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-navy-800">{KIND_ICON[n.kind]}</span>
                    <span className="truncate text-sm font-bold">{n.title}</span>
                    {!n.read && <span className="h-2 w-2 shrink-0 rounded-full bg-violet dark:bg-cyanx" aria-label="Unread" />}
                  </span>
                  {n.body && <span className="mt-1 block text-sm leading-relaxed text-slate-600 dark:text-slate-300">{n.body}</span>}
                  <span className="mt-1 block text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
                </span>
              </button>
            )
          })}
        </Card>
      )}

      <Card className="mt-6 p-5">
        <h2 className="font-display text-base font-bold">Notification preferences</h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Choose what you want to hear about.</p>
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
