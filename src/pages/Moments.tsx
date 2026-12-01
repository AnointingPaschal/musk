import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, Clock, Eye, EyeOff, Heart, Image as ImageIcon, Send, Sparkles, Trash2, Video, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { cx, fileToDataUrl, timeAgo, uid } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Modal, PageHeader, VerifiedBadge } from '../components/ui'
import type { Moment, Reaction } from '../lib/types'

const AUDIENCE_LABELS: Record<Moment['audience'], string> = {
  everyone: 'Everyone',
  followers: 'Followers',
  close: 'Close friends',
}

const MOMENT_REACTIONS = ['❤️', '🔥', '😂', '👏', '😮']

interface MomentReply { id: string; authorId: string; text: string; createdAt: string }

function expiryText(expiresAt: string, now: number): string {
  const ms = new Date(expiresAt).getTime() - now
  if (ms <= 0) return 'Expired'
  const mins = Math.floor(ms / 60000)
  if (mins < 60) return `expires in ${mins}m`
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m === 0 ? `expires in ${h}h` : `expires in ${h}h ${m}m`
}

export default function MomentsPage() {
  const { state, me, createMoment, deleteMoment, pushToast } = useStore()
  const [text, setText] = useState('')
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined)
  const [imageName, setImageName] = useState('')
  const [videoUrl, setVideoUrl] = useState<string | undefined>(undefined)
  const [videoName, setVideoName] = useState('')
  const [audience, setAudience] = useState<Moment['audience']>('everyone')
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [formError, setFormError] = useState('')
  const [videoUrls, setVideoUrls] = useState<Record<string, string>>({})
  const [pendingVideo, setPendingVideo] = useState<string | null>(null)
  const [replies, setReplies] = useState<Record<string, MomentReply[]>>({})
  const [reactions, setReactions] = useState<Record<string, Reaction[]>>({})
  const [viewCounts, setViewCounts] = useState<Record<string, number>>({})
  const [mutedAuthors, setMutedAuthors] = useState<string[]>([])
  const [replyText, setReplyText] = useState('')
  const [showHighlights, setShowHighlights] = useState(true)
  const fileRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (viewerIndex === null) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [viewerIndex])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])

  // A video moment is created with no image; attach the video URL to the
  // newest moment I just created.
  useEffect(() => {
    if (!pendingVideo || !me) return
    const newest = state.moments[0]
    if (newest && newest.authorId === me.id && !videoUrls[newest.id]) {
      setVideoUrls((prev) => ({ ...prev, [newest.id]: pendingVideo }))
      setPendingVideo(null)
    }
  }, [state.moments, pendingVideo, me, videoUrls])

  const live = useMemo(() => {
    if (!me) return []
    return state.moments
      .filter((m) => new Date(m.expiresAt).getTime() > Date.now())
      .filter((m) => !mutedAuthors.includes(m.authorId))
      .filter((m) => {
        if (m.authorId === me.id) return true
        if (m.audience === 'close') return false
        if (m.audience === 'followers') {
          const author = state.users.find((u) => u.id === m.authorId)
          return !!author && (me.following.includes(m.authorId) || author.followers.includes(me.id))
        }
        return true
      })
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  }, [state.moments, state.users, me, mutedAuthors])

  const expiredCount = useMemo(() => state.moments.filter((m) => new Date(m.expiresAt).getTime() <= Date.now()).length, [state.moments])

  const authors = useMemo(() => {
    const seen = new Set<string>()
    const out: Moment[] = []
    for (const m of live) {
      if (!seen.has(m.authorId)) { seen.add(m.authorId); out.push(m) }
    }
    return out
  }, [live])

  const highlights = useMemo(() => {
    const byAuthor = new Map<string, Moment[]>()
    for (const m of live) {
      const arr = byAuthor.get(m.authorId) ?? []
      arr.push(m)
      byAuthor.set(m.authorId, arr)
    }
    return Array.from(byAuthor.entries()).map(([authorId, moments]) => ({ authorId, moments }))
  }, [live])

  if (!me) return null

  if (!state.featureFlags.moments) {
    return (
      <Card>
        <EmptyState icon={<Sparkles size={26} />} title="Moments are currently unavailable" body="Moments are turned off right now. Please check back later." />
      </Card>
    )
  }

  const onAttach = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) return pushToast({ title: 'Choose an image file', kind: 'error' })
    try {
      const url = await fileToDataUrl(file)
      setImageUrl(url)
      setImageName(file.name)
      setVideoUrl(undefined)
      setVideoName('')
    } catch {
      pushToast({ title: 'Could not attach that image', body: 'Please try another file.', kind: 'error' })
    }
  }

  const onAttachVideo = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('video/')) return pushToast({ title: 'Choose a video file', kind: 'error' })
    if (file.size > 50 * 1024 * 1024) return pushToast({ title: 'Video is over the 50 MB limit', kind: 'error' })
    try {
      const url = await fileToDataUrl(file)
      setVideoUrl(url)
      setVideoName(file.name)
      setImageUrl(undefined)
      setImageName('')
    } catch {
      pushToast({ title: 'Could not read that video', kind: 'error' })
    }
  }

  const submitMoment = () => {
    if (!text.trim() && !imageUrl && !videoUrl) {
      setFormError('Write something or add a photo or video first.')
      return
    }
    setFormError('')
    if (videoUrl) setPendingVideo(videoUrl)
    createMoment(text.trim(), imageUrl, audience)
    setText('')
    setImageUrl(undefined)
    setImageName('')
    setVideoUrl(undefined)
    setVideoName('')
    pushToast({ title: 'Moment shared', body: 'It will disappear after 24 hours.', kind: 'success' })
  }

  const openViewer = (moment: Moment) => {
    const idx = live.findIndex((m) => m.id === moment.id)
    if (idx >= 0) {
      setViewerIndex(idx)
      setNow(Date.now())
      setViewCounts((prev) => ({ ...prev, [moment.id]: (prev[moment.id] ?? 0) + 1 }))
    }
  }
  const closeViewer = () => { setViewerIndex(null); setReplyText('') }
  const stepViewer = (dir: 1 | -1) => {
    if (viewerIndex === null) return
    const next = (viewerIndex + dir + live.length) % live.length
    setViewerIndex(next)
    setNow(Date.now())
    setReplyText('')
    setViewCounts((prev) => ({ ...prev, [live[next].id]: (prev[live[next].id] ?? 0) + 1 }))
  }

  const current = viewerIndex !== null ? live[viewerIndex] : null
  const currentAuthor = current ? state.users.find((u) => u.id === current.authorId) : undefined
  const progress = current
    ? Math.min(1, Math.max(0, (now - new Date(current.createdAt).getTime()) / (new Date(current.expiresAt).getTime() - new Date(current.createdAt).getTime())))
    : 0

  const toggleReaction = (momentId: string, emoji: string) => {
    setReactions((prev) => {
      const list = prev[momentId] ?? []
      const ex = list.find((r) => r.emoji === emoji)
      let next: Reaction[]
      if (ex) {
        next = list.map((r) => (r.emoji === emoji ? { ...r, userIds: r.userIds.includes(me.id) ? r.userIds.filter((u) => u !== me.id) : [...r.userIds, me.id] } : r)).filter((r) => r.userIds.length > 0)
      } else {
        next = [...list, { emoji, userIds: [me.id] }]
      }
      return { ...prev, [momentId]: next }
    })
  }

  const submitReply = () => {
    if (!current) return
    const t = replyText.trim()
    if (!t) return
    setReplies((prev) => ({ ...prev, [current.id]: [...(prev[current.id] ?? []), { id: uid(), authorId: me.id, text: t, createdAt: new Date().toISOString() }] }))
    setReplyText('')
    pushToast({ title: 'Reply sent', kind: 'success' })
  }

  const muteAuthor = (authorId: string, name: string) => {
    setMutedAuthors((prev) => [...prev, authorId])
    if (viewerIndex !== null) closeViewer()
    pushToast({ title: `Muted ${name}'s moments`, body: 'You will not see their moments until you unmute them.', kind: 'success' })
  }

  return (
    <div>
      <PageHeader title="Moments" subtitle="Short glimpses that disappear after 24 hours." />

      <Card className="p-4">
        <div className="flex gap-3">
          <Avatar user={me} size={44} />
          <div className="min-w-0 flex-1">
            <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Share a moment…" aria-label="Moment text" />
            {imageUrl && (
              <div className="relative mt-2">
                <img src={imageUrl} alt={imageName || 'Moment photo'} className="max-h-64 w-full rounded-xl object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => { setImageUrl(undefined); setImageName('') }} className="absolute right-2 top-2 rounded-full bg-navy-950/70 p-1.5 text-white"><X size={16} /></button>
              </div>
            )}
            {videoUrl && (
              <div className="relative mt-2">
                <video src={videoUrl} controls className="max-h-64 w-full rounded-xl bg-navy-950" />
                <button type="button" aria-label="Remove video" onClick={() => { setVideoUrl(undefined); setVideoName('') }} className="absolute right-2 top-2 rounded-full bg-navy-950/70 p-1.5 text-white"><X size={16} /></button>
                <p className="mt-1 text-xs text-textgrey">{videoName}</p>
              </div>
            )}
            {formError && <p className="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 dark:bg-rose-950 dark:text-rose-300" role="alert">{formError}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Add a photo" onChange={(e) => { void onAttach(e.target.files?.[0]); e.target.value = '' }} />
              <input ref={videoRef} type="file" accept="video/*" className="hidden" aria-label="Add a video" onChange={(e) => { void onAttachVideo(e.target.files?.[0]); e.target.value = '' }} />
              <Btn variant="outline" onClick={() => fileRef.current?.click()}><ImageIcon size={16} /> Photo</Btn>
              <Btn variant="outline" onClick={() => videoRef.current?.click()}><Video size={16} /> Video</Btn>
              <label className="sr-only" htmlFor="moment-audience">Who can see this</label>
              <select id="moment-audience" value={audience} onChange={(e) => setAudience(e.target.value as Moment['audience'])} className="rounded-xl border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                <option value="everyone">Everyone</option>
                <option value="followers">Followers</option>
                <option value="close">Close friends</option>
              </select>
              <Btn className="ml-auto" onClick={submitMoment} disabled={!text.trim() && !imageUrl && !videoUrl}><Camera size={16} /> Share moment</Btn>
            </div>
            <p className="mt-2 text-xs text-textgrey dark:text-slate-400">Visible to {AUDIENCE_LABELS[audience].toLowerCase()} · auto-expires after 24 hours.</p>
          </div>
        </div>
      </Card>

      {mutedAuthors.length > 0 && (
        <Card className="mt-4 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold"><EyeOff size={15} className="text-royal" /> Muted moments</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {mutedAuthors.map((id) => {
              const u = state.users.find((x) => x.id === id)
              return (
                <span key={id} className="inline-flex items-center gap-2 rounded-full border border-border bg-mist px-3 py-1.5 text-xs font-semibold dark:border-navy-700 dark:bg-navy-800">
                  {u?.displayName ?? id}
                  <button type="button" onClick={() => setMutedAuthors((prev) => prev.filter((x) => x !== id))} className="font-bold text-royal hover:underline">Unmute</button>
                </span>
              )
            })}
          </div>
        </Card>
      )}

      {live.length === 0 ? (
        <Card className="mt-5">
          <EmptyState icon={<Sparkles size={26} />} title="No moments right now" body="When people share a moment, it will appear here for 24 hours. Share the first one." action={<Btn onClick={() => document.querySelector<HTMLInputElement>('input[aria-label="Moment text"]')?.focus()}>Share a moment</Btn>} />
        </Card>
      ) : (
        <>
          <div className="mt-6 flex gap-4 overflow-x-auto pb-2" role="list" aria-label="Moments">
            {authors.map((m) => {
              const author = state.users.find((u) => u.id === m.authorId)
              if (!author) return null
              const mine = m.authorId === me.id
              return (
                <button key={m.authorId} type="button" role="listitem" onClick={() => openViewer(m)} className="flex w-[76px] shrink-0 flex-col items-center gap-1.5" aria-label={`View ${author.displayName}'s moment`}>
                  <span className="rounded-full border-[3px] border-royal p-[2px]">
                    <span className="block rounded-full bg-white p-[2px] dark:bg-navy-950">
                      <Avatar user={author} size={60} />
                    </span>
                  </span>
                  <span className="w-full truncate text-center text-xs font-medium">{mine ? 'Your moment' : author.displayName}</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{timeAgo(m.createdAt)}</span>
                </button>
              )
            })}
          </div>

          <div className="mt-6 flex items-center justify-between">
            <h2 className="text-lg font-bold">Highlights</h2>
            <Btn variant="ghost" className="!px-3 !py-1.5 text-xs" onClick={() => setShowHighlights((v) => !v)}>{showHighlights ? 'Hide' : 'Show'}</Btn>
          </div>
          {showHighlights && (
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {highlights.map(({ authorId, moments }) => {
                const author = state.users.find((u) => u.id === authorId)
                if (!author) return null
                const latest = moments[0]
                return (
                  <Card key={authorId} className="p-4">
                    <div className="flex items-center gap-3">
                      <Avatar user={author} size={44} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 truncate text-sm font-bold">{author.displayName}{author.verified && <VerifiedBadge size={12} />}</p>
                        <p className="text-xs text-textgrey">{moments.length} moment{moments.length === 1 ? '' : 's'} · latest {timeAgo(latest.createdAt)}</p>
                      </div>
                      <Btn variant="outline" className="!px-3 !py-1.5 text-xs" onClick={() => openViewer(latest)}>View</Btn>
                    </div>
                    <div className="mt-3 flex gap-2">
                      {moments.slice(0, 3).map((m) => (
                        <button key={m.id} type="button" onClick={() => openViewer(m)} className="h-16 flex-1 overflow-hidden rounded-xl bg-mist dark:bg-navy-800" aria-label="Open moment">
                          {videoUrls[m.id] ? (
                            <span className="flex h-full w-full items-center justify-center text-royal"><Video size={20} /></span>
                          ) : m.imageUrl ? (
                            <img src={m.imageUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center bg-navy-900 p-2 text-center text-xs font-bold text-white">{m.text?.slice(0, 40)}</span>
                          )}
                        </button>
                      ))}
                    </div>
                    {authorId !== me.id && (
                      <button type="button" onClick={() => muteAuthor(authorId, author.displayName)} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-textgrey hover:text-royal"><EyeOff size={13} /> Mute {author.displayName}&apos;s moments</button>
                    )}
                  </Card>
                )
              })}
            </div>
          )}

          <h2 className="mt-6 text-lg font-bold">All moments</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((m) => {
              const author = state.users.find((u) => u.id === m.authorId)
              if (!author) return null
              const isMine = m.authorId === me.id
              const mReactions = reactions[m.id] ?? []
              const mReplies = replies[m.id] ?? []
              return (
                <Card key={m.id} className="overflow-hidden">
                  <button type="button" onClick={() => openViewer(m)} className="block w-full text-left" aria-label={`Open ${author.displayName}'s moment`}>
                    {videoUrls[m.id] ? (
                      <video src={videoUrls[m.id]} className="h-44 w-full object-cover" />
                    ) : m.imageUrl ? (
                      <img src={m.imageUrl} alt="" className="h-44 w-full object-cover" />
                    ) : (
                      <div className="flex h-44 w-full items-center justify-center bg-navy-900 p-5">
                        <p className="line-clamp-4 text-center text-lg font-bold text-white">{m.text}</p>
                      </div>
                    )}
                    <div className="p-4">
                      <div className="flex items-center gap-2">
                        <Avatar user={author} size={32} />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1 truncate text-sm font-semibold">{author.displayName}{author.verified && <VerifiedBadge size={12} />}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{timeAgo(m.createdAt)}</p>
                        </div>
                        <Badge tone={m.audience === 'close' ? 'rose' : m.audience === 'followers' ? 'slate' : 'violet'}>{AUDIENCE_LABELS[m.audience]}</Badge>
                      </div>
                      {m.imageUrl && m.text && <p className="mt-2 line-clamp-2 text-sm">{m.text}</p>}
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1"><Clock size={12} /> {expiryText(m.expiresAt, now)}</span>
                        {isMine && <span className="inline-flex items-center gap-1"><Eye size={12} /> {viewCounts[m.id] ?? 0} views</span>}
                        {mReplies.length > 0 && <span>{mReplies.length} repl{mReplies.length === 1 ? 'y' : 'ies'}</span>}
                      </p>
                    </div>
                  </button>
                  {mReactions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 px-4 pb-2">
                      {mReactions.map((r) => (
                        <button key={r.emoji} type="button" onClick={() => toggleReaction(m.id, r.emoji)} className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold dark:bg-navy-800">{r.emoji} {r.userIds.length}</button>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-1 px-4 pb-3">
                    {MOMENT_REACTIONS.map((e) => (
                      <button key={e} type="button" aria-label={`React ${e}`} onClick={() => toggleReaction(m.id, e)} className="rounded-full p-1.5 text-lg hover:bg-mist dark:hover:bg-navy-800">{e}</button>
                    ))}
                    {isMine && (
                      <Btn variant="ghost" className="ml-auto !px-2 !py-1 text-xs text-rose-600" onClick={() => { deleteMoment(m.id); pushToast({ title: 'Moment deleted', kind: 'info' }) }}><Trash2 size={14} /> Delete</Btn>
                    )}
                  </div>
                </Card>
              )
            })}
          </div>
          {expiredCount > 0 && (
            <p className="mt-4 text-xs text-textgrey dark:text-slate-400">{expiredCount} expired moment{expiredCount === 1 ? ' has' : 's have'} been removed automatically after 24 hours.</p>
          )}
        </>
      )}

      <Modal open={viewerIndex !== null} onClose={closeViewer} title={currentAuthor ? `${currentAuthor.displayName}'s moment` : 'Moment'} wide>
        {current && currentAuthor && (
          <div>
            <div className="flex items-center gap-3">
              <Avatar user={currentAuthor} size={44} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-sm font-bold">{currentAuthor.displayName}{currentAuthor.verified && <VerifiedBadge />}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{timeAgo(current.createdAt)} · {expiryText(current.expiresAt, now)}</p>
              </div>
              <Badge tone={current.audience === 'close' ? 'rose' : current.audience === 'followers' ? 'slate' : 'violet'}>{AUDIENCE_LABELS[current.audience]}</Badge>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-700" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Moment lifetime">
              <div className="h-full rounded-full bg-royal transition-[width] duration-1000" style={{ width: `${progress * 100}%` }} />
            </div>
            {videoUrls[current.id] && <video src={videoUrls[current.id]} controls className="mt-4 max-h-[420px] w-full rounded-xl bg-navy-950" />}
            {current.imageUrl && <img src={current.imageUrl} alt="Moment" className="mt-4 max-h-[420px] w-full rounded-xl object-cover" />}
            {current.text && <p className={cx('whitespace-pre-wrap text-base leading-relaxed', current.imageUrl || videoUrls[current.id] ? 'mt-3' : 'mt-4 text-xl font-bold')}>{current.text}</p>}
            {current.authorId === me.id && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-mist px-3 py-1.5 text-xs font-semibold dark:bg-navy-800"><Eye size={13} /> {viewCounts[current.id] ?? 0} view{(viewCounts[current.id] ?? 0) === 1 ? '' : 's'} · visible to {AUDIENCE_LABELS[current.audience].toLowerCase()}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              {MOMENT_REACTIONS.map((e) => {
                const mine = (reactions[current.id] ?? []).find((r) => r.emoji === e)?.userIds.includes(me.id)
                return (
                  <button key={e} type="button" aria-label={`React ${e}`} aria-pressed={!!mine} onClick={() => toggleReaction(current.id, e)} className={cx('rounded-full px-2.5 py-1.5 text-lg hover:bg-mist dark:hover:bg-navy-800', mine && 'bg-lightblue ring-1 ring-royal dark:bg-navy-800')}>
                    {e} {(reactions[current.id] ?? []).find((r) => r.emoji === e)?.userIds.length ? (reactions[current.id] ?? []).find((r) => r.emoji === e)?.userIds.length : ''}
                  </button>
                )
              })}
              {current.authorId !== me.id && (
                <button type="button" onClick={() => muteAuthor(current.authorId, currentAuthor.displayName)} className="ml-auto inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-textgrey hover:bg-mist dark:hover:bg-navy-800"><EyeOff size={13} /> Mute</button>
              )}
            </div>

            <div className="mt-4 space-y-2 border-t border-border pt-4 dark:border-navy-700">
              <p className="text-sm font-bold">Replies</p>
              {(replies[current.id] ?? []).length === 0 && <p className="text-sm text-textgrey">No replies yet.</p>}
              {(replies[current.id] ?? []).map((r) => {
                const ru = state.users.find((u) => u.id === r.authorId)
                return (
                  <div key={r.id} className="flex items-start gap-2">
                    <Avatar user={ru} size={28} />
                    <div className="min-w-0 rounded-xl bg-mist px-3 py-2 dark:bg-navy-800">
                      <p className="text-xs font-bold">{ru?.displayName ?? 'Unknown'} <span className="font-normal text-slate-400">· {timeAgo(r.createdAt)}</span></p>
                      <p className="text-sm">{r.text}</p>
                    </div>
                  </div>
                )
              })}
              <div className="flex items-center gap-2">
                <Input value={replyText} onChange={(e) => setReplyText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submitReply() }} placeholder="Reply to this moment…" aria-label="Reply to this moment" />
                <Btn onClick={submitReply} disabled={!replyText.trim()} className="shrink-0"><Send size={15} /></Btn>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-2">
              <Btn variant="outline" onClick={() => stepViewer(-1)} disabled={live.length <= 1}><ChevronLeft size={16} /> Previous</Btn>
              <span className="text-xs text-slate-500 dark:text-slate-400">{viewerIndex !== null ? viewerIndex + 1 : 0} of {live.length}</span>
              <Btn variant="outline" onClick={() => stepViewer(1)} disabled={live.length <= 1}>Next <ChevronRight size={16} /></Btn>
            </div>
            {current.authorId === me.id && (
              <div className="mt-3 flex justify-center">
                <Btn variant="danger" onClick={() => { deleteMoment(current.id); closeViewer(); pushToast({ title: 'Moment deleted', kind: 'info' }) }}><Trash2 size={15} /> Delete this moment</Btn>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
