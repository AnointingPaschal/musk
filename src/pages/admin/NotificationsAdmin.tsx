import { useState } from 'react'
import { Bell, Megaphone } from 'lucide-react'
import { useStore } from '../../lib/store'
import { timeAgo } from '../../lib/utils'
import { Badge, Btn, Card, EmptyState, Input, Label, PageHeader, Stat, Textarea } from '../../components/ui'

/* /admin/notifications — send a broadcast to all users via sendBroadcast
   (real store write: one notification per user) and list the announcements
   published from the admin portal (state.announcements). */

export default function NotificationsAdminPage() {
  const { state, adminAction, pushToast, sendBroadcast } = useStore()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [errors, setErrors] = useState<{ title?: string; body?: string }>({})

  const announcementNotifs = state.notifications.filter((n) => n.kind === 'announcement')
  const unread = state.notifications.filter((n) => !n.read)
  // A broadcast writes one notification per user, so the "recent broadcasts"
  // list de-duplicates by title + body and shows each broadcast once.
  const recentBroadcasts = announcementNotifs.filter(
    (n, i, arr) => arr.findIndex((x) => x.title === n.title && x.body === n.body) === i,
  ).slice(0, 10)

  const send = () => {
    const next: { title?: string; body?: string } = {}
    if (!title.trim()) next.title = 'A title is required.'
    if (title.trim().length > 120) next.title = 'Keep the title under 120 characters.'
    if (!body.trim()) next.body = 'A message body is required.'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    adminAction('send_broadcast', title.trim())
    sendBroadcast(title.trim(), body.trim())
    pushToast({ title: `Broadcast sent to ${state.users.length} users`, kind: 'success' })
    setTitle('')
    setBody('')
  }

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={`${state.announcements.length} announcement(s) published · ${state.notifications.length} notifications in the store · ${unread.length} unread`}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Announcements" value={state.announcements.length} sub="Published from Platform settings" />
        <Stat label="Notifications" value={state.notifications.length} sub="All kinds, in the store" />
        <Stat label="Announcement notifications" value={announcementNotifs.length} sub="Sent to users" />
        <Stat label="Broadcasts sent" value={recentBroadcasts.length} sub="Distinct broadcast messages" />
      </div>

      <Card className="mt-5 p-4">
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold"><Megaphone size={17} /> Send a broadcast to all users</h2>
        <Label htmlFor="notif-title">Title</Label>
        <Input id="notif-title" value={title} onChange={(e) => { setTitle(e.target.value); setErrors((prev) => ({ ...prev, title: undefined })) }} placeholder="Broadcast title" className="mb-1" maxLength={120} />
        {errors.title && <p className="mb-2 text-xs font-semibold text-rose-600">{errors.title}</p>}
        <Label htmlFor="notif-body">Message</Label>
        <Textarea id="notif-body" rows={4} value={body} onChange={(e) => { setBody(e.target.value); setErrors((prev) => ({ ...prev, body: undefined })) }} placeholder="Message for all users…" className="mb-1" />
        {errors.body && <p className="mb-2 text-xs font-semibold text-rose-600">{errors.body}</p>}
        <p className="mb-3 text-xs text-textgrey">
          This creates one notification for each of the {state.users.length} users in the store. There is no email or
          push delivery in this demo build — the broadcast appears in each user&apos;s in-app notifications.
        </p>
        <Btn onClick={send}><Bell size={16} /> Send broadcast</Btn>
      </Card>

      <h2 className="mb-2 mt-6 text-base font-bold">Recent broadcasts</h2>
      <p className="mb-3 text-xs text-textgrey">
        Each broadcast below went to every user as one notification; the list shows each distinct message once.
        Announcements published from Platform settings are listed on that page.
      </p>
      <div className="space-y-3">
        {recentBroadcasts.map((n) => (
          <Card key={n.id} className="p-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 font-semibold">{n.title}</p>
              <Badge tone="slate">broadcast</Badge>
              <span className="text-xs text-textgrey">{timeAgo(n.createdAt)}</span>
            </div>
            <p className="mt-1 text-sm text-textgrey">{n.body}</p>
          </Card>
        ))}
        {recentBroadcasts.length === 0 && (
          <EmptyState icon={<Bell size={26} />} title="No broadcasts yet" body="Send your first broadcast above — it will appear here." />
        )}
      </div>
    </div>
  )
}
