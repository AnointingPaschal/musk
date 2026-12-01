import { useEffect, useMemo, useRef, useState } from 'react'
import { AudioLines, FileText, HardDrive, Image as ImageIcon, Mic, Search, Trash2, Upload, Video, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { cx, fileToDataUrl, timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader } from '../components/ui'
import type { MediaFile } from '../lib/types'

const QUOTA_BYTES = 5 * 1024 * 1024 * 1024
const MAX_FILE_BYTES = 50 * 1024 * 1024

function formatBytes(n: number): string {
  if (n >= 1024 * 1024 * 1024) return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${n} B`
}

function kindFor(file: File): MediaFile['kind'] {
  if (file.type.startsWith('image/')) return 'image'
  if (file.type.startsWith('video/')) return 'video'
  if (file.type.startsWith('audio/')) return /m4a|voice|recording/i.test(file.name) ? 'voice' : 'audio'
  return 'document'
}

const KIND_ICON: Record<MediaFile['kind'], React.ReactNode> = {
  image: <ImageIcon size={20} />,
  video: <Video size={20} />,
  audio: <AudioLines size={20} />,
  document: <FileText size={20} />,
  voice: <Mic size={20} />,
}

const KIND_LABEL: Record<MediaFile['kind'], string> = {
  image: 'Image',
  video: 'Video',
  audio: 'Audio',
  document: 'Document',
  voice: 'Voice message',
}

type KindFilter = 'all' | MediaFile['kind']

export default function MediaPage() {
  const { state, me, addMediaFile, deleteMediaFile, pushToast } = useStore()
  const [query, setQuery] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')
  const [scope, setScope] = useState<'mine' | 'all'>('mine')
  const [uploading, setUploading] = useState<{ name: string; progress: number } | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const [descriptions, setDescriptions] = useState<Record<string, string>>({})
  const [editingDesc, setEditingDesc] = useState<string | null>(null)
  const [descDraft, setDescDraft] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<MediaFile | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => () => { if (timerRef.current) window.clearInterval(timerRef.current) }, [])

  if (!me) return null

  const usedBytes = useMemo(() => state.media.reduce((n, f) => n + f.sizeBytes, 0), [state.media])
  const myUsedBytes = useMemo(() => state.media.filter((f) => f.ownerId === me.id).reduce((n, f) => n + f.sizeBytes, 0), [state.media, me])
  const usedPct = Math.min(100, (myUsedBytes / QUOTA_BYTES) * 100)

  const files = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return state.media
      .filter((f) => (scope === 'mine' ? f.ownerId === me.id : true))
      .filter((f) => kind === 'all' || f.kind === kind)
      .filter((f) => !needle || f.name.toLowerCase().includes(needle) || (descriptions[f.id] ?? '').toLowerCase().includes(needle))
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  }, [state.media, scope, kind, query, me, descriptions])

  const counts = useMemo(() => {
    const mine = state.media.filter((f) => f.ownerId === me.id)
    const c: Record<KindFilter, number> = { all: mine.length, image: 0, video: 0, audio: 0, document: 0, voice: 0 }
    for (const f of mine) c[f.kind]++
    return c
  }, [state.media, me])

  const startUpload = async (file: File | undefined) => {
    if (!file) return
    setUploadError('')
    if (file.size > MAX_FILE_BYTES) {
      setUploadError(`“${file.name}” is ${formatBytes(file.size)} — the limit is 50 MB per file.`)
      return
    }
    if (myUsedBytes + file.size > QUOTA_BYTES) {
      setUploadError('This upload would exceed your 5 GB storage quota. Delete something first.')
      return
    }
    const kind = kindFor(file)
    const dataUrl = file.type.startsWith('image/') || file.type.startsWith('video/') || file.type.startsWith('audio/') ? await fileToDataUrl(file).catch(() => undefined) : undefined
    // Simulated upload progress that always completes.
    setUploading({ name: file.name, progress: 0 })
    let progress = 0
    timerRef.current = window.setInterval(() => {
      progress = Math.min(100, progress + Math.floor(8 + Math.random() * 18))
      setUploading((prev) => (prev ? { ...prev, progress } : prev))
      if (progress >= 100) {
        if (timerRef.current) window.clearInterval(timerRef.current)
        const id = addMediaFile(file.name, kind, file.size)
        if (dataUrl) setPreviews((prev) => ({ ...prev, [id]: dataUrl }))
        setUploading(null)
        pushToast({ title: 'Upload complete', body: `${file.name} was added to your media centre.`, kind: 'success' })
      }
    }, 160)
  }

  const saveDescription = (id: string) => {
    setDescriptions((prev) => ({ ...prev, [id]: descDraft.trim() }))
    setEditingDesc(null)
    pushToast({ title: 'Description saved', kind: 'success' })
  }

  const kindFilters: { id: KindFilter; label: string }[] = [
    { id: 'all', label: `All (${counts.all})` },
    { id: 'image', label: `Images (${counts.image})` },
    { id: 'video', label: `Videos (${counts.video})` },
    { id: 'audio', label: `Audio (${counts.audio})` },
    { id: 'document', label: `Documents (${counts.document})` },
    { id: 'voice', label: `Voice (${counts.voice})` },
  ]

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Media centre"
        subtitle="Your images, videos, audio, documents and voice messages — with storage you can see."
        action={<Btn onClick={() => fileRef.current?.click()}><Upload size={16} /> Upload</Btn>}
      />
      <input ref={fileRef} type="file" className="hidden" aria-label="Upload a file" onChange={(e) => { void startUpload(e.target.files?.[0]); e.target.value = '' }} />

      <Card className="mb-5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-bold"><HardDrive size={17} className="text-royal" /> Storage</p>
          <p className="text-sm"><span className="font-bold">{formatBytes(myUsedBytes)}</span> <span className="text-textgrey">of {formatBytes(QUOTA_BYTES)} used</span> <span className="text-textgrey">· {usedPct.toFixed(1)}%</span></p>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-mist dark:bg-navy-800" role="progressbar" aria-valuenow={Math.round(usedPct)} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used">
          <div className={cx('h-full rounded-full', usedPct > 90 ? 'bg-rose-600' : 'bg-royal')} style={{ width: `${Math.max(usedPct, 1.5)}%` }} />
        </div>
        <p className="mt-2 text-xs text-textgrey dark:text-slate-400">
          {state.media.length} file{state.media.length === 1 ? '' : 's'} across MUSK use {formatBytes(usedBytes)} in total. Your quota is 5 GB · max 50 MB per file.
          {usedPct > 90 && ' You are almost out of space — delete large files to free room.'}
        </p>
      </Card>

      {uploading && (
        <Card className="mb-5 p-4">
          <p className="flex items-center gap-2 text-sm font-bold"><Upload size={15} className="text-royal" /> Uploading {uploading.name}… {uploading.progress}%</p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-mist dark:bg-navy-800" role="progressbar" aria-valuenow={uploading.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${uploading.name}`}>
            <div className="h-full rounded-full bg-royal transition-[width] duration-150" style={{ width: `${uploading.progress}%` }} />
          </div>
        </Card>
      )}
      {uploadError && (
        <p className="mb-5 rounded-xl bg-rose-50 px-3 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950 dark:text-rose-300" role="alert">{uploadError}</p>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by file name or description…" aria-label="Search media" className="!pl-10" />
        </div>
        <div className="flex rounded-xl border border-border bg-white p-1 dark:border-navy-700 dark:bg-navy-900" role="tablist" aria-label="Media scope">
          {(['mine', 'all'] as const).map((s) => (
            <button key={s} type="button" role="tab" aria-selected={scope === s} onClick={() => setScope(s)} className={cx('rounded-lg px-3 py-1.5 text-sm font-semibold', scope === s ? 'bg-navy-900 text-white dark:bg-royal' : 'text-slate-600 dark:text-slate-300')}>
              {s === 'mine' ? 'My files' : 'Everyone'}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter by type">
        {kindFilters.map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={kind === f.id} onClick={() => setKind(f.id)} className={cx('rounded-full px-3.5 py-2 text-sm font-semibold transition-colors', kind === f.id ? 'bg-navy-900 text-white dark:bg-royal' : 'bg-white text-slate-600 border border-border dark:bg-navy-900 dark:border-navy-700 dark:text-slate-300')}>
            {f.label}
          </button>
        ))}
      </div>

      {files.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ImageIcon size={26} />}
            title={query ? `No files match “${query}”` : scope === 'mine' ? 'No media yet' : 'No media in this category'}
            body={query ? 'Try a different name or description.' : 'Upload your first image, video, audio file, document or voice message.'}
            action={query ? <Btn variant="outline" onClick={() => setQuery('')}>Clear search</Btn> : <Btn onClick={() => fileRef.current?.click()}><Upload size={16} /> Upload a file</Btn>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {files.map((f) => {
            const owner = state.users.find((u) => u.id === f.ownerId)
            const preview = previews[f.id]
            const desc = descriptions[f.id] ?? ''
            const isMine = f.ownerId === me.id
            return (
              <Card key={f.id} className="overflow-hidden">
                {preview && f.kind === 'image' ? (
                  <img src={preview} alt={f.name} className="h-44 w-full object-cover" />
                ) : preview && f.kind === 'video' ? (
                  <video src={preview} controls className="h-44 w-full bg-navy-950 object-cover" />
                ) : preview && (f.kind === 'audio' || f.kind === 'voice') ? (
                  <div className="flex h-44 w-full flex-col items-center justify-center gap-2 bg-navy-900 p-4">
                    <span className="text-white">{KIND_ICON[f.kind]}</span>
                    <audio src={preview} controls className="w-full" />
                  </div>
                ) : (
                  <div className="flex h-44 w-full flex-col items-center justify-center gap-2 bg-navy-900 p-4">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white">{KIND_ICON[f.kind]}</span>
                    <span className="text-xs font-semibold uppercase tracking-wide text-white/70">{KIND_LABEL[f.kind]}</span>
                  </div>
                )}
                <div className="p-4">
                  <p className="truncate text-sm font-bold" title={f.name}>{f.name}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-textgrey dark:text-slate-400">
                    <Badge tone="slate">{KIND_LABEL[f.kind]}</Badge>
                    <span>{formatBytes(f.sizeBytes)}</span>
                    <span>·</span>
                    <span>{timeAgo(f.createdAt)}</span>
                  </p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-textgrey">
                    <Avatar user={owner} size={18} />
                    {owner?.displayName ?? 'Unknown'}
                  </p>
                  {editingDesc === f.id ? (
                    <div className="mt-3 space-y-2">
                      <Label htmlFor={`desc-${f.id}`}>Description</Label>
                      <Input id={`desc-${f.id}`} value={descDraft} onChange={(e) => setDescDraft(e.target.value)} placeholder="Describe this file…" />
                      <div className="flex gap-2">
                        <Btn className="!px-3 !py-1.5 text-xs" onClick={() => saveDescription(f.id)}>Save</Btn>
                        <Btn variant="ghost" className="!px-3 !py-1.5 text-xs" onClick={() => setEditingDesc(null)}>Cancel</Btn>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-textgrey dark:text-slate-400">
                      {desc || <span className="italic">No description yet.</span>}
                      {isMine && (
                        <button type="button" onClick={() => { setEditingDesc(f.id); setDescDraft(desc) }} className="ml-2 font-semibold text-royal hover:underline">{desc ? 'Edit' : 'Add description'}</button>
                      )}
                    </p>
                  )}
                  {isMine && (
                    <div className="mt-3 flex justify-end">
                      <Btn variant="ghost" className="!px-3 !py-1.5 text-xs text-rose-600" onClick={() => setDeleteTarget(f)}><Trash2 size={14} /> Delete</Btn>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={deleteTarget !== null} onClose={() => setDeleteTarget(null)} title="Delete this file?">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          “{deleteTarget?.name}” ({deleteTarget ? formatBytes(deleteTarget.sizeBytes) : ''}) will be permanently removed from your media centre.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { if (deleteTarget) { deleteMediaFile(deleteTarget.id); pushToast({ title: 'File deleted', kind: 'info' }) } setDeleteTarget(null) }}><Trash2 size={15} /> Delete</Btn>
        </div>
      </Modal>
    </div>
  )
}
