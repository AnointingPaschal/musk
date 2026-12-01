import { useMemo, useState } from 'react'
import { Hand, MessageSquare, Mic, Plus, Radio } from 'lucide-react'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea } from '../components/ui'

export default function AudioPage() {
  const { state, me, createRoom, joinRoom, leaveRoom, toggleRaiseHand, sendRoomChat, pushToast } = useStore()
  const [tab, setTab] = useState<'live' | 'scheduled'>('live')
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [topic, setTopic] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [openRoomId, setOpenRoomId] = useState<string | null>(null)
  const [chatDraft, setChatDraft] = useState('')

  const audioRooms = useMemo(() => state.liveRooms.filter((r) => r.kind === 'audio'), [state.liveRooms])
  const liveRooms = audioRooms.filter((r) => r.live)
  const scheduledRooms = audioRooms.filter((r) => !r.live)
  const shown = tab === 'live' ? liveRooms : scheduledRooms
  const openRoom = openRoomId ? audioRooms.find((r) => r.id === openRoomId) : undefined

  const handleCreate = () => {
    if (!me || !title.trim() || !topic.trim()) return
    const id = createRoom(title.trim(), 'audio', topic.trim(), scheduledAt ? new Date(scheduledAt).toISOString() : undefined)
    setModalOpen(false)
    setTitle('')
    setTopic('')
    setScheduledAt('')
    setOpenRoomId(id)
    pushToast({ title: scheduledAt ? 'Audio room scheduled' : 'Audio room created', body: `"${title.trim()}" is ready — invite people to join.`, kind: 'success' })
  }

  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })

  const sendChat = () => {
    if (!openRoom || !chatDraft.trim()) return
    sendRoomChat(openRoom.id, chatDraft.trim())
    setChatDraft('')
  }

  return (
    <div>
      <PageHeader
        title="Audio"
        subtitle="Live audio rooms and scheduled conversations — listen in or take the mic."
        action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> New audio room</Btn>}
      />
      <div className="mb-5 flex rounded-full border border-border bg-white p-1 dark:border-navy-700 dark:bg-navy-900" role="tablist" aria-label="Audio rooms">
        {([
          { key: 'live', label: `Live now (${liveRooms.length})` },
          { key: 'scheduled', label: `Scheduled (${scheduledRooms.length})` },
        ] as const).map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${tab === t.key ? 'bg-navy-900 text-white dark:bg-royal' : 'text-slate-600 dark:text-slate-300'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Mic size={28} />}
            title={tab === 'live' ? 'No live audio rooms' : 'No scheduled audio rooms'}
            body={tab === 'live' ? 'When someone starts an audio room, it shows up here.' : 'Schedule an audio room to plan a conversation ahead of time.'}
            action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> Create an audio room</Btn>}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {shown.map((r) => {
            const host = state.users.find((u) => u.id === r.hostId)
            const inRoom = me ? r.audienceIds.includes(me.id) || r.speakers.includes(me.id) : false
            const handRaised = me ? r.raisedHands.includes(me.id) : false
            return (
              <Card key={r.id} className="p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800"><Mic size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                      {r.title}
                      {r.live ? <Badge tone="rose">● Live</Badge> : <Badge tone="slate">Scheduled {r.scheduledAt ? fmtDate(r.scheduledAt) : ''}</Badge>}
                    </p>
                    <p className="truncate text-xs text-textgrey dark:text-slate-400">{r.topic} · hosted by {host?.displayName} · {r.audienceIds.length + r.speakers.length} listening · {r.speakers.length} speaking</p>
                  </div>
                  <div className="flex gap-2">
                    <Btn variant="outline" onClick={() => setOpenRoomId(openRoomId === r.id ? null : r.id)}>{openRoomId === r.id ? 'Hide details' : 'Details'}</Btn>
                    <Btn variant={inRoom ? 'secondary' : 'primary'} disabled={!me} onClick={() => { if (inRoom) { leaveRoom(r.id); pushToast({ title: 'Left room', kind: 'info' }) } else { joinRoom(r.id); pushToast({ title: r.live ? 'Joined live room' : 'Joined room', kind: 'success' }) } }}>
                      {inRoom ? 'Leave room' : r.live ? 'Join live' : 'Join room'}
                    </Btn>
                  </div>
                </div>
                {openRoomId === r.id && (
                  <div className="mt-4 border-t border-border pt-4 dark:border-navy-700">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        {r.speakers.map((id) => { const u = state.users.find((x) => x.id === id); return <Avatar key={id} user={u} size={32} showOnline /> })}
                        <span className="ml-1 text-xs text-textgrey dark:text-slate-400">speaking</span>
                      </div>
                      {inRoom && (
                        <Btn variant="outline" className="px-3 py-1.5 text-xs" onClick={() => { toggleRaiseHand(r.id); pushToast({ title: handRaised ? 'Hand lowered' : 'Hand raised', body: handRaised ? undefined : 'The host can see you want to speak.', kind: 'info' }) }}>
                          <Hand size={14} /> {handRaised ? 'Lower hand' : 'Raise hand'}
                        </Btn>
                      )}
                    </div>
                    <h3 className="mt-4 flex items-center gap-2 text-sm font-bold"><MessageSquare size={15} /> Room chat</h3>
                    {r.chat.length === 0 ? (
                      <p className="mt-2 text-sm text-textgrey dark:text-slate-400">No messages in this room yet.</p>
                    ) : (
                      <ul className="mt-2 space-y-2">
                        {r.chat.map((c) => {
                          const author = state.users.find((u) => u.id === c.userId)
                          return (
                            <li key={c.id} className="text-sm"><span className="font-semibold">{author?.displayName}</span> <span className="text-xs text-textgrey">· {timeAgo(c.createdAt)}</span><br />{c.text}</li>
                          )
                        })}
                      </ul>
                    )}
                    {inRoom && (
                      <div className="mt-3 flex gap-2">
                        <Input aria-label="Message the room" placeholder="Message the room…" value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') sendChat() }} />
                        <Btn onClick={sendChat} disabled={!chatDraft.trim()}>Send</Btn>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New audio room">
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="audio-title">Room title</Label>
            <Input id="audio-title" placeholder="e.g. Design critique — live portfolio reviews" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="audio-topic">Topic</Label>
            <Textarea id="audio-topic" placeholder="What will you talk about?" value={topic} onChange={(e) => setTopic(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="audio-when">Start time (leave empty to go live now)</Label>
            <Input id="audio-when" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
          </div>
          <Btn onClick={handleCreate} disabled={!title.trim() || !topic.trim()}>Create audio room</Btn>
        </div>
      </Modal>
    </div>
  )
}
