import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Archive, ArrowLeft, BellOff, CalendarClock, Check, CheckCheck, Download, FileText, Flag, Forward,
  Image as ImageIcon, Info, Link2, MapPin, Mic, Paperclip, Pencil, Phone, PhoneCall, Pin, Reply,
  Search, Send, Smile, Star, Trash2, Users, Video, VolumeX, X,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, Textarea, Toggle } from '../components/ui'
import { cx, downloadText, fileToDataUrl, formatClock, timeAgo, uid } from '../lib/utils'
import type { Conversation, Message, User } from '../lib/types'

const EMOJIS = ['❤️', '👍', '😂', '🔥', '🎉', '😮', '🙏', '👏']
const CANNED: string[] = [
  'That sounds great — tell me more.',
  'Haha, exactly! I was thinking the same thing.',
  'Let me check and get back to you on that.',
  'Perfect, let’s do it. What time works for you?',
  'Love that idea. Send me the details when you can.',
]
// Built-in GIF set — animated-style placeholders rendered from emoji art.
// Clearly labelled "GIF" in the UI; no external GIF service is used.
const GIFS = [
  { art: '🎉', label: 'Celebration' },
  { art: '👏', label: 'Applause' },
  { art: '😂', label: 'Laughing' },
  { art: '❤️', label: 'Love' },
  { art: '🔥', label: 'On fire' },
  { art: '🤝', label: 'Deal' },
  { art: '☕', label: 'Coffee break' },
  { art: '🌅', label: 'Good morning' },
]
const STICKERS = ['😀', '😎', '🥳', '😴', '🤗', '😇', '🤩', '😜']
const PLACES = [
  { name: 'Lagos, Nigeria', lat: 6.5244, lng: 3.3792 },
  { name: 'Abuja, Nigeria', lat: 9.0579, lng: 7.4951 },
  { name: 'London, UK', lat: 51.5074, lng: -0.1278 },
  { name: 'New York, USA', lat: 40.7128, lng: -74.006 },
  { name: 'Nairobi, Kenya', lat: -1.2921, lng: 36.8219 },
]

type Filter = 'all' | 'unread' | 'groups' | 'archived' | 'requests' | 'starred' | 'pinned'

interface StoredInvite { link: string; expiresAt: string; approval: boolean }
interface StoredPoll { question: string; options: { id: string; label: string; votes: string[] }[] }
interface ScheduledMsg { id: string; conversationId: string; text: string; at: string }

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function saveJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage unavailable */ }
}

function convName(conv: Conversation, users: User[], meId: string): string {
  if (conv.type === 'group') return conv.name || 'Group chat'
  const peer = users.find((u) => u.id !== meId && conv.memberIds.includes(u.id))
  return peer?.displayName || 'Chat'
}
function convPeer(conv: Conversation, users: User[], meId: string): User | undefined {
  if (conv.type === 'group') return undefined
  return users.find((u) => u.id !== meId && conv.memberIds.includes(u.id))
}
function highlight(text: string, query: string) {
  if (!query.trim()) return text
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx < 0) return text
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-amber-300/70 text-slate-900 dark:bg-amber-400/60 dark:text-white">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  )
}

export default function ChatPage() {
  const { state, me, sendMessage, editMessage, deleteMessage, reactMessage, forwardMessage, createGroup, createDm, toggleMute, toggleArchive, markConversationRead, pushToast, blockUser, updateProfile, adminAction } = useStore()
  const navigate = useNavigate()
  const { id: routeId } = useParams<{ id: string }>()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [newGroupOpen, setNewGroupOpen] = useState(false)
  const [groupName, setGroupName] = useState('')
  const [groupMembers, setGroupMembers] = useState<string[]>([])
  const [composer, setComposer] = useState('')
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [pickerFor, setPickerFor] = useState<string | null>(null)
  const [forwardFor, setForwardFor] = useState<Message | null>(null)
  const [msgSearch, setMsgSearch] = useState('')
  const [showInfo, setShowInfo] = useState(false)
  const [infoTab, setInfoTab] = useState<'members' | 'media'>('members')
  const [simMessages, setSimMessages] = useState<Message[]>([])
  const [typing, setTyping] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recSeconds, setRecSeconds] = useState(0)
  const [gifOpen, setGifOpen] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationConsent, setLocationConsent] = useState(false)
  const [locationPlace, setLocationPlace] = useState(PLACES[0].name)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scheduleText, setScheduleText] = useState('')
  const [scheduleAt, setScheduleAt] = useState('')
  const [scheduled, setScheduled] = useState<ScheduledMsg[]>(() => loadJson<ScheduledMsg[]>('musk-scheduled-msgs', []))
  const [pollOpen, setPollOpen] = useState(false)
  const [pollQuestion, setPollQuestion] = useState('')
  const [pollOptions, setPollOptions] = useState(['', ''])
  const [announceOpen, setAnnounceOpen] = useState(false)
  const [announceText, setAnnounceText] = useState('')
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [starredMsgs, setStarredMsgs] = useState<Set<string>>(() => new Set(loadJson<string[]>('musk-starred-msgs', [])))
  const [pinnedConvs, setPinnedConvs] = useState<Set<string>>(() => new Set(loadJson<string[]>('musk-pinned-convs', [])))
  const [invites, setInvites] = useState<Record<string, StoredInvite>>(() => loadJson<Record<string, StoredInvite>>('musk-invites', {}))
  const [polls, setPolls] = useState<Record<string, StoredPoll>>(() => loadJson<Record<string, StoredPoll>>('musk-polls', {}))
  const fileRef = useRef<HTMLInputElement>(null)
  const imageRef = useRef<HTMLInputElement>(null)
  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const recStartRef = useRef(0)
  const recTimerRef = useRef<number | null>(null)
  const replyTimerRef = useRef<number | null>(null)
  const schedTimersRef = useRef<Record<string, number>>({})
  const bottomRef = useRef<HTMLDivElement>(null)

  const meId = me?.id ?? ''
  const users = state.users
  const conversations = state.conversations
  const selected = conversations.find((c) => c.id === selectedId) ?? null
  const peer = selected ? convPeer(selected, users, meId) : undefined

  // Deep-link: /messages/:id (route is registered by the coordinator; /chat has no param)
  useEffect(() => {
    if (routeId && conversations.some((c) => c.id === routeId)) setSelectedId(routeId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId])

  const sortedConvs = useMemo(() => {
    const withLast = conversations.map((c) => {
      const msgs = state.messages.filter((m) => m.conversationId === c.id)
      return { conv: c, last: msgs[msgs.length - 1] }
    })
    withLast.sort((a, b) => {
      const pa = pinnedConvs.has(a.conv.id) ? 1 : 0
      const pb = pinnedConvs.has(b.conv.id) ? 1 : 0
      if (pa !== pb) return pb - pa
      return (b.last?.createdAt ?? b.conv.createdAt).localeCompare(a.last?.createdAt ?? a.conv.createdAt)
    })
    return withLast
  }, [conversations, state.messages, pinnedConvs])

  const unreadOf = (conv: Conversation) =>
    state.messages.filter((m) => m.conversationId === conv.id && m.senderId !== meId && !m.readBy.includes(meId)).length

  const filtered = sortedConvs.filter(({ conv }) => {
    const name = convName(conv, users, meId).toLowerCase()
    const username = convPeer(conv, users, meId)?.username.toLowerCase() ?? ''
    const q = search.trim().toLowerCase()
    if (q && !name.includes(q) && !username.includes(q)) return false
    const unread = unreadOf(conv)
    switch (filter) {
      case 'unread': return unread > 0 && !conv.archived
      case 'groups': return conv.type === 'group' && !conv.archived
      case 'archived': return conv.archived
      case 'requests': {
        if (conv.type !== 'dm' || conv.archived) return false
        const p = convPeer(conv, users, meId)
        return !!p && !me?.following.includes(p.id) && p.id !== meId
      }
      case 'starred': return conv.starred || state.messages.some((m) => m.conversationId === conv.id && starredMsgs.has(m.id))
      case 'pinned': return pinnedConvs.has(conv.id)
      default: return !conv.archived
    }
  })
  const archivedCount = conversations.filter((c) => c.archived).length

  const threadMessages = useMemo(() => {
    if (!selected) return []
    const storeMsgs = state.messages.filter((m) => m.conversationId === selected.id)
    const sims = simMessages.filter((m) => m.conversationId === selected.id)
    const all = [...storeMsgs, ...sims].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    const q = msgSearch.trim().toLowerCase()
    return q ? all.filter((m) => m.text.toLowerCase().includes(q)) : all
  }, [selected, state.messages, simMessages, msgSearch])

  // Draft preservation: per-conversation draft in localStorage (text only, non-sensitive).
  useEffect(() => {
    if (!selectedId) return
    markConversationRead(selectedId)
    const drafts = loadJson<Record<string, string>>('musk-drafts', {})
    setComposer(drafts[selectedId] ?? '')
    setReplyTo(null); setMsgSearch(''); setShowInfo(false); setPickerFor(null); setGifOpen(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [threadMessages, typing, selectedId])

  useEffect(() => () => {
    if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current)
    if (recTimerRef.current) window.clearInterval(recTimerRef.current)
    Object.values(schedTimersRef.current).forEach((t) => window.clearTimeout(t))
    mediaRef.current?.stream.getTracks().forEach((t) => t.stop())
  }, [])

  // Re-arm scheduled-message timers on load.
  useEffect(() => {
    scheduled.forEach((s) => {
      if (schedTimersRef.current[s.id]) return
      const delay = new Date(s.at).getTime() - Date.now()
      if (delay <= 0) {
        sendMessage(s.conversationId, s.text)
        setScheduled((prev) => { const next = prev.filter((x) => x.id !== s.id); saveJson('musk-scheduled-msgs', next); return next })
        return
      }
      schedTimersRef.current[s.id] = window.setTimeout(() => {
        sendMessage(s.conversationId, s.text)
        pushToast({ title: 'Scheduled message sent', body: s.text.slice(0, 60), kind: 'success' })
        setScheduled((prev) => { const next = prev.filter((x) => x.id !== s.id); saveJson('musk-scheduled-msgs', next); return next })
      }, delay)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const persistStarred = (next: Set<string>) => { setStarredMsgs(next); saveJson('musk-starred-msgs', [...next]) }
  const persistPinned = (next: Set<string>) => { setPinnedConvs(next); saveJson('musk-pinned-convs', [...next]) }
  const toggleStarMsg = (id: string) => {
    const next = new Set(starredMsgs)
    if (next.has(id)) next.delete(id); else next.add(id)
    persistStarred(next)
  }
  const togglePinConv = (id: string) => {
    const next = new Set(pinnedConvs)
    if (next.has(id)) next.delete(id); else next.add(id)
    persistPinned(next)
    pushToast({ title: next.has(id) ? 'Conversation pinned' : 'Conversation unpinned', kind: 'info' })
  }

  const scheduleSimReply = (conv: Conversation) => {
    if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current)
    setTyping(true)
    const peerId = conv.memberIds.find((id) => id !== meId)
    if (!peerId) { setTyping(false); return }
    const text = CANNED[Math.floor(Math.random() * CANNED.length)]
    replyTimerRef.current = window.setTimeout(() => {
      setTyping(false)
      setSimMessages((prev) => [...prev, {
        id: uid(), conversationId: conv.id, senderId: peerId, text, kind: 'text',
        reactions: [], edited: false, deleted: false, readBy: [meId], createdAt: new Date().toISOString(),
      }])
    }, 1500)
  }

  const doSend = (text: string, opts?: Partial<Pick<Message, 'kind' | 'attachmentUrl' | 'attachmentName' | 'voiceDurationSec' | 'replyToId'>>) => {
    if (!selected) return
    if (!text.trim() && !opts?.attachmentUrl) return
    sendMessage(selected.id, text.trim() || (opts?.kind === 'image' ? 'Photo' : opts?.kind === 'voice' ? 'Voice note' : 'File'), opts)
    setComposer('')
    const drafts = loadJson<Record<string, string>>('musk-drafts', {})
    delete drafts[selected.id]
    saveJson('musk-drafts', drafts)
    setReplyTo(null)
    scheduleSimReply(selected)
  }

  const onComposerChange = (v: string) => {
    setComposer(v)
    if (!selectedId) return
    const drafts = loadJson<Record<string, string>>('musk-drafts', {})
    if (v.trim()) drafts[selectedId] = v; else delete drafts[selectedId]
    saveJson('musk-drafts', drafts)
  }

  const handleFile = async (file: File) => {
    if (!selected) return
    try {
      const url = await fileToDataUrl(file)
      const isImage = file.type.startsWith('image/')
      doSend('', { kind: isImage ? 'image' : 'file', attachmentUrl: url, attachmentName: file.name })
    } catch {
      pushToast({ title: 'Could not attach that file', body: 'Please try a different file.', kind: 'error' })
    }
  }

  const toggleRecording = async () => {
    if (recording) { mediaRef.current?.stop(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream)
      chunksRef.current = []
      rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data) }
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        setRecording(false)
        if (recTimerRef.current) window.clearInterval(recTimerRef.current)
        const secs = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000))
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' })
        if (blob.size > 0 && selected) doSend('', { kind: 'voice', attachmentUrl: URL.createObjectURL(blob), voiceDurationSec: secs })
        setRecSeconds(0)
      }
      mediaRef.current = rec
      rec.start()
      recStartRef.current = Date.now()
      setRecording(true)
      recTimerRef.current = window.setInterval(() => setRecSeconds(Math.round((Date.now() - recStartRef.current) / 1000)), 1000)
    } catch {
      pushToast({ title: 'Microphone unavailable', body: 'Allow microphone access to record a voice note.', kind: 'error' })
    }
  }

  const startCall = (kind: 'audio' | 'video') => {
    if (!selected) return
    const pid = selected.memberIds.find((id) => id !== meId)
    if (pid) navigate('/calls', { state: { peerId: pid, kind, groupIds: selected.type === 'group' ? selected.memberIds.filter((id) => id !== meId) : undefined } })
  }

  const openDm = (userId: string) => {
    const id = createDm(userId)
    setNewChatOpen(false)
    setSelectedId(id)
  }

  const createGroupSubmit = () => {
    if (!groupName.trim()) { pushToast({ title: 'Give your group a name', kind: 'error' }); return }
    if (groupMembers.length === 0) { pushToast({ title: 'Add at least one member', kind: 'error' }); return }
    const id = createGroup(groupName.trim(), groupMembers)
    setNewGroupOpen(false); setGroupName(''); setGroupMembers([])
    setSelectedId(id)
  }

  const generateInvite = () => {
    if (!selected) return
    const code = uid().slice(0, 8)
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()
    const invite: StoredInvite = { link: `${window.location.origin}/join/${selected.id}/${code}`, expiresAt, approval: invites[selected.id]?.approval ?? false }
    const next = { ...invites, [selected.id]: invite }
    setInvites(next); saveJson('musk-invites', next)
    pushToast({ title: 'Invite link created', body: 'Valid for 7 days. Share it to add members.', kind: 'success' })
  }
  const revokeInvite = () => {
    if (!selected) return
    const next = { ...invites }
    delete next[selected.id]
    setInvites(next); saveJson('musk-invites', next)
    pushToast({ title: 'Invite link revoked', kind: 'info' })
  }
  const copyInvite = async () => {
    const inv = selected && invites[selected.id]
    if (!inv) return
    try { await navigator.clipboard.writeText(inv.link); pushToast({ title: 'Invite link copied', kind: 'success' }) }
    catch { pushToast({ title: 'Copy failed', body: inv.link, kind: 'error' }) }
  }
  const toggleJoinApproval = () => {
    if (!selected) return
    const cur = invites[selected.id]
    const next = { ...invites, [selected.id]: { link: cur?.link ?? '', expiresAt: cur?.expiresAt ?? '', approval: !(cur?.approval ?? false) } }
    setInvites(next); saveJson('musk-invites', next)
  }

  const submitPoll = () => {
    if (!selected) return
    const opts = pollOptions.map((o) => o.trim()).filter(Boolean)
    if (!pollQuestion.trim()) { pushToast({ title: 'Add a poll question', kind: 'error' }); return }
    if (opts.length < 2) { pushToast({ title: 'Add at least two options', kind: 'error' }); return }
    const msg = sendMessage(selected.id, `📊 Poll: ${pollQuestion.trim()}`)
    const poll: StoredPoll = { question: pollQuestion.trim(), options: opts.map((label) => ({ id: uid(), label, votes: [] })) }
    const next = { ...polls, [msg.id]: poll }
    setPolls(next); saveJson('musk-polls', next)
    setPollOpen(false); setPollQuestion(''); setPollOptions(['', ''])
    pushToast({ title: 'Poll posted', kind: 'success' })
  }
  const votePoll = (msgId: string, optionId: string) => {
    if (!meId) return
    const poll = polls[msgId]
    if (!poll) return
    const next = { ...polls, [msgId]: { ...poll, options: poll.options.map((o) => ({ ...o, votes: o.id === optionId ? [...new Set([...o.votes, meId])] : o.votes.filter((v) => v !== meId) })) } }
    setPolls(next); saveJson('musk-polls', next)
  }

  const submitSchedule = () => {
    if (!selected) return
    if (!scheduleText.trim()) { pushToast({ title: 'Write the message first', kind: 'error' }); return }
    if (!scheduleAt) { pushToast({ title: 'Pick a date and time', kind: 'error' }); return }
    const at = new Date(scheduleAt)
    if (at.getTime() <= Date.now()) { pushToast({ title: 'Pick a future time', kind: 'error' }); return }
    const item: ScheduledMsg = { id: uid(), conversationId: selected.id, text: scheduleText.trim(), at: at.toISOString() }
    const next = [...scheduled, item]
    setScheduled(next); saveJson('musk-scheduled-msgs', next)
    schedTimersRef.current[item.id] = window.setTimeout(() => {
      sendMessage(item.conversationId, item.text)
      pushToast({ title: 'Scheduled message sent', body: item.text.slice(0, 60), kind: 'success' })
      setScheduled((prev) => { const n = prev.filter((x) => x.id !== item.id); saveJson('musk-scheduled-msgs', n); return n })
    }, at.getTime() - Date.now())
    setScheduleOpen(false); setScheduleText(''); setScheduleAt('')
    pushToast({ title: 'Message scheduled', body: `Will send ${timeAgo(at.toISOString())}.`, kind: 'success' })
  }

  const shareLocation = () => {
    if (!selected || !locationConsent) { pushToast({ title: 'Consent required', body: 'Tick the consent box to share your location.', kind: 'error' }); return }
    const place = PLACES.find((p) => p.name === locationPlace) ?? PLACES[0]
    doSend(`📍 Shared location: ${place.name} — ${place.lat.toFixed(4)}° N, ${place.lng.toFixed(4)}° E (shared with your consent)`)
    setLocationOpen(false); setLocationConsent(false)
    pushToast({ title: 'Location shared', body: place.name, kind: 'success' })
  }

  const exportConversation = () => {
    if (!selected) return
    const msgs = state.messages.filter((m) => m.conversationId === selected.id)
    const data = { conversation: { id: selected.id, type: selected.type, name: convName(selected, users, meId), members: selected.memberIds, exportedAt: new Date().toISOString() }, messages: msgs }
    downloadText(`musk-chat-${selected.id}.json`, JSON.stringify(data, null, 2))
    pushToast({ title: 'Conversation exported', body: `${msgs.length} messages saved as JSON.`, kind: 'success' })
  }

  const submitReport = () => {
    if (!peer || !reportReason.trim()) { pushToast({ title: 'Add a reason for the report', kind: 'error' }); return }
    adminAction('report_user', `${peer.displayName} (@${peer.username}) — ${reportReason.trim()}`)
    setReportOpen(false); setReportReason('')
    pushToast({ title: 'Report submitted', body: 'Our moderation team will review it.', kind: 'success' })
  }

  const lastMessagePreview = (conv: Conversation) => {
    const msgs = state.messages.filter((m) => m.conversationId === conv.id)
    const last = msgs[msgs.length - 1]
    if (!last) return 'Say hello'
    if (last.deleted) return 'Message deleted'
    if (last.kind === 'image') return 'Photo'
    if (last.kind === 'voice') return 'Voice note'
    if (last.kind === 'file') return last.attachmentName || 'File'
    if (last.text.startsWith('GIF:')) return 'GIF'
    if (last.text.startsWith('📍 Shared location:')) return 'Shared location'
    if (last.text.startsWith('📊 Poll:')) return 'Poll'
    return last.text
  }

  const attachments = selected ? state.messages.filter((m) => m.conversationId === selected.id && (m.kind === 'image' || m.kind === 'file') && !m.deleted) : []
  const invite = selected ? invites[selected.id] : undefined
  const myScheduled = scheduled.filter((s) => s.conversationId === selectedId)
  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' }, { key: 'unread', label: 'Unread' }, { key: 'groups', label: 'Groups' },
    { key: 'archived', label: 'Archived' }, { key: 'requests', label: 'Requests' }, { key: 'starred', label: 'Starred' }, { key: 'pinned', label: 'Pinned' },
  ]

  const listPanel = (
    <div className="flex h-full flex-col">
      <div className="p-4 pb-3">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="text-xl font-bold tracking-tight">Messages</h1>
          <div className="flex gap-1.5">
            <Btn variant="ghost" className="!px-2.5 !py-2" aria-label="New chat" onClick={() => setNewChatOpen(true)}><PhoneCall size={17} /></Btn>
            <Btn variant="ghost" className="!px-2.5 !py-2" aria-label="New group" onClick={() => setNewGroupOpen(true)}><Users size={17} /></Btn>
          </div>
        </div>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chats" aria-label="Search chats" className="!pl-9" />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter conversations">
          {FILTERS.map((f) => (
            <button key={f.key} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key} className={cx('rounded-full px-3 py-1.5 text-xs font-semibold transition-colors', filter === f.key ? 'bg-navy-900 text-white dark:bg-royal' : 'bg-white text-textgrey border border-border dark:bg-navy-800 dark:border-navy-700 dark:text-slate-300')}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <Btn variant="secondary" className="!py-2 text-xs" onClick={() => setNewChatOpen(true)}>New chat</Btn>
          <Btn variant="outline" className="!py-2 text-xs" onClick={() => setNewGroupOpen(true)}>New group</Btn>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {filtered.length === 0 && (
          <EmptyState icon={<PhoneCall size={24} />} title={search ? 'No chats match your search' : filter === 'archived' ? 'No archived chats' : filter === 'requests' ? 'No message requests' : filter === 'starred' ? 'Nothing starred yet' : filter === 'pinned' ? 'Nothing pinned yet' : 'No conversations yet'} body={search ? 'Try a different name or username.' : 'Start a new chat or create a group to get talking.'} action={<Btn onClick={() => setNewChatOpen(true)}>New chat</Btn>} />
        )}
        {filtered.map(({ conv, last }) => {
          const p = convPeer(conv, users, meId)
          const unread = unreadOf(conv)
          const active = conv.id === selectedId
          return (
            <button key={conv.id} onClick={() => setSelectedId(conv.id)} className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors', active ? 'bg-lightblue dark:bg-navy-800' : 'hover:bg-mist dark:hover:bg-navy-800')}>
              {conv.type === 'group' ? (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white"><Users size={20} /></span>
              ) : (
                <Avatar user={p} size={44} showOnline={p?.privacy.showOnline ?? true} />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold">{convName(conv, users, meId)}</span>
                  {p?.verified && <span className="text-royal">✓</span>}
                  {pinnedConvs.has(conv.id) && <Pin size={12} className="shrink-0 text-royal" aria-label="Pinned" />}
                  {conv.starred && <Star size={12} className="shrink-0 text-amber-500" aria-label="Starred" />}
                  {conv.muted && <VolumeX size={13} className="shrink-0 text-slate-400" aria-label="Muted" />}
                </span>
                <span className={cx('block truncate text-xs', unread ? 'font-semibold text-slate-800 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400')}>{lastMessagePreview(conv)}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-[11px] text-slate-400">{last ? timeAgo(last.createdAt) : ''}</span>
                {unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-royal px-1.5 text-[11px] font-bold text-white">{unread}</span>}
              </span>
            </button>
          )
        })}
        {archivedCount > 0 && filter !== 'archived' && (
          <button onClick={() => setFilter('archived')} className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-mist dark:text-slate-400 dark:hover:bg-navy-800">
            <Archive size={16} /> Archived ({archivedCount})
          </button>
        )}
      </div>
    </div>
  )

  const renderMessageBody = (m: Message) => {
    if (m.deleted) return <span className="italic opacity-70">Message deleted</span>
    if (m.text.startsWith('GIF:')) {
      const rest = m.text.slice(4).trim()
      return (
        <span className="block">
          <span className="flex items-center gap-2 rounded-xl bg-white/20 px-3 py-2 dark:bg-navy-700">
            <span className="text-2xl" aria-hidden="true">{rest.split(' ').pop()}</span>
            <span className="text-sm font-semibold">{rest}</span>
            <span className="ml-auto rounded bg-navy-900 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">GIF</span>
          </span>
          <span className="mt-1 block text-[10px] opacity-70">Built-in GIF set — no external service</span>
        </span>
      )
    }
    if (m.text.startsWith('📍 Shared location:')) {
      return (
        <span className="block">
          <span className="flex items-start gap-2 rounded-xl bg-white/20 px-3 py-2 dark:bg-navy-700">
            <MapPin size={18} className="mt-0.5 shrink-0" />
            <span><span className="block text-sm font-semibold">Shared location</span><span className="block text-xs opacity-80">{m.text.replace('📍 Shared location: ', '')}</span></span>
          </span>
        </span>
      )
    }
    const poll = polls[m.id]
    if (poll) {
      const total = poll.options.reduce((n, o) => n + o.votes.length, 0)
      return (
        <span className="block">
          <span className="block text-sm font-semibold">📊 {poll.question}</span>
          <span className="mt-2 block space-y-1.5">
            {poll.options.map((o) => (
              <button key={o.id} onClick={() => votePoll(m.id, o.id)} className="block w-full rounded-lg bg-white/20 px-2.5 py-1.5 text-left text-xs dark:bg-navy-700" aria-pressed={o.votes.includes(meId)}>
                <span className="flex justify-between font-semibold"><span>{o.label}</span><span>{o.votes.length} vote{o.votes.length === 1 ? '' : 's'}{total > 0 ? ` · ${Math.round((o.votes.length / total) * 100)}%` : ''}</span></span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/30"><span className="block h-full rounded-full bg-white" style={{ width: `${total > 0 ? (o.votes.length / total) * 100 : 0}%` }} /></span>
              </button>
            ))}
          </span>
          <span className="mt-1 block text-[10px] opacity-70">{total} vote{total === 1 ? '' : 's'} · tap an option to vote</span>
        </span>
      )
    }
    return (
      <>
        {m.kind === 'image' && m.attachmentUrl && <img src={m.attachmentUrl} alt={m.attachmentName || 'Shared photo'} className="mb-1.5 max-h-64 rounded-xl object-cover" />}
        {m.kind === 'file' && (
          <a href={m.attachmentUrl} download={m.attachmentName} className="mb-1.5 flex items-center gap-2 rounded-xl bg-white/20 px-2.5 py-2 text-xs font-semibold dark:bg-navy-700">
            <FileText size={16} className="shrink-0" /><span className="truncate">{m.attachmentName || 'File'}</span><Download size={14} className="shrink-0" />
          </a>
        )}
        {m.kind === 'voice' && m.attachmentUrl && (
          <span className="mb-1 flex items-center gap-2">
            <Mic size={15} />
            <audio controls src={m.attachmentUrl} className="h-8 w-44" aria-label="Voice note" />
            {m.voiceDurationSec != null && <span className="text-xs opacity-80">{m.voiceDurationSec}s</span>}
          </span>
        )}
        <span className="whitespace-pre-wrap break-words">{highlight(m.text, msgSearch)}</span>
        {m.edited && <span className="ml-1 text-[10px] opacity-60">(edited)</span>}
      </>
    )
  }

  const threadPanel = selected ? (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-3 py-3 dark:border-navy-700 sm:px-4">
        <button className="rounded-full p-2 hover:bg-mist dark:hover:bg-navy-800 md:hidden" aria-label="Back to chats" onClick={() => setSelectedId(null)}><ArrowLeft size={18} /></button>
        {selected.type === 'group' ? (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-900 text-white"><Users size={18} /></span>
        ) : (
          <Avatar user={peer} size={40} showOnline={peer?.privacy.showOnline ?? true} />
        )}
        <button className="min-w-0 flex-1 text-left" onClick={() => setShowInfo((v) => !v)}>
          <span className="block truncate text-sm font-bold sm:text-base">{convName(selected, users, meId)}</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">
            {selected.type === 'group' ? `${selected.memberIds.length} members` : peer?.privacy.showOnline ? (peer?.online ? 'Online now' : peer ? `Last seen ${timeAgo(peer.lastSeen)}` : '') : 'Online status hidden'}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button aria-label="Audio call" title="Audio call" onClick={() => startCall('audio')} className="rounded-full p-2.5 text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800"><Phone size={18} /></button>
          <button aria-label="Video call" title="Video call" onClick={() => startCall('video')} className="rounded-full p-2.5 text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800"><Video size={18} /></button>
          <button aria-label={selected.muted ? 'Unmute conversation' : 'Mute conversation'} title={selected.muted ? 'Unmute' : 'Mute'} onClick={() => toggleMute(selected.id)} className="rounded-full p-2.5 text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800">{selected.muted ? <VolumeX size={18} /> : <BellOff size={18} />}</button>
          <button aria-label="Archive conversation" title="Archive" onClick={() => { toggleArchive(selected.id); setSelectedId(null) }} className="hidden rounded-full p-2.5 text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800 sm:block"><Archive size={18} /></button>
          <button aria-label="Conversation info" title="Info" onClick={() => setShowInfo((v) => !v)} className="rounded-full p-2.5 text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800"><Info size={18} /></button>
        </div>
      </div>

      <div className="border-b border-border px-3 py-2 dark:border-navy-700">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={msgSearch} onChange={(e) => setMsgSearch(e.target.value)} placeholder="Search in this conversation" aria-label="Search messages" className="!py-2 !pl-9 text-xs" />
          {msgSearch && <button aria-label="Clear search" onClick={() => setMsgSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400"><X size={14} /></button>}
        </div>
      </div>

      {showInfo && (
        <div className="border-b border-border bg-mist px-4 py-3 dark:border-navy-700 dark:bg-navy-800/50">
          <div className="flex items-center gap-2">
            <button onClick={() => setInfoTab('members')} className={cx('rounded-full px-3 py-1.5 text-xs font-semibold', infoTab === 'members' ? 'bg-navy-900 text-white' : 'bg-white border border-border dark:bg-navy-800')}>Members</button>
            <button onClick={() => setInfoTab('media')} className={cx('rounded-full px-3 py-1.5 text-xs font-semibold', infoTab === 'media' ? 'bg-navy-900 text-white' : 'bg-white border border-border dark:bg-navy-800')}>Shared media ({attachments.length})</button>
            <span className="ml-auto flex gap-1.5">
              <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => togglePinConv(selected.id)}><Pin size={13} /> {pinnedConvs.has(selected.id) ? 'Unpin' : 'Pin'}</Btn>
              <Btn variant="outline" className="!py-1.5 text-xs" onClick={exportConversation}><Download size={13} /> Export</Btn>
            </span>
          </div>
          {infoTab === 'members' ? (
            <>
              <p className="mt-3 text-sm font-bold">{convName(selected, users, meId)}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{selected.type === 'group' ? `${selected.memberIds.length} members` : peer?.bio || `@${peer?.username ?? ''}`}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selected.memberIds.map((id) => {
                  const u = users.find((x) => x.id === id)
                  return u ? <Badge key={id} tone={id === meId ? 'royal' : 'slate'}>{u.displayName}{id === meId ? ' (you)' : ''}</Badge> : null
                })}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => toggleMute(selected.id)}>{selected.muted ? 'Unmute' : 'Mute'}</Btn>
                <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => toggleArchive(selected.id)}>{selected.archived ? 'Unarchive' : 'Archive'}</Btn>
                {selected.type === 'group' && <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => setAnnounceOpen(true)}>Post announcement</Btn>}
                {selected.type === 'group' && <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => setPollOpen(true)}>New poll</Btn>}
                {peer && (
                  <>
                    <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => setReportOpen(true)}><Flag size={13} /> Report</Btn>
                    <Btn variant="danger" className="!py-1.5 text-xs" onClick={() => { blockUser(peer.id); pushToast({ title: `Blocked ${peer.displayName}`, body: 'You will no longer receive messages from them.', kind: 'info' }) }}>Block</Btn>
                  </>
                )}
              </div>
              {me && (
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2.5 dark:bg-navy-900">
                  <span className="text-xs font-semibold">Show my online status <span className="block font-normal text-slate-500">People see when you are online and your last active time.</span></span>
                  <Toggle checked={me.privacy.showOnline} onChange={(v) => updateProfile({ privacy: { ...me.privacy, showOnline: v } })} label="Show online status" />
                </div>
              )}
              {selected.type === 'group' && (
                <div className="mt-3 rounded-xl bg-white p-3 dark:bg-navy-900">
                  <p className="flex items-center gap-1.5 text-xs font-bold"><Link2 size={13} /> Group invite link</p>
                  {invite ? (
                    <>
                      <p className="mt-1 break-all text-xs text-royal">{invite.link}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">Expires {new Date(invite.expiresAt).toLocaleDateString()} · {new Date(invite.expiresAt) < new Date() ? 'Expired' : 'Active'}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Btn variant="outline" className="!py-1.5 text-xs" onClick={copyInvite}>Copy link</Btn>
                        <Btn variant="outline" className="!py-1.5 text-xs" onClick={revokeInvite}>Revoke</Btn>
                        <label className="ml-auto flex items-center gap-2 text-xs font-semibold">Join approval <Toggle checked={invite.approval} onChange={toggleJoinApproval} label="Require join approval" /></label>
                      </div>
                    </>
                  ) : (
                    <Btn variant="outline" className="mt-2 !py-1.5 text-xs" onClick={generateInvite}>Generate invite link (7 days)</Btn>
                  )}
                  <p className="mt-2 text-[11px] text-slate-500">Invite links are stored on this device. There is no server-side invite store yet — see the coordinator note in the handover.</p>
                </div>
              )}
            </>
          ) : (
            <div className="mt-3">
              {attachments.length === 0 ? (
                <p className="text-xs text-slate-500">No photos or documents shared in this conversation yet.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {attachments.map((m) => (
                    <a key={m.id} href={m.attachmentUrl} download={m.attachmentName} className="block overflow-hidden rounded-xl border border-border bg-white dark:border-navy-700 dark:bg-navy-900">
                      {m.kind === 'image' && m.attachmentUrl ? <img src={m.attachmentUrl} alt={m.attachmentName || 'Shared photo'} className="h-24 w-full object-cover" /> : <span className="flex h-24 items-center justify-center gap-1.5 px-2 text-xs font-semibold"><FileText size={16} /> {m.attachmentName || 'File'}</span>}
                      <span className="block truncate px-2 py-1.5 text-[11px] text-slate-500">{m.attachmentName || 'Photo'} · {timeAgo(m.createdAt)}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {myScheduled.length > 0 && (
        <div className="border-b border-border bg-lightblue px-4 py-2 dark:border-navy-700 dark:bg-navy-800">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-navy-900 dark:text-slate-100"><CalendarClock size={13} /> Scheduled in this chat:</p>
          {myScheduled.map((s) => (
            <p key={s.id} className="mt-0.5 flex items-center justify-between gap-2 text-xs text-textgrey dark:text-slate-400">
              <span className="truncate">“{s.text}” · {new Date(s.at).toLocaleString()}</span>
              <button className="shrink-0 font-semibold text-rose-600" onClick={() => { if (schedTimersRef.current[s.id]) window.clearTimeout(schedTimersRef.current[s.id]); setScheduled((prev) => { const n = prev.filter((x) => x.id !== s.id); saveJson('musk-scheduled-msgs', n); return n }) }}>Cancel</button>
            </p>
          ))}
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5">
        {threadMessages.length === 0 && (
          <EmptyState icon={<Send size={22} />} title="No messages yet" body={msgSearch ? 'Nothing matches that search in this chat.' : 'Say hello to start the conversation.'} />
        )}
        {threadMessages.map((m) => {
          const mine = m.senderId === meId
          const sender = users.find((u) => u.id === m.senderId)
          const replyOrig = m.replyToId ? [...state.messages, ...simMessages].find((x) => x.id === m.replyToId) : undefined
          const isSim = simMessages.some((s) => s.id === m.id)
          const readers = m.readBy.filter((id) => id !== meId && id !== m.senderId).map((id) => users.find((u) => u.id === id)).filter(Boolean) as User[]
          return (
            <div key={m.id} className={cx('group mb-3 flex', mine ? 'justify-end' : 'justify-start')}>
              {!mine && <Avatar user={sender} size={32} className="mr-2 mt-1 hidden sm:inline-flex" />}
              <div className={cx('max-w-[80%] sm:max-w-[70%]', mine ? 'items-end' : 'items-start')}>
                {!mine && selected.type === 'group' && <p className="mb-0.5 ml-1 text-[11px] font-semibold text-royal">{sender?.displayName}</p>}
                <div className={cx('relative rounded-2xl px-3.5 py-2.5 text-sm shadow-soft', mine ? 'rounded-br-md bg-navy-900 text-white' : 'rounded-bl-md border border-border bg-white text-slate-900 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100')}>
                  {replyOrig && (
                    <div className={cx('mb-1.5 rounded-lg px-2 py-1 text-xs', mine ? 'bg-white/20' : 'bg-mist dark:bg-navy-700')}>
                      <span className="font-semibold">{replyOrig.senderId === meId ? 'You' : users.find((u) => u.id === replyOrig.senderId)?.displayName}</span>
                      <span className="block truncate opacity-80">{replyOrig.deleted ? 'Message deleted' : replyOrig.text}</span>
                    </div>
                  )}
                  {editingId === m.id ? (
                    <span className="block">
                      <input value={editText} onChange={(e) => setEditText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { editMessage(m.id, editText); setEditingId(null) } if (e.key === 'Escape') setEditingId(null) }} className="w-full rounded-lg border border-white/40 bg-white/20 px-2 py-1 text-sm text-white outline-none" autoFocus aria-label="Edit message" />
                      <span className="mt-1 flex gap-2 text-xs"><button onClick={() => { editMessage(m.id, editText); setEditingId(null) }}>Save</button><button onClick={() => setEditingId(null)}>Cancel</button></span>
                    </span>
                  ) : renderMessageBody(m)}
                  <span className={cx('mt-1 flex items-center justify-end gap-1 text-[10px]', mine ? 'text-white/70' : 'text-slate-400')}>
                    {formatClock(m.createdAt)}
                    {mine && (m.readBy.some((id) => id !== meId) ? <CheckCheck size={13} aria-label="Seen" /> : <Check size={13} aria-label="Sent" />)}
                  </span>
                  {m.reactions.length > 0 && !m.deleted && (
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {m.reactions.map((r) => (
                        <button key={r.emoji} onClick={() => { if (!isSim) reactMessage(m.id, r.emoji) }} className={cx('rounded-full px-2 py-0.5 text-xs', r.userIds.includes(meId) ? 'bg-royal text-white' : 'bg-mist text-slate-700 dark:bg-navy-700 dark:text-slate-200')} aria-label={`Reaction ${r.emoji}, ${r.userIds.length}`}>
                          {r.emoji} {r.userIds.length}
                        </button>
                      ))}
                    </span>
                  )}
                  {!m.deleted && (
                    <span className="absolute -top-3 right-2 flex gap-0.5 rounded-full border border-border bg-white p-0.5 opacity-0 shadow-soft transition-opacity group-hover:opacity-100 focus-within:opacity-100 dark:border-navy-600 dark:bg-navy-800">
                      <button aria-label="React" title="React" onClick={() => setPickerFor(pickerFor === m.id ? null : m.id)} className="rounded-full p-1 text-slate-500 hover:bg-mist dark:hover:bg-navy-700"><Smile size={14} /></button>
                      <button aria-label="Reply" title="Reply" onClick={() => setReplyTo(m)} className="rounded-full p-1 text-slate-500 hover:bg-mist dark:hover:bg-navy-700"><Reply size={14} /></button>
                      <button aria-label="Forward" title="Forward" onClick={() => setForwardFor(m)} className="rounded-full p-1 text-slate-500 hover:bg-mist dark:hover:bg-navy-700"><Forward size={14} /></button>
                      <button aria-label={starredMsgs.has(m.id) ? 'Unstar message' : 'Star message'} title="Star" onClick={() => toggleStarMsg(m.id)} className={cx('rounded-full p-1 hover:bg-mist dark:hover:bg-navy-700', starredMsgs.has(m.id) ? 'text-amber-500' : 'text-slate-500')}><Star size={14} fill={starredMsgs.has(m.id) ? 'currentColor' : 'none'} /></button>
                      {mine && (
                        <>
                          <button aria-label="Edit message" title="Edit" onClick={() => { setEditingId(m.id); setEditText(m.text) }} className="rounded-full p-1 text-slate-500 hover:bg-mist dark:hover:bg-navy-700"><Pencil size={14} /></button>
                          <button aria-label="Delete message" title="Delete" onClick={() => deleteMessage(m.id)} className="rounded-full p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950"><Trash2 size={14} /></button>
                        </>
                      )}
                    </span>
                  )}
                  {pickerFor === m.id && (
                    <span className="absolute -top-11 right-0 z-10 flex gap-1 rounded-full border border-border bg-white p-1.5 shadow-lift dark:border-navy-600 dark:bg-navy-800">
                      {EMOJIS.map((e) => (
                        <button key={e} aria-label={`React ${e}`} onClick={() => { if (!isSim) reactMessage(m.id, e); else setSimMessages((prev) => prev.map((s) => s.id === m.id ? { ...s, reactions: [{ emoji: e, userIds: [meId] }] } : s)); setPickerFor(null) }} className="rounded-full p-1 text-lg leading-none hover:bg-mist dark:hover:bg-navy-700">{e}</button>
                      ))}
                    </span>
                  )}
                </div>
                {mine && readers.length > 0 && (
                  <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-slate-400">
                    Seen by {readers.map((u) => <Avatar key={u.id} user={u} size={16} />)}
                  </p>
                )}
              </div>
            </div>
          )
        })}
        {typing && (
          <div className="mb-3 flex items-center gap-2">
            <Avatar user={peer} size={32} />
            <span className="rounded-2xl rounded-bl-md border border-border bg-white px-3.5 py-2.5 text-sm text-slate-500 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-300">
              {peer?.displayName ?? 'Someone'} is typing<span className="animate-pulse">…</span>
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-border px-3 py-3 dark:border-navy-700">
        {replyTo && (
          <div className="mb-2 flex items-center gap-2 rounded-xl bg-mist px-3 py-2 text-xs dark:bg-navy-800">
            <Reply size={14} className="text-royal" />
            <span className="min-w-0 flex-1 truncate"><b>{replyTo.senderId === meId ? 'You' : users.find((u) => u.id === replyTo.senderId)?.displayName}:</b> {replyTo.text}</span>
            <button aria-label="Cancel reply" onClick={() => setReplyTo(null)} className="rounded-full p-1 text-slate-400"><X size={14} /></button>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <input ref={imageRef} type="file" accept="image/*" className="hidden" aria-label="Attach image" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }} />
          <input ref={fileRef} type="file" className="hidden" aria-label="Attach file" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }} />
          <button aria-label="Attach image" title="Send a photo" onClick={() => imageRef.current?.click()} className="rounded-full p-2.5 text-slate-500 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800"><ImageIcon size={19} /></button>
          <button aria-label="Attach file" title="Attach a file" onClick={() => fileRef.current?.click()} className="rounded-full p-2.5 text-slate-500 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800"><Paperclip size={19} /></button>
          <button aria-label="Send a GIF or sticker" title="GIFs & stickers" onClick={() => setGifOpen((v) => !v)} className={cx('rounded-full p-2.5 hover:bg-mist dark:hover:bg-navy-800', gifOpen ? 'text-royal' : 'text-slate-500 dark:text-slate-300')}><Smile size={19} /></button>
          <button aria-label="Share location" title="Share location" onClick={() => setLocationOpen(true)} className="hidden rounded-full p-2.5 text-slate-500 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800 sm:block"><MapPin size={19} /></button>
          <button aria-label="Schedule message" title="Schedule message" onClick={() => { setScheduleText(composer); setScheduleOpen(true) }} className="hidden rounded-full p-2.5 text-slate-500 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800 sm:block"><CalendarClock size={19} /></button>
          <textarea
            value={composer}
            onChange={(e) => onComposerChange(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(composer, replyTo ? { replyToId: replyTo.id } : undefined) } }}
            placeholder={recording ? `Recording… ${recSeconds}s — tap mic to stop` : 'Type a message…'}
            aria-label="Type a message"
            rows={1}
            className="max-h-28 min-w-0 flex-1 resize-none rounded-2xl border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100"
          />
          <button aria-label={recording ? 'Stop recording voice note' : 'Record voice note'} title="Voice note" onClick={toggleRecording} className={cx('rounded-full p-2.5', recording ? 'animate-pulse bg-rose-600 text-white' : 'text-slate-500 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800')}>
            <Mic size={19} />
          </button>
          <Btn aria-label="Send message" onClick={() => doSend(composer, replyTo ? { replyToId: replyTo.id } : undefined)} disabled={!composer.trim()} className="!px-3.5 !py-2.5"><Send size={17} /></Btn>
        </div>
        {gifOpen && (
          <div className="mt-2 rounded-xl border border-border bg-white p-3 dark:border-navy-700 dark:bg-navy-900">
            <p className="mb-2 flex items-center gap-2 text-xs font-bold">GIFs <span className="rounded bg-navy-900 px-1.5 py-0.5 text-[10px] text-white">Built-in set</span><span className="font-normal text-slate-500">No external GIF service — these are built-in animated-style placeholders.</span></p>
            <div className="flex flex-wrap gap-2">
              {GIFS.map((g) => (
                <button key={g.label} onClick={() => { doSend(`GIF: ${g.label} ${g.art}`); setGifOpen(false) }} className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:bg-mist dark:border-navy-700 dark:hover:bg-navy-800" aria-label={`Send GIF ${g.label}`}>
                  <span className="text-xl">{g.art}</span><span className="font-semibold">{g.label}</span><span className="rounded bg-navy-900 px-1 py-0.5 text-[9px] font-bold text-white">GIF</span>
                </button>
              ))}
            </div>
            <p className="mb-2 mt-3 text-xs font-bold">Stickers</p>
            <div className="flex flex-wrap gap-1.5">
              {STICKERS.map((s) => (
                <button key={s} onClick={() => { doSend(s); setGifOpen(false) }} className="rounded-xl border border-border px-3 py-2 text-2xl hover:bg-mist dark:border-navy-700 dark:hover:bg-navy-800" aria-label={`Send sticker ${s}`}>{s}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  ) : (
    <div className="hidden h-full items-center justify-center md:flex">
      <EmptyState icon={<PhoneCall size={26} />} title="Pick a conversation" body="Choose a chat on the left to read and reply, or start a new one." action={<Btn onClick={() => setNewChatOpen(true)}>New chat</Btn>} />
    </div>
  )

  const dmCandidates = users.filter((u) => u.id !== meId && u.status === 'active' && !(me?.blocked.includes(u.id)))

  return (
    <div className="h-[calc(100vh-7rem)] md:h-[calc(100vh-6rem)]">
      <div className="grid h-full gap-4 md:grid-cols-[340px_1fr]">
        <Card className={cx('h-full overflow-hidden', selectedId ? 'hidden md:block' : 'block')}>
          {listPanel}
        </Card>
        <Card className={cx('h-full overflow-hidden', selectedId ? 'block' : 'hidden md:block')}>
          {selected ? threadPanel : (
            <div className="flex h-full items-center justify-center">
              <EmptyState icon={<PhoneCall size={26} />} title="Pick a conversation" body="Choose a chat on the left to read and reply, or start a new one." action={<Btn onClick={() => setNewChatOpen(true)}>New chat</Btn>} />
            </div>
          )}
        </Card>
      </div>

      <Modal open={newChatOpen} onClose={() => setNewChatOpen(false)} title="New chat">
        <div className="space-y-1">
          {dmCandidates.map((u) => (
            <button key={u.id} onClick={() => openDm(u.id)} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-mist dark:hover:bg-navy-800">
              <Avatar user={u} size={40} showOnline={u.privacy.showOnline} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{u.displayName}</span><span className="block text-xs text-slate-500">@{u.username}{u.online && u.privacy.showOnline ? ' · Online' : ''}</span></span>
              <PhoneCall size={16} className="text-slate-400" />
            </button>
          ))}
          {dmCandidates.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No one to chat with yet.</p>}
        </div>
      </Modal>

      <Modal open={newGroupOpen} onClose={() => setNewGroupOpen(false)} title="New group">
        <Label htmlFor="group-name">Group name</Label>
        <Input id="group-name" value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="e.g. Weekend crew" aria-label="Group name" />
        <p className="mb-1.5 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Add members</p>
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {dmCandidates.map((u) => {
            const checked = groupMembers.includes(u.id)
            return (
              <button key={u.id} onClick={() => setGroupMembers((prev) => checked ? prev.filter((id) => id !== u.id) : [...prev, u.id])} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-mist dark:hover:bg-navy-800" aria-pressed={checked}>
                <span className={cx('flex h-5 w-5 items-center justify-center rounded-md border', checked ? 'border-royal bg-royal text-white' : 'border-slate-300 dark:border-navy-700')}>{checked && <Check size={13} />}</span>
                <Avatar user={u} size={36} />
                <span className="text-sm font-semibold">{u.displayName}</span>
                <span className="text-xs text-slate-500">@{u.username}</span>
              </button>
            )
          })}
        </div>
        <Btn className="mt-4 w-full" onClick={createGroupSubmit} disabled={!groupName.trim() || groupMembers.length === 0}>
          Create group ({groupMembers.length} member{groupMembers.length === 1 ? '' : 's'})
        </Btn>
        <p className="mt-2 text-[11px] text-slate-500">You become the group admin. Invite links, join approval, announcements and polls are available from the group info panel after creation.</p>
      </Modal>

      <Modal open={!!forwardFor} onClose={() => setForwardFor(null)} title="Forward message">
        <p className="mb-3 truncate rounded-xl bg-mist px-3 py-2 text-sm dark:bg-navy-800">{forwardFor?.text || 'Attachment'}</p>
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {conversations.filter((c) => c.id !== selectedId).map((c) => (
            <button key={c.id} onClick={() => { if (forwardFor) { forwardMessage(forwardFor.id, c.id); pushToast({ title: 'Message forwarded', body: `Sent to ${convName(c, users, meId)}.`, kind: 'info' }); setForwardFor(null) } }} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-mist dark:hover:bg-navy-800">
              {c.type === 'group' ? <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-white"><Users size={16} /></span> : <Avatar user={convPeer(c, users, meId)} size={36} />}
              <span className="text-sm font-semibold">{convName(c, users, meId)}</span>
            </button>
          ))}
          {conversations.filter((c) => c.id !== selectedId).length === 0 && <p className="py-4 text-center text-sm text-slate-500">No other conversations to forward to.</p>}
        </div>
      </Modal>

      <Modal open={locationOpen} onClose={() => { setLocationOpen(false); setLocationConsent(false) }} title="Share your location">
        <p className="text-sm text-slate-500 dark:text-slate-400">Choose a place to share in this chat. Your exact live position is never sent — only the place you pick below.</p>
        <div className="mt-4">
          <Label htmlFor="location-place">Place</Label>
          <select id="location-place" value={locationPlace} onChange={(e) => setLocationPlace(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
            {PLACES.map((p) => <option key={p.name} value={p.name}>{p.name} — {p.lat.toFixed(4)}, {p.lng.toFixed(4)}</option>)}
          </select>
        </div>
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-mist p-3 text-sm dark:border-navy-700 dark:bg-navy-800">
          <input type="checkbox" checked={locationConsent} onChange={(e) => setLocationConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#2864DC]" />
          <span>I consent to sharing this location in this conversation. I understand everyone in the chat will see it.</span>
        </label>
        <Btn className="mt-4 w-full" onClick={shareLocation} disabled={!locationConsent}><MapPin size={16} /> Share location</Btn>
      </Modal>

      <Modal open={scheduleOpen} onClose={() => setScheduleOpen(false)} title="Schedule a message">
        <Label htmlFor="schedule-text">Message</Label>
        <Textarea id="schedule-text" value={scheduleText} onChange={(e) => setScheduleText(e.target.value)} rows={3} placeholder="What should be sent?" />
        <div className="mt-3">
          <Label htmlFor="schedule-at">Send at</Label>
          <Input id="schedule-at" type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
        </div>
        <Btn className="mt-4 w-full" onClick={submitSchedule} disabled={!scheduleText.trim() || !scheduleAt}><CalendarClock size={16} /> Schedule message</Btn>
        <p className="mt-2 text-[11px] text-slate-500">The message is sent from this device at the chosen time. Keep this tab open — scheduled sends are labelled as scheduled in the toast.</p>
      </Modal>

      <Modal open={pollOpen} onClose={() => setPollOpen(false)} title="New group poll">
        <Label htmlFor="poll-q">Question</Label>
        <Input id="poll-q" value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} placeholder="e.g. Where should we meet on Saturday?" />
        <p className="mb-1.5 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Options</p>
        <div className="space-y-2">
          {pollOptions.map((o, i) => (
            <div key={i} className="flex gap-2">
              <Input value={o} onChange={(e) => setPollOptions((prev) => prev.map((x, j) => j === i ? e.target.value : x))} placeholder={`Option ${i + 1}`} aria-label={`Poll option ${i + 1}`} />
              {pollOptions.length > 2 && <button aria-label="Remove option" onClick={() => setPollOptions((prev) => prev.filter((_, j) => j !== i))} className="rounded-xl px-2 text-rose-600 hover:bg-rose-50"><X size={16} /></button>}
            </div>
          ))}
        </div>
        <Btn variant="outline" className="mt-2" onClick={() => setPollOptions((prev) => [...prev, ''])}>Add option</Btn>
        <Btn className="mt-4 w-full" onClick={submitPoll}>Post poll</Btn>
      </Modal>

      <Modal open={announceOpen} onClose={() => setAnnounceOpen(false)} title="Post an announcement">
        <p className="text-sm text-slate-500 dark:text-slate-400">Announcements are pinned-style group messages, visible to every member.</p>
        <div className="mt-3">
          <Label htmlFor="announce-text">Announcement</Label>
          <Textarea id="announce-text" value={announceText} onChange={(e) => setAnnounceText(e.target.value)} rows={3} placeholder="e.g. Meeting moved to 6pm on Friday." />
        </div>
        <Btn className="mt-4 w-full" onClick={() => { if (!announceText.trim()) { pushToast({ title: 'Write the announcement first', kind: 'error' }); return } if (selected) doSend(`📢 Announcement: ${announceText.trim()}`); setAnnounceOpen(false); setAnnounceText('') }}>Post announcement</Btn>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title={`Report ${peer?.displayName ?? 'user'}`}>
        <p className="text-sm text-slate-500 dark:text-slate-400">Tell us what is wrong. Reports are reviewed by moderation; you can also block this person from the info panel.</p>
        <div className="mt-3">
          <Label htmlFor="report-reason">Reason</Label>
          <Textarea id="report-reason" value={reportReason} onChange={(e) => setReportReason(e.target.value)} rows={3} placeholder="e.g. Spam, harassment, impersonation…" />
        </div>
        <Btn className="mt-4 w-full" onClick={submitReport} disabled={!reportReason.trim()}><Flag size={16} /> Submit report</Btn>
      </Modal>
    </div>
  )
}
