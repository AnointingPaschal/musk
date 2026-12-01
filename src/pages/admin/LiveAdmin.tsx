import { useState } from 'react'
import { Radio } from 'lucide-react'
import { useStore } from '../../lib/store'
import { timeAgo } from '../../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Stat, Textarea } from '../../components/ui'

/* /admin/live — live rooms from the store (state.liveRooms).
   Announce posts into the room chat via sendRoomChat (real store write).
   End room: the store has NO end-room method, so ending is a local
   admin-session flag — it hides the room here, is recorded in the audit log,
   and does not remove the room from the app. That limit is stated in the UI. */

export default function LiveAdminPage() {
  const { state, adminAction, pushToast, sendRoomChat } = useStore()
  const [endedIds, setEndedIds] = useState<string[]>([])
  const [announceTarget, setAnnounceTarget] = useState<string | null>(null)
  const [announceText, setAnnounceText] = useState('')
  const [endTarget, setEndTarget] = useState<string | null>(null)
  const [q, setQ] = useState('')

  const rooms = state.liveRooms.filter((r) => !endedIds.includes(r.id))
  const live = rooms.filter((r) => r.live)
  const scheduled = rooms.filter((r) => !r.live)
  const totalAudience = rooms.reduce((s, r) => s + r.audienceIds.length, 0)
  const shown = rooms.filter((r) => `${r.title} ${r.topic}`.toLowerCase().includes(q.toLowerCase()))
  const announceRoom = state.liveRooms.find((r) => r.id === announceTarget) ?? null
  const endRoom = state.liveRooms.find((r) => r.id === endTarget) ?? null

  const sendAnnouncement = () => {
    if (!announceTarget || !announceText.trim()) {
      pushToast({ title: 'Write an announcement first', kind: 'error' })
      return
    }
    adminAction('announce_live_room', `${announceTarget}: ${announceText.trim()}`)
    sendRoomChat(announceTarget, `📢 Admin announcement: ${announceText.trim()}`)
    pushToast({ title: 'Announcement posted to the room', kind: 'success' })
    setAnnounceText('')
    setAnnounceTarget(null)
  }

  const endRoomNow = () => {
    if (!endTarget) return
    adminAction('end_live_room', endTarget)
    setEndedIds((prev) => [...prev, endTarget])
    pushToast({ title: 'Room ended (local flag — see note)', kind: 'success' })
    setEndTarget(null)
  }

  return (
    <div>
      <PageHeader
        title="Live Sessions"
        subtitle={`${live.length} room(s) live now · ${scheduled.length} scheduled · ${totalAudience} people in audiences (live store data)`}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Live now" value={live.length} sub={`${rooms.length} rooms total`} />
        <Stat label="Scheduled" value={scheduled.length} sub="Not yet live" />
        <Stat label="Total audience" value={totalAudience} sub="Across all rooms" />
        <Stat label="Raised hands" value={rooms.reduce((s, r) => s + r.raisedHands.length, 0)} sub="Waiting to speak" />
      </div>

      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search rooms by title or topic…" className="mb-4 mt-5 max-w-sm" />

      <div className="space-y-3">
        {shown.map((room) => {
          const host = state.users.find((u) => u.id === room.hostId)
          return (
            <Card key={room.id} className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                <Avatar user={host} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {room.title}
                    <Badge tone={room.live ? 'rose' : 'slate'}>{room.live ? 'Live' : 'Scheduled'}</Badge>
                    <Badge tone="slate">{room.kind}</Badge>
                  </p>
                  <p className="mt-0.5 text-xs text-textgrey">
                    Host: {host?.displayName ?? 'Unknown'} · Topic: {room.topic} · {room.audienceIds.length} in audience ·{' '}
                    {room.speakers.length} speaker(s) · {room.raisedHands.length} raised hand(s) · {room.chat.length} chat message(s)
                    {room.scheduledAt ? ` · Scheduled ${timeAgo(room.scheduledAt)}` : ''}
                  </p>
                </div>
                <Btn variant="outline" onClick={() => setAnnounceTarget(room.id)}>Announce</Btn>
                {room.live && <Btn variant="danger" onClick={() => setEndTarget(room.id)}>End room</Btn>}
              </div>
              {room.chat.length > 0 && (
                <div className="mt-3 rounded-xl bg-mist p-3 text-sm dark:bg-navy-800">
                  <p className="text-xs font-semibold uppercase tracking-wide text-textgrey">Latest room chat</p>
                  {room.chat.slice(-2).map((m) => (
                    <p key={m.id} className="mt-1">
                      <strong>{state.users.find((u) => u.id === m.userId)?.displayName ?? 'Unknown'}:</strong> {m.text}
                      <span className="text-xs text-textgrey"> · {timeAgo(m.createdAt)}</span>
                    </p>
                  ))}
                </div>
              )}
            </Card>
          )
        })}
        {shown.length === 0 && (
          <EmptyState icon={<Radio size={26} />} title="No live rooms match" body="Try a different search, or wait for a host to start a room." />
        )}
      </div>

      <p className="mt-4 text-xs text-textgrey">
        End room is a local admin-session flag: the store has no end-room method, so ending a room here hides it from
        this page and writes an audit entry, but does not remove it from the app and does not survive a demo reset.
      </p>

      <Modal open={!!announceRoom} onClose={() => setAnnounceTarget(null)} title={`Announce in “${announceRoom?.title ?? ''}”`}>
        <Label htmlFor="live-announce">Announcement (posted into the room chat as the admin)</Label>
        <Textarea id="live-announce" rows={3} value={announceText} onChange={(e) => setAnnounceText(e.target.value)} placeholder="Write the announcement…" />
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setAnnounceTarget(null)}>Cancel</Btn>
          <Btn onClick={sendAnnouncement}>Post announcement</Btn>
        </div>
      </Modal>

      <Modal open={!!endRoom} onClose={() => setEndTarget(null)} title={`End “${endRoom?.title ?? ''}”?`}>
        <p className="text-sm text-textgrey">
          The room will be hidden from this admin page and the action recorded in the audit log. Because the store has
          no end-room method, this does not remove the room from the app — it is a local admin-session flag.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setEndTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={endRoomNow}>End room (local flag)</Btn>
        </div>
      </Modal>
    </div>
  )
}
