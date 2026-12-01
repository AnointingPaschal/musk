import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowDownLeft, ArrowUpRight, Delete, Mic, MicOff, MonitorUp, Phone, PhoneCall, PhoneIncoming,
  PhoneMissed, PhoneOff, PhoneOutgoing, Search, Shuffle, UserPlus, UserX, Video, VideoOff,
  Volume2, VolumeX,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar, Badge, Btn, Card, EmptyState, Input, PageHeader } from '../components/ui'
import { cx, formatDuration, timeAgo } from '../lib/utils'
import type { User } from '../lib/types'

interface ActiveCall { peerId: string; kind: 'audio' | 'video'; startedAt: number; participantIds: string[] }
interface Incoming { peerId: string; kind: 'audio' | 'video' }

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']

function connectionQuality(): string {
  const nav = navigator as Navigator & { connection?: { effectiveType?: string; downlink?: number } }
  const eff = nav.connection?.effectiveType
  if (!eff) return 'Good — local preview only, no peer connection yet'
  if (eff === '4g') return 'Excellent (4G)'
  if (eff === '3g') return 'Fair (3G)'
  return `Limited (${eff})`
}

export default function CallsPage() {
  const { state, me, addCall, pushToast, notify } = useStore()
  const location = useLocation()
  const navigate = useNavigate()
  const [digits, setDigits] = useState('')
  const [contactSearch, setContactSearch] = useState('')
  const [active, setActive] = useState<ActiveCall | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [muted, setMuted] = useState(false)
  const [speaker, setSpeaker] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const [incoming, setIncoming] = useState<Incoming | null>(null)
  const [mediaNotice, setMediaNotice] = useState('')
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null)
  const [groupPick, setGroupPick] = useState<string[]>([])
  const [showGroupPick, setShowGroupPick] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [addParticipantOpen, setAddParticipantOpen] = useState(false)
  const [quality, setQuality] = useState('Good — local preview only, no peer connection yet')
  const videoRef = useRef<HTMLVideoElement>(null)
  const screenRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)
  const activeRef = useRef<ActiveCall | null>(null)
  const startedRef = useRef(false)

  const meId = me?.id ?? ''
  const users = state.users.filter((u) => u.id !== meId && u.status === 'active')
  const peer = (id: string | null | undefined): User | undefined => state.users.find((u) => u.id === id)

  useEffect(() => {
    if (!active) return
    const t = window.setInterval(() => setElapsed(Math.floor((Date.now() - active.startedAt) / 1000)), 500)
    return () => window.clearInterval(t)
  }, [active])

  useEffect(() => { activeRef.current = active }, [active])
  useEffect(() => { if (active) setQuality(connectionQuality()) }, [active])

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop())
    streamRef.current = null
    screenStreamRef.current?.getTracks().forEach((tr) => tr.stop())
    screenStreamRef.current = null
    setSharing(false)
    if (videoRef.current) videoRef.current.srcObject = null
    if (screenRef.current) screenRef.current.srcObject = null
  }

  useEffect(() => () => stopStream(), [])

  const startCall = async (peerId: string, kind: 'audio' | 'video', extraIds: string[] = []) => {
    const p = peer(peerId)
    if (!p) return
    setIncoming(null)
    setMediaNotice('')
    setMuted(false); setSpeaker(false); setCameraOff(false)
    const call: ActiveCall = { peerId, kind, startedAt: Date.now(), participantIds: [...new Set([peerId, ...extraIds])] }
    setActive(call)
    setElapsed(0)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' })
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
    } catch (err) {
      const name = err instanceof DOMException ? err.name : ''
      setMediaNotice(name === 'NotAllowedError'
        ? 'Camera/microphone permission denied — the call continues without local media. Allow access in your browser settings to enable your camera and mic.'
        : 'Camera/mic unavailable — continuing without local media. Your call history still works below.')
    }
    pushToast({ title: extraIds.length > 0 ? `Group ${kind} call started` : kind === 'video' ? `Video call with ${p.displayName}` : `Calling ${p.displayName}`, kind: 'info' })
  }

  // Deep-link from Chat: /calls with { peerId, kind, groupIds } in location state
  useEffect(() => {
    const s = location.state as { peerId?: string; kind?: 'audio' | 'video'; groupIds?: string[] } | null
    if (s?.peerId && !startedRef.current) {
      startedRef.current = true
      void startCall(s.peerId, s.kind ?? 'audio', s.groupIds ?? [])
      navigate('/calls', { replace: true, state: null })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state])

  const endCall = (log = true) => {
    const call = activeRef.current
    if (!call) return
    const seconds = Math.floor((Date.now() - call.startedAt) / 1000)
    stopStream()
    setActive(null); setElapsed(0)
    if (log) {
      addCall(call.peerId, call.kind, 'out', seconds, false)
      pushToast({ title: 'Call ended', body: `Call lasted ${formatDuration(seconds)}.`, kind: 'info' })
    }
  }

  const simulateIncoming = () => {
    const online = users.filter((u) => u.online)
    const pool = online.length ? online : users
    if (!pool.length) { pushToast({ title: 'No one to call right now', kind: 'error' }); return }
    const pick = pool[Math.floor(Math.random() * pool.length)]
    setIncoming({ peerId: pick.id, kind: Math.random() > 0.5 ? 'video' : 'audio' })
  }

  const declineIncoming = () => {
    if (!incoming) return
    const name = peer(incoming.peerId)?.displayName ?? 'Caller'
    addCall(incoming.peerId, incoming.kind, 'in', 0, true)
    notify({ kind: 'message', title: `Missed call from ${name}`, body: `You missed a ${incoming.kind} call from ${name}.` })
    pushToast({ title: 'Call declined', body: `${name} will see a missed call.`, kind: 'info' })
    setIncoming(null)
  }

  const missIncoming = () => {
    if (!incoming) return
    const name = peer(incoming.peerId)?.displayName ?? 'Caller'
    addCall(incoming.peerId, incoming.kind, 'in', 0, true)
    notify({ kind: 'message', title: `Missed call from ${name}`, body: `You missed a ${incoming.kind} call from ${name}.` })
    pushToast({ title: 'Missed call logged', body: `Missed ${incoming.kind} call from ${name}.`, kind: 'info' })
    setIncoming(null)
  }

  const dialCall = () => {
    if (!selectedContactId) {
      pushToast({ title: 'Choose a contact first', body: 'Pick someone from the contact list, then tap call.', kind: 'error' })
      return
    }
    void startCall(selectedContactId, 'audio')
  }

  const startGroupCall = (kind: 'audio' | 'video') => {
    if (groupPick.length === 0) { pushToast({ title: 'Pick at least one person', kind: 'error' }); return }
    const [first, ...rest] = groupPick
    void startCall(first, kind, rest)
    setShowGroupPick(false); setGroupPick([])
  }

  const toggleScreenShare = async () => {
    if (sharing) {
      screenStreamRef.current?.getTracks().forEach((tr) => tr.stop())
      screenStreamRef.current = null
      if (screenRef.current) screenRef.current.srcObject = null
      setSharing(false)
      return
    }
    const dm = navigator.mediaDevices as MediaDevices & { getDisplayMedia?: (c?: MediaStreamConstraints) => Promise<MediaStream> }
    if (!dm.getDisplayMedia) {
      pushToast({ title: 'Screen sharing is not supported here', body: 'This browser does not support getDisplayMedia. Try a desktop browser.', kind: 'error' })
      return
    }
    try {
      const stream = await dm.getDisplayMedia({ video: true })
      screenStreamRef.current = stream
      if (screenRef.current) screenRef.current.srcObject = stream
      setSharing(true)
      stream.getVideoTracks()[0]?.addEventListener('ended', () => setSharing(false))
    } catch {
      pushToast({ title: 'Screen share cancelled', body: 'Screen sharing was not started.', kind: 'info' })
    }
  }

  const addParticipant = (userId: string) => {
    setActive((prev) => prev ? { ...prev, participantIds: [...new Set([...prev.participantIds, userId])] } : prev)
    setAddParticipantOpen(false)
    pushToast({ title: `${peer(userId)?.displayName ?? 'Participant'} added to the call`, kind: 'success' })
  }
  const removeParticipant = (userId: string) => {
    setActive((prev) => {
      if (!prev) return prev
      const rest = prev.participantIds.filter((id) => id !== userId)
      if (rest.length === 0) { pushToast({ title: 'Everyone has left — ending the call', kind: 'info' }); return null }
      return { ...prev, participantIds: rest, peerId: rest[0] }
    })
  }

  const history = [...state.calls].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const missedCount = history.filter((c) => c.missed).length
  const contacts = users
    .filter((u) => !contactSearch.trim() || u.displayName.toLowerCase().includes(contactSearch.toLowerCase()) || u.username.toLowerCase().includes(contactSearch.toLowerCase()))
    .sort((a, b) => Number(b.online) - Number(a.online) || a.displayName.localeCompare(b.displayName))

  const activePeer = active ? peer(active.peerId) : undefined
  const incomingPeer = incoming ? peer(incoming.peerId) : undefined

  if (!state.featureFlags.calls) {
    return (
      <div>
        <PageHeader title="Calls" subtitle="Voice and video calls with your people." />
        <Card><EmptyState icon={<PhoneCall size={26} />} title="Calls are currently unavailable" body="Voice and video calls are turned off right now. Please check back later." /></Card>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Calls"
        subtitle="Call your people, start a group call, or dial from the keypad."
        action={
          <div className="flex flex-wrap gap-2">
            <Btn variant="outline" onClick={() => setShowGroupPick((v) => !v)}><UserPlus size={16} /> Group call</Btn>
            <Btn variant="outline" onClick={simulateIncoming}><PhoneIncoming size={16} /> Simulate incoming call</Btn>
          </div>
        }
      />

      {showGroupPick && !active && (
        <Card className="mb-5 p-5">
          <h2 className="text-base font-bold">Start a group call</h2>
          <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Pick two or more people. The first person you pick is the main contact; the rest join the same call.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {users.map((u) => {
              const picked = groupPick.includes(u.id)
              return (
                <button key={u.id} onClick={() => setGroupPick((prev) => picked ? prev.filter((id) => id !== u.id) : [...prev, u.id])} aria-pressed={picked} className={cx('flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold', picked ? 'border-royal bg-lightblue text-navy-900 dark:bg-navy-800 dark:text-white' : 'border-border bg-white dark:border-navy-700 dark:bg-navy-900')}>
                  <Avatar user={u} size={24} /> {u.displayName}
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex gap-2">
            <Btn onClick={() => startGroupCall('audio')} disabled={groupPick.length === 0}><Phone size={16} /> Audio call ({groupPick.length})</Btn>
            <Btn variant="outline" onClick={() => startGroupCall('video')} disabled={groupPick.length === 0}><Video size={16} /> Video call ({groupPick.length})</Btn>
          </div>
        </Card>
      )}

      {active && activePeer && (
        <Card className="mb-5 overflow-hidden">
          <div className="flex flex-col items-center bg-navy-950 px-6 py-8 text-center text-white">
            <Avatar user={activePeer} size={96} />
            <h2 className="mt-4 text-xl font-bold tracking-tight">{active.participantIds.length > 1 ? `Group call · ${active.participantIds.length} participants` : activePeer.displayName}</h2>
            <p className="mt-1 text-sm text-slate-300">{active.kind === 'video' ? 'Video call' : 'Voice call'} · {formatDuration(elapsed)}</p>
            <p className="mt-1 text-xs text-slate-400">Call quality: {quality}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {active.participantIds.map((id) => {
                const u = peer(id)
                if (!u) return null
                return (
                  <span key={id} className="flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold">
                    <Avatar user={u} size={20} /> {u.displayName}
                    {active.participantIds.length > 1 && (
                      <button aria-label={`Remove ${u.displayName} from call`} onClick={() => removeParticipant(id)} className="rounded-full p-0.5 text-slate-300 hover:text-white"><UserX size={12} /></button>
                    )}
                  </span>
                )
              })}
              <button onClick={() => setAddParticipantOpen((v) => !v)} className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold hover:bg-white/20"><UserPlus size={13} /> Add</button>
            </div>
            {addParticipantOpen && (
              <div className="mt-3 flex max-h-40 flex-wrap justify-center gap-1.5 overflow-y-auto">
                {users.filter((u) => !active.participantIds.includes(u.id)).map((u) => (
                  <button key={u.id} onClick={() => addParticipant(u.id)} className="flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-navy-900"><Avatar user={u} size={18} /> {u.displayName}</button>
                ))}
              </div>
            )}
            {active.kind === 'video' && !cameraOff && (
              <video ref={videoRef} autoPlay muted playsInline className="mt-5 h-44 w-full max-w-md rounded-2xl bg-navy-800 object-cover" aria-label="Your camera preview" />
            )}
            {active.kind === 'video' && cameraOff && (
              <div className="mt-5 flex h-44 w-full max-w-md items-center justify-center rounded-2xl bg-navy-800 text-sm text-slate-400"><VideoOff size={20} className="mr-2" /> Camera off</div>
            )}
            {sharing && (
              <video ref={screenRef} autoPlay muted playsInline className="mt-5 h-44 w-full max-w-md rounded-2xl bg-navy-800 object-cover" aria-label="Screen share preview" />
            )}
            {mediaNotice && <p className="mt-4 max-w-md rounded-xl bg-amber-500/15 px-3 py-2 text-xs text-amber-200">{mediaNotice}</p>}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button aria-label={muted ? 'Unmute microphone' : 'Mute microphone'} title={muted ? 'Unmute' : 'Mute'} onClick={() => { setMuted((v) => !v); streamRef.current?.getAudioTracks().forEach((t) => { t.enabled = muted }) }} className={cx('flex h-12 w-12 items-center justify-center rounded-full', muted ? 'bg-white text-navy-950' : 'bg-white/15 text-white hover:bg-white/25')}>
                {muted ? <MicOff size={20} /> : <Mic size={20} />}
              </button>
              <button aria-label={speaker ? 'Turn speaker off' : 'Turn speaker on'} title="Speaker" onClick={() => setSpeaker((v) => !v)} className={cx('flex h-12 w-12 items-center justify-center rounded-full', speaker ? 'bg-white text-navy-950' : 'bg-white/15 text-white hover:bg-white/25')}>
                {speaker ? <Volume2 size={20} /> : <VolumeX size={20} />}
              </button>
              {active.kind === 'video' && (
                <button aria-label={cameraOff ? 'Turn camera on' : 'Turn camera off'} title="Camera" onClick={() => { setCameraOff((v) => !v); streamRef.current?.getVideoTracks().forEach((t) => { t.enabled = cameraOff }) }} className={cx('flex h-12 w-12 items-center justify-center rounded-full', cameraOff ? 'bg-white text-navy-950' : 'bg-white/15 text-white hover:bg-white/25')}>
                  {cameraOff ? <VideoOff size={20} /> : <Video size={20} />}
                </button>
              )}
              <button aria-label={sharing ? 'Stop screen sharing' : 'Share screen'} title="Share screen" onClick={() => void toggleScreenShare()} className={cx('flex h-12 w-12 items-center justify-center rounded-full', sharing ? 'bg-white text-navy-950' : 'bg-white/15 text-white hover:bg-white/25')}>
                <MonitorUp size={20} />
              </button>
              <button aria-label="End call" title="End call" onClick={() => endCall()} className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-lift hover:bg-rose-700"><PhoneOff size={22} /></button>
            </div>
            <p className="mt-3 text-xs text-slate-400">{muted ? 'Microphone muted' : ''}{speaker ? ' · Speaker on' : ''}{sharing ? ' · Sharing screen' : ''}</p>
          </div>
        </Card>
      )}

      {incoming && incomingPeer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4" role="dialog" aria-modal="true" aria-label="Incoming call">
          <Card className="w-full max-w-sm p-6 text-center">
            <Avatar user={incomingPeer} size={88} className="mx-auto" />
            <h2 className="mt-4 text-lg font-bold">{incomingPeer.displayName}</h2>
            <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-slate-500"><PhoneIncoming size={15} className="text-success" /> Incoming {incoming.kind} call…</p>
            <div className="mt-6 flex justify-center gap-4">
              <button aria-label="Decline call" onClick={declineIncoming} className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white hover:bg-rose-700"><PhoneOff size={22} /></button>
              <button aria-label="Accept call" onClick={() => void startCall(incoming.peerId, incoming.kind)} className="flex h-14 w-14 items-center justify-center rounded-full bg-success text-white hover:bg-emerald-600"><Phone size={22} /></button>
            </div>
            <button onClick={missIncoming} className="mt-4 text-xs font-semibold text-textgrey hover:underline">Let it ring out (log as missed)</button>
          </Card>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card className="p-4 sm:p-5">
          <h2 className="mb-1 text-base font-bold">Recent calls</h2>
          <p className="mb-3 text-xs text-textgrey dark:text-slate-400">{history.length} call{history.length === 1 ? '' : 's'} · {missedCount} missed</p>
          {history.length === 0 && (
            <EmptyState icon={<PhoneCall size={24} />} title="No calls yet" body="Your recent calls will show up here. Call someone from the contacts list to get started." />
          )}
          <ul className="divide-y divide-slate-100 dark:divide-navy-800">
            {history.map((c) => {
              const p = peer(c.peerId)
              return (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <Avatar user={p} size={42} showOnline />
                  <span className="min-w-0 flex-1">
                    <span className={cx('flex items-center gap-1.5 text-sm font-semibold', c.missed && 'text-rose-600 dark:text-rose-400')}>
                      {c.missed ? <PhoneMissed size={15} /> : c.direction === 'in' ? <ArrowDownLeft size={15} className="text-success" /> : <ArrowUpRight size={15} className="text-royal" />}
                      {p?.displayName ?? 'Unknown'}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {c.missed ? 'Missed' : c.direction === 'in' ? 'Incoming' : 'Outgoing'} · {c.kind === 'video' ? 'Video' : 'Audio'}
                      {c.durationSec > 0 ? ` · ${formatDuration(c.durationSec)}` : ''} · {timeAgo(c.createdAt)}
                    </span>
                  </span>
                  {c.kind === 'video' ? <Video size={16} className="text-slate-400" /> : <Phone size={16} className="text-slate-400" />}
                  <Btn variant="outline" className="!px-3 !py-2 text-xs" onClick={() => void startCall(c.peerId, c.kind)}>
                    <PhoneOutgoing size={14} /> Call back
                  </Btn>
                </li>
              )
            })}
          </ul>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-3 text-base font-bold">Dial pad</h2>
            <div className="flex items-center gap-2">
              <Input value={digits} onChange={(e) => setDigits(e.target.value.replace(/[^0-9*#]/g, ''))} placeholder="Enter a number" aria-label="Phone number" inputMode="tel" className="text-center text-lg font-semibold tracking-widest" />
              <button aria-label="Delete last digit" onClick={() => setDigits((d) => d.slice(0, -1))} className="rounded-xl p-2.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-800"><Delete size={18} /></button>
            </div>
            <div className="mx-auto mt-4 grid max-w-[260px] grid-cols-3 gap-2">
              {KEYS.map((k) => (
                <button key={k} onClick={() => setDigits((d) => d + k)} aria-label={`Dial ${k}`} className="rounded-2xl bg-mist py-3.5 text-lg font-bold hover:bg-lightblue hover:text-royal dark:bg-navy-800 dark:hover:bg-navy-700">
                  {k}
                </button>
              ))}
            </div>
            <Btn className="mt-4 w-full" onClick={dialCall} disabled={active != null}>
              <Phone size={16} /> {selectedContactId ? `Call ${peer(selectedContactId)?.displayName ?? ''}` : 'Call'}
            </Btn>
            {selectedContactId && <p className="mt-2 text-center text-xs text-slate-500">Calling {peer(selectedContactId)?.displayName}{digits ? ` · dialled ${digits}` : ''}</p>}
            <button onClick={simulateIncoming} className="mt-3 flex w-full items-center justify-center gap-2 text-xs font-semibold text-royal hover:underline"><Shuffle size={13} /> Test an incoming call</button>
          </Card>

          <Card className="p-4 sm:p-5">
            <h2 className="mb-3 text-base font-bold">Contacts</h2>
            <div className="relative mb-3">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input value={contactSearch} onChange={(e) => setContactSearch(e.target.value)} placeholder="Search contacts" aria-label="Search contacts" className="!pl-9 !py-2 text-sm" />
            </div>
            <ul className="max-h-96 space-y-1 overflow-y-auto">
              {contacts.map((u) => (
                <li key={u.id} className={cx('flex items-center gap-3 rounded-xl px-2 py-2', selectedContactId === u.id && 'bg-lightblue dark:bg-navy-800')}>
                  <button onClick={() => setSelectedContactId(u.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Select ${u.displayName}`}>
                    <Avatar user={u} size={40} showOnline />
                    <span className="min-w-0"><span className="block truncate text-sm font-semibold">{u.displayName}</span><span className="block text-xs text-slate-500">@{u.username}{u.online ? ' · Online' : ''}</span></span>
                  </button>
                  <button aria-label={`Audio call ${u.displayName}`} title="Audio call" onClick={() => void startCall(u.id, 'audio')} className="rounded-full p-2.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-800"><Phone size={17} /></button>
                  <button aria-label={`Video call ${u.displayName}`} title="Video call" onClick={() => void startCall(u.id, 'video')} className="rounded-full p-2.5 text-slate-500 hover:bg-mist dark:hover:bg-navy-800"><Video size={17} /></button>
                </li>
              ))}
              {contacts.length === 0 && <li className="py-4 text-center text-sm text-slate-500">No contacts match that search.</li>}
            </ul>
            {selectedContactId && <Badge tone="violet" className="mt-3"><Phone size={12} /> Selected: {peer(selectedContactId)?.displayName}</Badge>}
          </Card>
        </div>
      </div>
    </div>
  )
}
