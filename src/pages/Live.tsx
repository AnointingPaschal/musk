import { useMemo, useState } from 'react'
import {
  AudioLines,
  CalendarClock,
  Hand,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Send,
  Users,
  Video,
  VideoOff,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { formatClock, timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea } from '../components/ui'
import type { LiveRoom } from '../lib/types'

export default function LivePage() {
  const { state, me, createRoom, joinRoom, leaveRoom, toggleRaiseHand, sendRoomChat, pushToast } = useStore()
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [modalMode, setModalMode] = useState<'live' | 'schedule' | null>(null)
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<'audio' | 'video'>('audio')
  const [topic, setTopic] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [remindedIds, setRemindedIds] = useState<Set<string>>(new Set())

  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const [chatText, setChatText] = useState('')

  if (!state.featureFlags.liveRooms) {
    return (
      <div>
        <PageHeader title="Live" subtitle="Audio and video rooms, happening now." />
        <Card>
          <EmptyState
            icon={<Radio size={28} />}
            title="Live rooms are currently unavailable"
            body="Live rooms are turned off for now. Check back soon to join a conversation or go live yourself."
          />
        </Card>
      </div>
    )
  }

  const userById = (id: string) => state.users.find((u) => u.id === id)
  const liveRooms = state.liveRooms.filter((r) => r.live)
  const scheduledRooms = state.liveRooms.filter((r) => !r.live && r.scheduledAt)
  const selectedRoom: LiveRoom | undefined = selectedRoomId
    ? state.liveRooms.find((r) => r.id === selectedRoomId)
    : undefined

  const resetForm = () => {
    setTitle('')
    setKind('audio')
    setTopic('')
    setScheduledAt('')
  }

  const openRoom = (roomId: string) => {
    joinRoom(roomId)
    setMuted(false)
    setCameraOff(false)
    setChatText('')
    setSelectedRoomId(roomId)
  }

  const handleCreate = () => {
    if (!title.trim()) {
      pushToast({ title: 'Add a title', body: 'Give your room a title so people know what it is about.', kind: 'error' })
      return
    }
    if (modalMode === 'schedule' && !scheduledAt) {
      pushToast({ title: 'Pick a date and time', body: 'Choose when this event should start.', kind: 'error' })
      return
    }
    const id = createRoom(
      title.trim(),
      kind,
      topic.trim() || 'General',
      modalMode === 'schedule' ? new Date(scheduledAt).toISOString() : undefined,
    )
    const mode = modalMode
    setModalMode(null)
    resetForm()
    if (mode === 'live') {
      pushToast({ title: 'You are live', body: 'Your room is open — welcome your listeners in.', kind: 'success' })
      openRoom(id)
    } else {
      pushToast({ title: 'Event scheduled', body: 'Your event is on the calendar. People can set a reminder for it.', kind: 'success' })
    }
  }

  const remind = (roomId: string) => {
    setRemindedIds((prev) => {
      const next = new Set(prev)
      if (next.has(roomId)) next.delete(roomId)
      else next.add(roomId)
      return next
    })
    pushToast({ title: "We'll remind you", body: 'You will get a reminder before this event starts.', kind: 'success' })
  }

  const leave = (room: LiveRoom) => {
    leaveRoom(room.id)
    setSelectedRoomId(null)
    pushToast({ title: 'You left the room', body: 'Thanks for joining.', kind: 'success' })
  }

  const endRoom = (room: LiveRoom) => {
    leaveRoom(room.id)
    setSelectedRoomId(null)
    pushToast({ title: 'Room ended', body: 'Your live room has ended.', kind: 'success' })
  }

  const sendChat = (room: LiveRoom) => {
    if (!chatText.trim()) return
    sendRoomChat(room.id, chatText.trim())
    setChatText('')
  }

  const isHost = selectedRoom && me ? selectedRoom.hostId === me.id : false
  const myHandRaised = selectedRoom && me ? selectedRoom.raisedHands.includes(me.id) : false

  return (
    <div>
      <PageHeader
        title="Live"
        subtitle="Join a live conversation, or start one of your own."
        action={
          <div className="flex flex-wrap gap-2">
            <Btn variant="outline" onClick={() => { resetForm(); setModalMode('schedule') }}>
              <CalendarClock size={16} /> Schedule event
            </Btn>
            <Btn onClick={() => { resetForm(); setModalMode('live') }}>
              <Radio size={16} /> Go live
            </Btn>
          </div>
        }
      />

      {selectedRoom && (
        <Card className="mb-6 overflow-hidden">
          <div className="border-b border-slate-200/80 p-5 dark:border-navy-700/60">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
                  {selectedRoom.kind === 'video' ? <Video size={22} /> : <AudioLines size={22} />}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-bold">{selectedRoom.title}</h2>
                    <Badge tone="rose"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Live</Badge>
                    <Badge tone="violet">{selectedRoom.topic}</Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                    Hosted by {userById(selectedRoom.hostId)?.displayName ?? 'Someone'} · {selectedRoom.audienceIds.length} listening
                  </p>
                </div>
              </div>
              <Btn variant="danger" onClick={() => (isHost ? endRoom(selectedRoom) : leave(selectedRoom))}>
                <PhoneOff size={16} /> {isHost ? 'End room' : 'Leave'}
              </Btn>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Btn variant={muted ? 'danger' : 'outline'} onClick={() => setMuted((v) => !v)} aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}>
                {muted ? <MicOff size={16} /> : <Mic size={16} />} {muted ? 'Muted' : 'Unmuted'}
              </Btn>
              {selectedRoom.kind === 'video' && (
                <Btn variant={cameraOff ? 'danger' : 'outline'} onClick={() => setCameraOff((v) => !v)} aria-label={cameraOff ? 'Turn camera on' : 'Turn camera off'}>
                  {cameraOff ? <VideoOff size={16} /> : <Video size={16} />} {cameraOff ? 'Camera off' : 'Camera on'}
                </Btn>
              )}
              <Btn variant={myHandRaised ? 'primary' : 'outline'} onClick={() => toggleRaiseHand(selectedRoom.id)}>
                <Hand size={16} /> {myHandRaised ? 'Lower hand' : 'Raise hand'} ({selectedRoom.raisedHands.length})
              </Btn>
            </div>
          </div>

          <div className="grid gap-0 md:grid-cols-2">
            <div className="border-b border-slate-200/80 p-5 dark:border-navy-700/60 md:border-b-0 md:border-r">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">On stage</h3>
              <div className="mt-3 flex flex-wrap gap-3">
                {selectedRoom.speakers.map((id) => {
                  const u = userById(id)
                  if (!u) return null
                  return (
                    <div key={id} className="flex flex-col items-center gap-1.5 text-center">
                      <Avatar user={u} size={48} showOnline />
                      <span className="max-w-[72px] truncate text-xs font-medium">{u.displayName}</span>
                      {id === selectedRoom.hostId && <Badge tone="violet">Host</Badge>}
                    </div>
                  )
                })}
              </div>
              <h3 className="mt-6 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Audience · {selectedRoom.audienceIds.length}
              </h3>
              {selectedRoom.audienceIds.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">No one is listening yet — share the room to bring people in.</p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedRoom.audienceIds.map((id) => {
                    const u = userById(id)
                    return u ? <Avatar key={id} user={u} size={36} /> : null
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col p-5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Live chat</h3>
              <div className="mt-3 flex max-h-64 min-h-[160px] flex-1 flex-col gap-3 overflow-y-auto pr-1" aria-live="polite">
                {selectedRoom.chat.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400">Say hello — the chat is quiet so far.</p>
                ) : (
                  selectedRoom.chat.map((m) => {
                    const u = userById(m.userId)
                    return (
                      <div key={m.id} className="flex items-start gap-2">
                        <Avatar user={u} size={28} />
                        <div>
                          <p className="text-xs font-semibold">
                            {u?.displayName ?? 'Someone'} <span className="font-normal text-slate-400">{timeAgo(m.createdAt)}</span>
                          </p>
                          <p className="text-sm">{m.text}</p>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
              <div className="mt-4 flex gap-2">
                <Input
                  aria-label="Write a message to the room"
                  placeholder="Write a message…"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') sendChat(selectedRoom) }}
                />
                <Btn onClick={() => sendChat(selectedRoom)} aria-label="Send message">
                  <Send size={16} />
                </Btn>
              </div>
            </div>
          </div>
        </Card>
      )}

      <h2 className="mb-3 font-display text-lg font-bold">Live now</h2>
      {liveRooms.length === 0 ? (
        <Card className="mb-8">
          <EmptyState
            icon={<Radio size={28} />}
            title="Nothing is live right now"
            body="No rooms are live at the moment. Start one yourself, or check the scheduled events below."
            action={<Btn onClick={() => { resetForm(); setModalMode('live') }}><Radio size={16} /> Go live</Btn>}
          />
        </Card>
      ) : (
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {liveRooms.map((room) => {
            const host = userById(room.hostId)
            return (
              <Card key={room.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
                    {room.kind === 'video' ? <Video size={20} /> : <AudioLines size={20} />}
                  </span>
                  <Badge tone="rose"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Live</Badge>
                </div>
                <h3 className="mt-3 font-display text-base font-bold">{room.title}</h3>
                <Badge tone="violet" className="mt-2 self-start">{room.topic}</Badge>
                <div className="mt-4 flex items-center gap-2">
                  <Avatar user={host} size={32} showOnline />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{host?.displayName ?? 'Someone'}</p>
                    <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <Users size={12} /> {room.audienceIds.length} listening
                    </p>
                  </div>
                </div>
                <Btn
                  className="mt-4 w-full"
                  variant={selectedRoomId === room.id ? 'secondary' : 'primary'}
                  onClick={() => openRoom(room.id)}
                >
                  {selectedRoomId === room.id ? 'You are in this room' : 'Join'}
                </Btn>
              </Card>
            )
          })}
        </div>
      )}

      <h2 className="mb-3 font-display text-lg font-bold">Scheduled</h2>
      {scheduledRooms.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarClock size={28} />}
            title="No events scheduled"
            body="Nothing is on the calendar yet. Schedule an event and let people set a reminder."
            action={<Btn variant="outline" onClick={() => { resetForm(); setModalMode('schedule') }}><CalendarClock size={16} /> Schedule event</Btn>}
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          {scheduledRooms.map((room) => {
            const host = userById(room.hostId)
            const reminded = remindedIds.has(room.id)
            return (
              <Card key={room.id} className="flex flex-wrap items-center gap-4 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet/10 text-violet dark:text-cyanx">
                  {room.kind === 'video' ? <Video size={20} /> : <AudioLines size={20} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{room.title}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {host?.displayName ?? 'Someone'} · {room.scheduledAt ? `${formatClock(room.scheduledAt)} · ${timeAgo(room.scheduledAt)}` : ''} · {room.topic}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Btn variant={reminded ? 'secondary' : 'outline'} onClick={() => remind(room.id)}>
                    <CalendarClock size={16} /> {reminded ? 'Reminder set' : 'Remind me'}
                  </Btn>
                  <Btn onClick={() => openRoom(room.id)}>Join</Btn>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modalMode !== null} onClose={() => { setModalMode(null); resetForm() }} title={modalMode === 'schedule' ? 'Schedule an event' : 'Go live'}>
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="live-title">Title</Label>
            <Input id="live-title" placeholder="What is this room about?" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label>Room type</Label>
            <div className="flex gap-2" role="group" aria-label="Room type">
              <Btn variant={kind === 'audio' ? 'primary' : 'outline'} className="flex-1" onClick={() => setKind('audio')}>
                <AudioLines size={16} /> Audio
              </Btn>
              <Btn variant={kind === 'video' ? 'primary' : 'outline'} className="flex-1" onClick={() => setKind('video')}>
                <Video size={16} /> Video
              </Btn>
            </div>
          </div>
          <div>
            <Label htmlFor="live-topic">Topic</Label>
            <Input id="live-topic" placeholder="e.g. Music, Tech, Football" value={topic} onChange={(e) => setTopic(e.target.value)} />
          </div>
          {modalMode === 'schedule' && (
            <div>
              <Label htmlFor="live-when">Date and time</Label>
              <Input id="live-when" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </div>
          )}
          <Btn onClick={handleCreate} disabled={!title.trim()}>
            {modalMode === 'schedule' ? 'Schedule event' : 'Start live room'}
          </Btn>
        </div>
      </Modal>
    </div>
  )
}
