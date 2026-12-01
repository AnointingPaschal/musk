import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Archive, ArrowLeft, BellOff, Check, CheckCheck, Download, FileText, Forward, Image as ImageIcon,
  Info, Mic, Paperclip, Pencil, Phone, PhoneCall, Reply, Search, Send, Smile,
  Trash2, Users, Video, VolumeX, X,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Modal } from '../components/ui'
import { cx, fileToDataUrl, formatClock, timeAgo, uid } from '../lib/utils'
import type { Conversation, Message, User } from '../lib/types'

const EMOJIS = ['❤️', '👍', '😂', '🔥', '🎉', '😮']
const CANNED: Record<string, string[]> = {
  default: [
    'That sounds great — tell me more.',
    'Haha, exactly! I was thinking the same thing.',
    'Let me check and get back to you on that.',
    'Perfect, let’s do it. What time works for you?',
    'Love that idea. Send me the details when you can.',
  ],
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
  const { state, me, sendMessage, editMessage, deleteMessage, reactMessage, forwardMessage, createGroup, createDm, toggleMute, toggleArchive, markConversationRead, pushToast } = useStore()
  const navigate = useNavigate()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [showArchived, setShowArchived] = useState(false)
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
  const [simMessages, setSimMessages] = useState<Message[]>([])
  const [typing, setTyping] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recSeconds, setRecSeconds] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)
  const imageRef = useRef<HTMLInputElement>(null)
  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const recStartRef = useRef(0)
  const recTimerRef = useRef<number | null>(null)
  const replyTimerRef = useRef<number | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  const meId = me?.id ?? ''
  const users = state.users
  const conversations = state.conversations

  const selected = conversations.find((c) => c.id === selectedId) ?? null
  const peer = selected ? convPeer(selected, users, meId) : undefined

  const sortedConvs = useMemo(() => {
    const withLast = conversations.map((c) => {
      const msgs = state.messages.filter((m) => m.conversationId === c.id)
      const last = msgs[msgs.length - 1]
      return { conv: c, last }
    })
    withLast.sort((a, b) => (b.last?.createdAt ?? b.conv.createdAt).localeCompare(a.last?.createdAt ?? a.conv.createdAt))
    return withLast
  }, [conversations, state.messages])

  const filtered = sortedConvs.filter(({ conv }) => {
    const name = convName(conv, users, meId).toLowerCase()
    const username = convPeer(conv, users, meId)?.username.toLowerCase() ?? ''
    const q = search.trim().toLowerCase()
    return (!q || name.includes(q) || username.includes(q)) && (showArchived ? conv.archived : !conv.archived)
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

  useEffect(() => {
    if (selectedId) markConversationRead(selectedId)
    setReplyTo(null); setMsgSearch(''); setShowInfo(false); setPickerFor(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [threadMessages, typing, selectedId])

  useEffect(() => () => {
    if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current)
    if (recTimerRef.current) window.clearInterval(recTimerRef.current)
    mediaRef.current?.stream.getTracks().forEach((t) => t.stop())
  }, [])

  const unreadOf = (conv: Conversation) =>
    state.messages.filter((m) => m.conversationId === conv.id && m.senderId !== meId && !m.readBy.includes(meId)).length

  const scheduleSimReply = (conv: Conversation) => {
    if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current)
    setTyping(true)
    const peerId = conv.type === 'dm'
      ? conv.memberIds.find((id) => id !== meId)
      : conv.memberIds.find((id) => id !== meId)
    if (!peerId) { setTyping(false); return }
    const pool = CANNED.default
    const text = pool[Math.floor(Math.random() * pool.length)]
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
    setComposer(''); setReplyTo(null)
    scheduleSimReply(selected)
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
    if (recording) {
      mediaRef.current?.stop()
      return
    }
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
        if (blob.size > 0 && selected) {
          doSend('', { kind: 'voice', attachmentUrl: URL.createObjectURL(blob), voiceDurationSec: secs })
        }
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
    if (selected.type === 'group') {
      pushToast({ title: 'Group calls coming soon', body: 'Start a call from a one-to-one chat for now.', kind: 'info' })
      return
    }
    const pid = selected.memberIds.find((id) => id !== meId)
    if (pid) navigate('/calls', { state: { peerId: pid, kind } })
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

  const lastMessagePreview = (conv: Conversation) => {
    const msgs = state.messages.filter((m) => m.conversationId === conv.id)
    const last = msgs[msgs.length - 1]
    if (!last) return 'Say hello 👋'
    if (last.deleted) return 'Message deleted'
    if (last.kind === 'image') return '📷 Photo'
    if (last.kind === 'voice') return '🎙️ Voice note'
    if (last.kind === 'file') return `📎 ${last.attachmentName || 'File'}`
    return last.text
  }

  const listPanel = (
    <div className="flex h-full flex-col">
      <div className="p-4 pb-3">
        <div className="mb-3 flex items-center justify-between">
          <h1 className="font-display text-xl font-extrabold">Messages</h1>
          <div className="flex gap-1.5">
            <Btn variant="ghost" className="!px-2.5 !py-2" aria-label="New chat" onClick={() => setNewChatOpen(true)}><PhoneCall size={17} /></Btn>
            <Btn variant="ghost" className="!px-2.5 !py-2" aria-label="New group" onClick={() => setNewGroupOpen(true)}><Users size={17} /></Btn>
          </div>
        </div>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chats" aria-label="Search chats" className="!pl-9" />
        </div>
        <div className="mt-3 flex gap-2">
          <Btn variant="secondary" className="!py-2 text-xs" onClick={() => setNewChatOpen(true)}>New chat</Btn>
          <Btn variant="outline" className="!py-2 text-xs" onClick={() => setNewGroupOpen(true)}>New group</Btn>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {filtered.length === 0 && (
          <EmptyState icon={<PhoneCall size={24} />} title={search ? 'No chats match your search' : 'No conversations yet'} body={search ? 'Try a different name or username.' : 'Start a new chat or create a group to get talking.'} action={<Btn onClick={() => setNewChatOpen(true)}>New chat</Btn>} />
        )}
        {filtered.map(({ conv, last }) => {
          const p = convPeer(conv, users, meId)
          const unread = unreadOf(conv)
          const active = conv.id === selectedId
          return (
            <button key={conv.id} onClick={() => setSelectedId(conv.id)} className={cx('flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors', active ? 'bg-violet/10 dark:bg-violet/20' : 'hover:bg-slate-100 dark:hover:bg-navy-800')}>
              {conv.type === 'group' ? (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white" style={{ background: conv.avatarColor || '#7857FF' }}><Users size={20} /></span>
              ) : (
                <Avatar user={p} size={44} showOnline />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold">{convName(conv, users, meId)}</span>
                  {p?.verified && <span className="text-violet">✓</span>}
                  {conv.muted && <VolumeX size={13} className="shrink-0 text-slate-400" aria-label="Muted" />}
                </span>
                <span className={cx('block truncate text-xs', unread ? 'font-semibold text-slate-800 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400')}>{lastMessagePreview(conv)}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-[11px] text-slate-400">{last ? timeAgo(last.createdAt) : ''}</span>
                {unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-violet px-1.5 text-[11px] font-bold text-white">{unread}</span>}
              </span>
            </button>
          )
        })}
        {archivedCount > 0 && (
          <button onClick={() => setShowArchived((v) => !v)} className="mt-2 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-navy-800">
            <Archive size={16} /> Archived ({archivedCount}) <span className="ml-auto">{showArchived ? 'Hide' : 'Show'}</span>
          </button>
        )}
      </div>
    </div>
  )

  const threadPanel = selected ? (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-slate-200/80 px-3 py-3 dark:border-navy-700/60 sm:px-4">
        <button className="rounded-full p-2 hover:bg-slate-100 dark:hover:bg-navy-800 md:hidden" aria-label="Back to chats" onClick={() => setSelectedId(null)}><ArrowLeft size={18} /></button>
        {selected.type === 'group' ? (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white" style={{ background: selected.avatarColor || '#7857FF' }}><Users size={18} /></span>
        ) : (
          <Avatar user={peer} size={40} showOnline />
        )}
        <button className="min-w-0 flex-1 text-left" onClick={() => setShowInfo((v) => !v)}>
          <span className="block truncate text-sm font-bold sm:text-base">{convName(selected, users, meId)}</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">
            {selected.type === 'group' ? `${selected.memberIds.length} members` : peer?.online ? 'Online now' : peer ? `Last seen ${timeAgo(peer.lastSeen)}` : ''}
          </span>
        </button>
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button aria-label="Audio call" title="Audio call" onClick={() => startCall('audio')} className="rounded-full p-2.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"><Phone size={18} /></button>
          <button aria-label="Video call" title="Video call" onClick={() => startCall('video')} className="rounded-full p-2.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"><Video size={18} /></button>
          <button aria-label={selected.muted ? 'Unmute conversation' : 'Mute conversation'} title={selected.muted ? 'Unmute' : 'Mute'} onClick={() => toggleMute(selected.id)} className="rounded-full p-2.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800">{selected.muted ? <VolumeX size={18} /> : <BellOff size={18} />}</button>
          <button aria-label="Archive conversation" title="Archive" onClick={() => { toggleArchive(selected.id); setSelectedId(null) }} className="hidden rounded-full p-2.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800 sm:block"><Archive size={18} /></button>
          <button aria-label="Conversation info" title="Info" onClick={() => setShowInfo((v) => !v)} className="rounded-full p-2.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"><Info size={18} /></button>
        </div>
      </div>

      {/* Message search */}
      <div className="border-b border-slate-200/60 px-3 py-2 dark:border-navy-700/50">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={msgSearch} onChange={(e) => setMsgSearch(e.target.value)} placeholder="Search in this conversation" aria-label="Search messages" className="!py-2 !pl-9 text-xs" />
          {msgSearch && <button aria-label="Clear search" onClick={() => setMsgSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400"><X size={14} /></button>}
        </div>
      </div>

      {/* Info panel */}
      {showInfo && (
        <div className="border-b border-slate-200/80 bg-slate-50 px-4 py-3 dark:border-navy-700/60 dark:bg-navy-800/50">
          <p className="text-sm font-bold">{convName(selected, users, meId)}</p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{selected.type === 'group' ? `${selected.memberIds.length} members` : peer?.bio || `@${peer?.username ?? ''}`}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {selected.memberIds.map((id) => {
              const u = users.find((x) => x.id === id)
              return u ? <Badge key={id} tone={id === meId ? 'violet' : 'slate'}>{u.displayName}{id === meId ? ' (you)' : ''}</Badge> : null
            })}
          </div>
          <div className="mt-3 flex gap-2">
            <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => toggleMute(selected.id)}>{selected.muted ? 'Unmute' : 'Mute'}</Btn>
            <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => toggleArchive(selected.id)}>{selected.archived ? 'Unarchive' : 'Archive'}</Btn>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-5">
        {threadMessages.length === 0 && (
          <EmptyState icon={<Send size={22} />} title="No messages yet" body={msgSearch ? 'Nothing matches that search in this chat.' : 'Say hello to start the conversation.'} />
        )}
        {threadMessages.map((m) => {
          const mine = m.senderId === meId
          const sender = users.find((u) => u.id === m.senderId)
          const replyOrig = m.replyToId ? [...state.messages, ...simMessages].find((x) => x.id === m.replyToId) : undefined
          const isSim = simMessages.some((s) => s.id === m.id)
          return (
            <div key={m.id} className={cx('group mb-3 flex', mine ? 'justify-end' : 'justify-start')}>
              {!mine && <Avatar user={sender} size={32} className="mr-2 mt-1 hidden sm:inline-flex" />}
              <div className={cx('max-w-[80%] sm:max-w-[70%]', mine ? 'items-end' : 'items-start')}>
                {!mine && selected.type === 'group' && <p className="mb-0.5 ml-1 text-[11px] font-semibold text-violet dark:text-cyanx">{sender?.displayName}</p>}
                <div className={cx('relative rounded-2xl px-3.5 py-2.5 text-sm shadow-soft', mine ? 'gradient-bg rounded-br-md text-white' : 'rounded-bl-md bg-white text-slate-900 dark:bg-navy-800 dark:text-slate-100 border border-slate-200/70 dark:border-navy-700/60')}>
                  {replyOrig && (
                    <div className={cx('mb-1.5 rounded-lg px-2 py-1 text-xs', mine ? 'bg-white/20' : 'bg-slate-100 dark:bg-navy-700')}>
                      <span className="font-semibold">{replyOrig.senderId === meId ? 'You' : users.find((u) => u.id === replyOrig.senderId)?.displayName}</span>
                      <span className="block truncate opacity-80">{replyOrig.deleted ? 'Message deleted' : replyOrig.text}</span>
                    </div>
                  )}
                  {m.deleted ? (
                    <span className="italic opacity-70">Message deleted</span>
                  ) : editingId === m.id ? (
                    <span className="block">
                      <input value={editText} onChange={(e) => setEditText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { editMessage(m.id, editText); setEditingId(null) } if (e.key === 'Escape') setEditingId(null) }} className="w-full rounded-lg border border-white/40 bg-white/20 px-2 py-1 text-sm text-white outline-none" autoFocus aria-label="Edit message" />
                      <span className="mt-1 flex gap-2 text-xs"><button onClick={() => { editMessage(m.id, editText); setEditingId(null) }}>Save</button><button onClick={() => setEditingId(null)}>Cancel</button></span>
                    </span>
                  ) : (
                    <>
                      {m.kind === 'image' && m.attachmentUrl && <img src={m.attachmentUrl} alt={m.attachmentName || 'Shared photo'} className="mb-1.5 max-h-64 rounded-xl object-cover" />}
                      {m.kind === 'file' && (
                        <a href={m.attachmentUrl} download={m.attachmentName} className={cx('mb-1.5 flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-semibold', mine ? 'bg-white/20' : 'bg-slate-100 dark:bg-navy-700')}>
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
                  )}
                  <span className={cx('mt-1 flex items-center justify-end gap-1 text-[10px]', mine ? 'text-white/70' : 'text-slate-400')}>
                    {formatClock(m.createdAt)}
                    {mine && (m.readBy.some((id) => id !== meId) ? <CheckCheck size={13} aria-label="Seen" /> : <Check size={13} aria-label="Sent" />)}
                  </span>
                  {/* reactions */}
                  {m.reactions.length > 0 && !m.deleted && (
                    <span className="mt-1.5 flex flex-wrap gap-1">
                      {m.reactions.map((r) => (
                        <button key={r.emoji} onClick={() => { if (!isSim) reactMessage(m.id, r.emoji) }} className={cx('rounded-full px-2 py-0.5 text-xs', r.userIds.includes(meId) ? 'bg-violet text-white' : 'bg-slate-100 text-slate-700 dark:bg-navy-700 dark:text-slate-200')} aria-label={`Reaction ${r.emoji}, ${r.userIds.length}`}>
                          {r.emoji} {r.userIds.length}
                        </button>
                      ))}
                    </span>
                  )}
                  {/* hover actions */}
                  {!m.deleted && (
                    <span className="absolute -top-3 right-2 flex gap-0.5 rounded-full border border-slate-200 bg-white p-0.5 opacity-0 shadow-soft transition-opacity group-hover:opacity-100 focus-within:opacity-100 dark:border-navy-600 dark:bg-navy-800">
                      <button aria-label="React" title="React" onClick={() => setPickerFor(pickerFor === m.id ? null : m.id)} className="rounded-full p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700"><Smile size={14} /></button>
                      <button aria-label="Reply" title="Reply" onClick={() => setReplyTo(m)} className="rounded-full p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700"><Reply size={14} /></button>
                      <button aria-label="Forward" title="Forward" onClick={() => setForwardFor(m)} className="rounded-full p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700"><Forward size={14} /></button>
                      {mine && (
                        <>
                          <button aria-label="Edit message" title="Edit" onClick={() => { setEditingId(m.id); setEditText(m.text) }} className="rounded-full p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-navy-700"><Pencil size={14} /></button>
                          <button aria-label="Delete message" title="Delete" onClick={() => deleteMessage(m.id)} className="rounded-full p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950"><Trash2 size={14} /></button>
                        </>
                      )}
                    </span>
                  )}
                  {pickerFor === m.id && (
                    <span className="absolute -top-11 right-0 z-10 flex gap-1 rounded-full border border-slate-200 bg-white p-1.5 shadow-lift dark:border-navy-600 dark:bg-navy-800">
                      {EMOJIS.map((e) => (
                        <button key={e} aria-label={`React ${e}`} onClick={() => { if (!isSim) reactMessage(m.id, e); else setSimMessages((prev) => prev.map((s) => s.id === m.id ? { ...s, reactions: [{ emoji: e, userIds: [meId] }] } : s)); setPickerFor(null) }} className="rounded-full p-1 text-lg leading-none hover:bg-slate-100 dark:hover:bg-navy-700">{e}</button>
                      ))}
                    </span>
                  )}
                </div>
                {mine && m.id === threadMessages.filter((x) => x.senderId === meId).slice(-1)[0]?.id && m.readBy.some((id) => id !== meId) && (
                  <p className="mt-0.5 text-right text-[11px] text-slate-400">Seen</p>
                )}
              </div>
            </div>
          )
        })}
        {typing && (
          <div className="mb-3 flex items-center gap-2">
            <Avatar user={peer} size={32} />
            <span className="rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-sm text-slate-500 dark:bg-navy-800 dark:text-slate-300 border border-slate-200/70 dark:border-navy-700/60">
              {peer?.displayName ?? 'Someone'} is typing<span className="animate-pulse">…</span>
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="border-t border-slate-200/80 px-3 py-3 dark:border-navy-700/60">
        {replyTo && (
          <div className="mb-2 flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs dark:bg-navy-800">
            <Reply size={14} className="text-violet" />
            <span className="min-w-0 flex-1 truncate"><b>{replyTo.senderId === meId ? 'You' : users.find((u) => u.id === replyTo.senderId)?.displayName}:</b> {replyTo.text}</span>
            <button aria-label="Cancel reply" onClick={() => setReplyTo(null)} className="rounded-full p-1 text-slate-400"><X size={14} /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input ref={imageRef} type="file" accept="image/*" className="hidden" aria-label="Attach image" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }} />
          <input ref={fileRef} type="file" className="hidden" aria-label="Attach file" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = '' }} />
          <button aria-label="Attach image" title="Send a photo" onClick={() => imageRef.current?.click()} className="rounded-full p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"><ImageIcon size={19} /></button>
          <button aria-label="Attach file" title="Attach a file" onClick={() => fileRef.current?.click()} className="rounded-full p-2.5 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800"><Paperclip size={19} /></button>
          <textarea
            value={composer}
            onChange={(e) => setComposer(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSend(composer, replyTo ? { replyToId: replyTo.id } : undefined) } }}
            placeholder={recording ? `Recording… ${recSeconds}s — tap mic to stop` : 'Type a message…'}
            aria-label="Type a message"
            rows={1}
            className="max-h-28 flex-1 resize-none rounded-2xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800 dark:text-slate-100"
          />
          <button aria-label={recording ? 'Stop recording voice note' : 'Record voice note'} title="Voice note" onClick={toggleRecording} className={cx('rounded-full p-2.5', recording ? 'bg-rose-600 text-white animate-pulse' : 'text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800')}>
            <Mic size={19} />
          </button>
          <Btn aria-label="Send message" onClick={() => doSend(composer, replyTo ? { replyToId: replyTo.id } : undefined)} disabled={!composer.trim()} className="!px-3.5 !py-2.5"><Send size={17} /></Btn>
        </div>
      </div>
    </div>
  ) : (
    <div className="hidden h-full items-center justify-center md:flex">
      <EmptyState icon={<PhoneCall size={26} />} title="Pick a conversation" body="Choose a chat on the left to read and reply, or start a new one." action={<Btn onClick={() => setNewChatOpen(true)}>New chat</Btn>} />
    </div>
  )

  const dmCandidates = users.filter((u) => u.id !== meId && u.status === 'active')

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
            <button key={u.id} onClick={() => openDm(u.id)} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-navy-800">
              <Avatar user={u} size={40} showOnline />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{u.displayName}</span><span className="block text-xs text-slate-500">@{u.username}{u.online ? ' · Online' : ''}</span></span>
              <PhoneCall size={16} className="text-slate-400" />
            </button>
          ))}
          {dmCandidates.length === 0 && <p className="py-6 text-center text-sm text-slate-500">No one to chat with yet.</p>}
        </div>
      </Modal>

      <Modal open={newGroupOpen} onClose={() => setNewGroupOpen(false)} title="New group">
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">Group name</label>
        <Input value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder="e.g. Weekend crew" aria-label="Group name" />
        <p className="mb-1.5 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Add members</p>
        <div className="max-h-64 space-y-1 overflow-y-auto">
          {dmCandidates.map((u) => {
            const checked = groupMembers.includes(u.id)
            return (
              <button key={u.id} onClick={() => setGroupMembers((prev) => checked ? prev.filter((id) => id !== u.id) : [...prev, u.id])} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-navy-800" aria-pressed={checked}>
                <span className={cx('flex h-5 w-5 items-center justify-center rounded-md border', checked ? 'border-violet bg-violet text-white' : 'border-slate-300 dark:border-navy-600')}>{checked && <Check size={13} />}</span>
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
      </Modal>

      <Modal open={!!forwardFor} onClose={() => setForwardFor(null)} title="Forward message">
        <p className="mb-3 truncate rounded-xl bg-slate-100 px-3 py-2 text-sm dark:bg-navy-800">{forwardFor?.text || 'Attachment'}</p>
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {conversations.filter((c) => c.id !== selectedId).map((c) => (
            <button key={c.id} onClick={() => { if (forwardFor) { forwardMessage(forwardFor.id, c.id); pushToast({ title: 'Message forwarded', body: `Sent to ${convName(c, users, meId)}.`, kind: 'info' }); setForwardFor(null) } }} className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-navy-800">
              {c.type === 'group' ? <span className="flex h-9 w-9 items-center justify-center rounded-full text-white" style={{ background: c.avatarColor || '#7857FF' }}><Users size={16} /></span> : <Avatar user={convPeer(c, users, meId)} size={36} />}
              <span className="text-sm font-semibold">{convName(c, users, meId)}</span>
            </button>
          ))}
          {conversations.filter((c) => c.id !== selectedId).length === 0 && <p className="py-4 text-center text-sm text-slate-500">No other conversations to forward to.</p>}
        </div>
      </Modal>
    </div>
  )
}
