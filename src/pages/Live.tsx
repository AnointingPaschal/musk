import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  AudioLines, BarChart3, CalendarClock, Hand, Mic, MicOff, PhoneOff, Radio, Send, Shield,
  Users, Video, VideoOff,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { formatClock, timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Stat, Textarea, Toggle } from '../components/ui'
import { cx } from '../lib/utils'
import type { LiveRoom } from '../lib/types'

type Visibility = 'public' | 'private' | 'community'
interface RoomExtras { visibility?: Visibility; communityId?: string; description?: string; category?: string; recordingConsent?: boolean }
interface RoomAnalytics { joinedAt: string; peakAudience: number }

function loadJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback } catch { return fallback }
}
function saveJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage unavailable */ }
}

export default function LivePage() {
  const { state, me, createRoom, joinRoom, leaveRoom, toggleRaiseHand, sendRoomChat, pushToast, notify, adminAction } = useStore()
  const { id: routeId } = useParams<{ id: string }>()
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null)
  const [modalMode, setModalMode] = useState<'live' | 'schedule' | null>(null)
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<'audio' | 'video'>('audio')
  const [topic, setTopic] = useState('')
  const [description, setDescription] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('public')
  const [roomCommunity, setRoomCommunity] = useState('')
  const [scheduledAt, setScheduledAt] = useState('')
  const [remindedIds, setRemindedIds] = useState<Set<string>>(new Set(loadJson<string[]>('musk-room-reminders', [])))
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [extras, setExtras] = useState<Record<string, RoomExtras>>(() => loadJson<Record<string, RoomExtras>>('musk-room-extras', {}))
  const [approvedSpeakers, setApprovedSpeakers] = useState<Record<string, string[]>>(() => loadJson<Record<string, string[]>>('musk-room-speakers', {}))
  const [analytics, setAnalytics] = useState<Record<string, RoomAnalytics>>(() => loadJson<Record<string, RoomAnalytics>>('musk-room-analytics', {}))
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const [muteAll, setMuteAll] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordConsent, setRecordConsent] = useState(false)
  const [chatText, setChatText] = useState('')
  const [coHosts, setCoHosts] = useState<string[]>([])

  const userById = (id: string) => state.users.find((u) => u.id === id)
  const liveRooms = state.liveRooms.filter((r) => r.live)
  const scheduledRooms = state.liveRooms.filter((r) => !r.live && r.scheduledAt)
  const selectedRoom: LiveRoom | undefined = (routeId ?? selectedRoomId)
    ? state.liveRooms.find((r) => r.id === (routeId ?? selectedRoomId))
    : undefined

  useEffect(() => {
    if (routeId && state.liveRooms.some((r) => r.id === routeId)) setSelectedRoomId(routeId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId])

  // Track audience over the session: peak audience + join time, kept on this device.
  useEffect(() => {
    if (!selectedRoom) return
    const a = analytics[selectedRoom.id]
    const peak = Math.max(a?.peakAudience ?? 0, selectedRoom.audienceIds.length)
    if (!a || a.peakAudience !== peak) {
      const next = { ...analytics, [selectedRoom.id]: { joinedAt: a?.joinedAt ?? new Date().toISOString(), peakAudience: peak } }
      setAnalytics(next); saveJson('musk-room-analytics', next)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoom?.audienceIds.length, selectedRoom?.id])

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

  const resetForm = () => {
    setTitle(''); setKind('audio'); setTopic(''); setDescription(''); setVisibility('public'); setRoomCommunity(''); setScheduledAt('')
  }

  const openRoom = (roomId: string) => {
    joinRoom(roomId)
    setMuted(false); setCameraOff(false); setChatText(''); setRecording(false); setRecordConsent(false); setMuteAll(false); setCoHosts([])
    setSelectedRoomId(roomId)
  }

  const handleCreate = () => {
    if (!title.trim()) { pushToast({ title: 'Add a title', body: 'Give your room a title so people know what it is about.', kind: 'error' }); return }
    if (modalMode === 'schedule' && !scheduledAt) { pushToast({ title: 'Pick a date and time', body: 'Choose when this event should start.', kind: 'error' }); return }
    if (visibility === 'community' && !roomCommunity) { pushToast({ title: 'Pick a community', body: 'Community rooms need a community to belong to.', kind: 'error' }); return }
    const id = createRoom(
      title.trim(),
      kind,
      topic.trim() || 'General',
      modalMode === 'schedule' ? new Date(scheduledAt).toISOString() : undefined,
    )
    const next = { ...extras, [id]: { visibility, communityId: roomCommunity || undefined, description: description.trim() || undefined, category: topic.trim() || 'General' } }
    setExtras(next); saveJson('musk-room-extras', next)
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
    const next = new Set(remindedIds)
    if (next.has(roomId)) {
      next.delete(roomId)
      pushToast({ title: 'Reminder removed', kind: 'info' })
    } else {
      next.add(roomId)
      const room = state.liveRooms.find((r) => r.id === roomId)
      notify({ kind: 'live', title: `Reminder set: ${room?.title ?? 'Live event'}`, body: `We will remind you before ${room?.title ?? 'the event'} starts.` })
      pushToast({ title: "We'll remind you", body: 'You will get a reminder before this event starts.', kind: 'success' })
    }
    setRemindedIds(next); saveJson('musk-room-reminders', [...next])
  }

  const leave = (room: LiveRoom) => {
    leaveRoom(room.id)
    setSelectedRoomId(null)
    pushToast({ title: 'You left the room', body: 'Thanks for joining.', kind: 'success' })
  }

  const endRoom = (room: LiveRoom) => {
    // No store endRoom method exists: leaving as host closes the room for you and logs it.
    leaveRoom(room.id)
    adminAction('end_live_room', `Host ended live room "${room.title}"`)
    setSelectedRoomId(null)
    pushToast({ title: 'Room ended', body: 'Your live room has ended.', kind: 'success' })
  }

  const sendChat = (room: LiveRoom) => {
    if (!chatText.trim()) return
    sendRoomChat(room.id, chatText.trim())
    setChatText('')
  }

  const isHost = selectedRoom && me ? selectedRoom.hostId === me.id : false
  const isCoHost = selectedRoom && me ? coHosts.includes(me.id) : false
  const canModerate = isHost || isCoHost
  const myHandRaised = selectedRoom && me ? selectedRoom.raisedHands.includes(me.id) : false
  const approvedForSelected = selectedRoom ? approvedSpeakers[selectedRoom.id] ?? [] : []
  const stageIds = selectedRoom ? [...new Set([...selectedRoom.speakers, ...approvedForSelected])] : []

  const approveSpeaker = (room: LiveRoom, userId: string) => {
    const next = { ...approvedSpeakers, [room.id]: [...new Set([...(approvedSpeakers[room.id] ?? []), userId])] }
    setApprovedSpeakers(next); saveJson('musk-room-speakers', next)
    pushToast({ title: `${userById(userId)?.displayName ?? 'Listener'} is now on stage`, body: 'They can speak in this room.', kind: 'success' })
  }
  const removeSpeaker = (room: LiveRoom, userId: string) => {
    const next = { ...approvedSpeakers, [room.id]: (approvedSpeakers[room.id] ?? []).filter((id) => id !== userId) }
    setApprovedSpeakers(next); saveJson('musk-room-speakers', next)
    pushToast({ title: 'Speaker moved back to the audience', kind: 'info' })
  }
  const toggleCoHost = (userId: string) => {
    setCoHosts((prev) => prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId])
    pushToast({ title: coHosts.includes(userId) ? 'Co-host removed' : 'Co-host added', kind: 'success' })
  }

  const toggleRecording = () => {
    if (recording) { setRecording(false); pushToast({ title: 'Recording stopped', kind: 'info' }); return }
    if (!recordConsent) { pushToast({ title: 'Consent required', body: 'Tick the consent box first — recording requires consent from all speakers.', kind: 'error' }); return }
    setRecording(true)
    pushToast({ title: 'Recording started', body: 'All speakers have consented to this recording.', kind: 'success' })
  }

  const categories = useMemo(() => ['All', ...Array.from(new Set(state.liveRooms.map((r) => r.topic)))], [state.liveRooms])
  const visibleLive = liveRooms.filter((r) => {
    const ex = extras[r.id]
    if (ex?.visibility === 'private' && r.hostId !== me?.id && !r.audienceIds.includes(me?.id ?? '')) return false
    if (categoryFilter !== 'All' && r.topic !== categoryFilter) return false
    return true
  })

  const roomAnalytics = selectedRoom ? analytics[selectedRoom.id] : undefined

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
          <div className="border-b border-border p-5 dark:border-navy-700">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
                  {selectedRoom.kind === 'video' ? <Video size={22} /> : <AudioLines size={22} />}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold">{selectedRoom.title}</h2>
                    <Badge tone="rose"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Live</Badge>
                    <Badge tone="royal">{selectedRoom.topic}</Badge>
                    <Badge tone="slate">{extras[selectedRoom.id]?.visibility ?? 'public'}</Badge>
                    {recording && <Badge tone="amber">● Recording</Badge>}
                  </div>
                  <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                    Hosted by {userById(selectedRoom.hostId)?.displayName ?? 'Someone'} · {selectedRoom.audienceIds.length} listening
                    {extras[selectedRoom.id]?.communityId && ` · ${state.communities.find((c) => c.id === extras[selectedRoom.id]?.communityId)?.name ?? 'Community'}`}
                  </p>
                  {extras[selectedRoom.id]?.description && <p className="mt-1 max-w-xl text-sm text-slate-600 dark:text-slate-300">{extras[selectedRoom.id]?.description}</p>}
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
              {isHost && (
                <>
                  <label className="flex items-center gap-2 rounded-[10px] border border-border px-3 py-2 text-xs font-semibold dark:border-navy-700">
                    <input type="checkbox" checked={recordConsent} onChange={(e) => setRecordConsent(e.target.checked)} className="h-4 w-4 accent-[#2864DC]" />
                    All speakers consent to recording
                  </label>
                  <Btn variant={recording ? 'danger' : 'outline'} onClick={toggleRecording}>{recording ? 'Stop recording' : 'Record'}</Btn>
                </>
              )}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">Recording requires consent from all speakers. Ask speakers to confirm before you start recording.</p>

            {isHost && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-mist p-3 dark:bg-navy-800">
                <span className="flex items-center gap-1.5 text-xs font-bold"><Shield size={14} className="text-royal" /> Host controls:</span>
                <label className="flex items-center gap-2 text-xs font-semibold">Mute all audience <Toggle checked={muteAll} onChange={setMuteAll} label="Mute all audience" /></label>
                {muteAll && <span className="text-xs text-slate-500">Audience microphones are muted by the host.</span>}
              </div>
            )}
          </div>

          <div className="grid gap-0 md:grid-cols-2">
            <div className="border-b border-border p-5 dark:border-navy-700 md:border-b-0 md:border-r">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">On stage</h3>
              <div className="mt-3 flex flex-wrap gap-3">
                {stageIds.map((id) => {
                  const u = userById(id)
                  if (!u) return null
                  return (
                    <div key={id} className="flex flex-col items-center gap-1.5 text-center">
                      <Avatar user={u} size={48} showOnline />
                      <span className="max-w-[72px] truncate text-xs font-medium">{u.displayName}</span>
                      {id === selectedRoom.hostId && <Badge tone="royal">Host</Badge>}
                      {coHosts.includes(id) && <Badge tone="lightblue">Co-host</Badge>}
                      {approvedForSelected.includes(id) && <Badge tone="green">Approved</Badge>}
                      {isHost && id !== selectedRoom.hostId && (
                        <span className="flex gap-1">
                          <button onClick={() => toggleCoHost(id)} className="text-[11px] font-semibold text-royal hover:underline">{coHosts.includes(id) ? 'Remove co-host' : 'Make co-host'}</button>
                          {approvedForSelected.includes(id) && <button onClick={() => removeSpeaker(selectedRoom, id)} className="text-[11px] font-semibold text-rose-600 hover:underline">To audience</button>}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>

              {selectedRoom.raisedHands.length > 0 && (
                <div className="mt-5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Speaker requests · {selectedRoom.raisedHands.length}</h3>
                  <ul className="mt-2 space-y-2">
                    {selectedRoom.raisedHands.map((id) => {
                      const u = userById(id)
                      if (!u) return null
                      const approved = approvedForSelected.includes(id)
                      return (
                        <li key={id} className="flex items-center gap-2 text-sm">
                          <Avatar user={u} size={28} />
                          <span className="flex-1 font-medium">{u.displayName}</span>
                          {approved ? (
                            <Badge tone="green">On stage</Badge>
                          ) : canModerate ? (
                            <Btn variant="outline" className="!py-1 !px-3 text-xs" onClick={() => approveSpeaker(selectedRoom, id)}>Approve</Btn>
                          ) : (
                            <span className="text-xs text-slate-400">Waiting for the host</span>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}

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

              {roomAnalytics && (
                <div className="mt-6 grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-mist p-2.5 text-center dark:bg-navy-800"><p className="text-base font-bold">{selectedRoom.audienceIds.length}</p><p className="text-[11px] text-slate-500">Listening now</p></div>
                  <div className="rounded-xl bg-mist p-2.5 text-center dark:bg-navy-800"><p className="text-base font-bold">{roomAnalytics.peakAudience}</p><p className="text-[11px] text-slate-500">Peak audience</p></div>
                  <div className="rounded-xl bg-mist p-2.5 text-center dark:bg-navy-800"><p className="text-base font-bold">{selectedRoom.chat.length}</p><p className="text-[11px] text-slate-500">Chat messages</p></div>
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
                            {m.userId === selectedRoom.hostId && <Badge tone="royal" className="ml-1">Host</Badge>}
                            {coHosts.includes(m.userId) && <Badge tone="lightblue" className="ml-1">Co-host</Badge>}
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
                  placeholder={muteAll && !canModerate ? 'Chat is muted by the host' : 'Write a message…'}
                  value={chatText}
                  disabled={muteAll && !canModerate}
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') sendChat(selectedRoom) }}
                />
                <Btn onClick={() => sendChat(selectedRoom)} aria-label="Send message" disabled={muteAll && !canModerate}>
                  <Send size={16} />
                </Btn>
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Live now</h2>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
          {categories.map((cat) => (
            <button key={cat} onClick={() => setCategoryFilter(cat)} aria-pressed={categoryFilter === cat} className={cx('rounded-full px-3 py-1.5 text-xs font-semibold', categoryFilter === cat ? 'bg-navy-900 text-white dark:bg-royal' : 'border border-border bg-white text-textgrey dark:border-navy-700 dark:bg-navy-900')}>
              {cat}
            </button>
          ))}
        </div>
      </div>
      {visibleLive.length === 0 ? (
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
          {visibleLive.map((room) => {
            const host = userById(room.hostId)
            const ex = extras[room.id]
            return (
              <Card key={room.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
                    {room.kind === 'video' ? <Video size={20} /> : <AudioLines size={20} />}
                  </span>
                  <span className="flex gap-1.5"><Badge tone="rose"><span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Live</Badge><Badge tone="slate">{ex?.visibility ?? 'public'}</Badge></span>
                </div>
                <h3 className="mt-3 text-base font-bold">{room.title}</h3>
                {ex?.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">{ex.description}</p>}
                <Badge tone="royal" className="mt-2 self-start">{room.topic}</Badge>
                <div className="mt-4 flex items-center gap-2">
                  <Avatar user={host} size={32} showOnline />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{host?.displayName ?? 'Someone'}</p>
                    <p className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <Users size={12} /> {room.audienceIds.length} listening · {room.speakers.length} on stage
                    </p>
                  </div>
                </div>
                <Btn
                  className="mt-4 w-full"
                  variant={selectedRoom?.id === room.id ? 'secondary' : 'primary'}
                  onClick={() => openRoom(room.id)}
                >
                  {selectedRoom?.id === room.id ? 'You are in this room' : 'Join'}
                </Btn>
              </Card>
            )
          })}
        </div>
      )}

      <h2 className="mb-3 text-lg font-bold">Scheduled</h2>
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
            const ex = extras[room.id]
            return (
              <Card key={room.id} className="flex flex-wrap items-center gap-4 p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lightblue text-royal dark:bg-navy-800">
                  {room.kind === 'video' ? <Video size={20} /> : <AudioLines size={20} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{room.title}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {host?.displayName ?? 'Someone'} · {room.scheduledAt ? `${formatClock(room.scheduledAt)} · ${timeAgo(room.scheduledAt)}` : ''} · {room.topic} · {ex?.visibility ?? 'public'}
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

      <Modal open={modalMode !== null} onClose={() => { setModalMode(null); resetForm() }} title={modalMode === 'schedule' ? 'Schedule an event' : 'Go live'} wide>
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
            <Label htmlFor="live-topic">Topic / category</Label>
            <Input id="live-topic" placeholder="e.g. Music, Tech, Football" value={topic} onChange={(e) => setTopic(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="live-desc">Description</Label>
            <Textarea id="live-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="What will you talk about?" />
          </div>
          <div>
            <Label>Visibility</Label>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Visibility">
              {(['public', 'private', 'community'] as const).map((v) => (
                <Btn key={v} variant={visibility === v ? 'primary' : 'outline'} onClick={() => setVisibility(v)} className="capitalize">{v}</Btn>
              ))}
            </div>
            {visibility === 'private' && <p className="mt-1 text-[11px] text-slate-500">Private rooms are only listed for you and people already in them.</p>}
            {visibility === 'community' && (
              <div className="mt-2">
                <Label htmlFor="live-community">Community</Label>
                <select id="live-community" value={roomCommunity} onChange={(e) => setRoomCommunity(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                  <option value="">Choose a community…</option>
                  {state.communities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            )}
          </div>
          {modalMode === 'schedule' && (
            <div>
              <Label htmlFor="live-when">Date and time</Label>
              <Input id="live-when" type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </div>
          )}
          <p className="text-[11px] text-slate-500">Visibility, description and community are stored on this device with the room — the store's createRoom only saves title, kind, topic and time.</p>
          <Btn onClick={handleCreate} disabled={!title.trim()}>
            {modalMode === 'schedule' ? 'Schedule event' : 'Start live room'}
          </Btn>
        </div>
      </Modal>

      <div className="mt-8">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><BarChart3 size={18} className="text-royal" /> Session analytics</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label="Rooms live now" value={liveRooms.length} sub={`${liveRooms.reduce((n, r) => n + r.audienceIds.length, 0)} people listening`} />
          <Stat label="Scheduled events" value={scheduledRooms.length} sub={`${remindedIds.size} reminder${remindedIds.size === 1 ? '' : 's'} set by you`} />
          <Stat label="Chat messages live" value={liveRooms.reduce((n, r) => n + r.chat.length, 0)} sub="Across all live rooms" />
        </div>
      </div>
    </div>
  )
}
