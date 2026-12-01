import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, Clock, Image as ImageIcon, Sparkles, Trash2, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { fileToDataUrl, timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Modal, PageHeader, VerifiedBadge } from '../components/ui'
import { cx } from '../lib/utils'
import type { Moment } from '../lib/types'

const AUDIENCE_LABELS: Record<Moment['audience'], string> = {
  everyone: 'Everyone',
  followers: 'Followers',
  close: 'Close friends',
}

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
  const [audience, setAudience] = useState<Moment['audience']>('everyone')
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const fileRef = useRef<HTMLInputElement>(null)

  // Tick so countdowns and progress stay live while the viewer is open.
  useEffect(() => {
    if (viewerIndex === null) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [viewerIndex])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])

  const live = useMemo(() => {
    if (!me) return []
    return state.moments
      .filter((m) => new Date(m.expiresAt).getTime() > Date.now())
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
  }, [state.moments, state.users, me])

  // One circle per author (latest live moment first), in recency order.
  const authors = useMemo(() => {
    const seen = new Set<string>()
    const out: Moment[] = []
    for (const m of live) {
      if (!seen.has(m.authorId)) { seen.add(m.authorId); out.push(m) }
    }
    return out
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
    try {
      const url = await fileToDataUrl(file)
      setImageUrl(url)
      setImageName(file.name)
    } catch {
      pushToast({ title: 'Could not attach that image', body: 'Please try another file.', kind: 'error' })
    }
  }

  const submitMoment = () => {
    if (!text.trim() && !imageUrl) {
      pushToast({ title: 'Write something or add a photo first', kind: 'error' })
      return
    }
    createMoment(text.trim(), imageUrl, audience)
    setText('')
    setImageUrl(undefined)
    setImageName('')
    pushToast({ title: 'Moment shared', body: 'It will disappear after 24 hours.', kind: 'success' })
  }

  const openViewer = (moment: Moment) => {
    const idx = live.findIndex((m) => m.id === moment.id)
    if (idx >= 0) { setViewerIndex(idx); setNow(Date.now()) }
  }
  const closeViewer = () => setViewerIndex(null)
  const stepViewer = (dir: 1 | -1) => {
    if (viewerIndex === null) return
    setViewerIndex((viewerIndex + dir + live.length) % live.length)
    setNow(Date.now())
  }

  const current = viewerIndex !== null ? live[viewerIndex] : null
  const currentAuthor = current ? state.users.find((u) => u.id === current.authorId) : undefined
  const progress = current
    ? Math.min(1, Math.max(0, (now - new Date(current.createdAt).getTime()) / (new Date(current.expiresAt).getTime() - new Date(current.createdAt).getTime())))
    : 0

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
                <img src={imageUrl} alt={imageName || 'Moment photo'} className="max-h-64 w-full rounded-2xl object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => { setImageUrl(undefined); setImageName('') }} className="absolute right-2 top-2 rounded-full bg-navy-950/70 p-1.5 text-white"><X size={16} /></button>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input ref={fileRef} type="file" accept="image/*" className="hidden" aria-label="Add a photo" onChange={(e) => { void onAttach(e.target.files?.[0]); e.target.value = '' }} />
              <Btn variant="outline" onClick={() => fileRef.current?.click()}><ImageIcon size={16} /> Photo</Btn>
              <label className="sr-only" htmlFor="moment-audience">Who can see this</label>
              <select id="moment-audience" value={audience} onChange={(e) => setAudience(e.target.value as Moment['audience'])} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800">
                <option value="everyone">Everyone</option>
                <option value="followers">Followers</option>
                <option value="close">Close friends</option>
              </select>
              <Btn className="ml-auto" onClick={submitMoment} disabled={!text.trim() && !imageUrl}><Camera size={16} /> Share moment</Btn>
            </div>
          </div>
        </div>
      </Card>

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
                  <span className="rounded-full bg-gradient-to-tr from-violet via-rose-500 to-cyanx p-[3px]">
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

          <h2 className="mt-4 font-display text-lg font-bold">All moments</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((m) => {
              const author = state.users.find((u) => u.id === m.authorId)
              if (!author) return null
              return (
                <Card key={m.id} className="overflow-hidden">
                  <button type="button" onClick={() => openViewer(m)} className="block w-full text-left" aria-label={`Open ${author.displayName}'s moment`}>
                    {m.imageUrl ? (
                      <img src={m.imageUrl} alt="" className="h-44 w-full object-cover" />
                    ) : (
                      <div className="flex h-44 w-full items-center justify-center bg-gradient-to-br from-violet/80 to-cyanx/70 p-5">
                        <p className="line-clamp-4 text-center font-display text-lg font-bold text-white">{m.text}</p>
                      </div>
                    )}
                    <div className="p-4">
                      <div className="flex items-center gap-2">
                        <Avatar user={author} size={32} />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1 truncate text-sm font-semibold">{author.displayName}{author.verified && <VerifiedBadge size={12} />}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{timeAgo(m.createdAt)}</p>
                        </div>
                        <Badge tone={m.audience === 'close' ? 'rose' : m.audience === 'followers' ? 'cyan' : 'violet'}>{AUDIENCE_LABELS[m.audience]}</Badge>
                      </div>
                      {m.imageUrl && m.text && <p className="mt-2 line-clamp-2 text-sm">{m.text}</p>}
                      <p className="mt-2 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400"><Clock size={12} /> {expiryText(m.expiresAt, now)}</p>
                    </div>
                  </button>
                  {m.authorId === me.id && (
                    <div className="px-4 pb-3">
                      <Btn variant="ghost" className="text-rose-600" onClick={() => { deleteMoment(m.id); pushToast({ title: 'Moment deleted', kind: 'info' }) }}><Trash2 size={15} /> Delete</Btn>
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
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
              <Badge tone={current.audience === 'close' ? 'rose' : current.audience === 'followers' ? 'cyan' : 'violet'}>{AUDIENCE_LABELS[current.audience]}</Badge>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-navy-700" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Moment lifetime">
              <div className="h-full rounded-full bg-gradient-to-r from-violet to-cyanx transition-[width] duration-1000" style={{ width: `${progress * 100}%` }} />
            </div>
            {current.imageUrl && <img src={current.imageUrl} alt="Moment" className="mt-4 max-h-[420px] w-full rounded-2xl object-cover" />}
            {current.text && <p className={cx('whitespace-pre-wrap text-base leading-relaxed', current.imageUrl ? 'mt-3' : 'mt-4 font-display text-xl font-bold')}>{current.text}</p>}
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
