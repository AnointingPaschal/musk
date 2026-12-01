import { useMemo, useRef, useState } from 'react'
import { FileText, FolderOpen, Search, Trash2, Upload } from 'lucide-react'
import { useStore } from '../lib/store'
import { useModules } from '../lib/modules'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader } from '../components/ui'

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function kindFromName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return 'Image'
  if (['pdf'].includes(ext)) return 'Document'
  if (['doc', 'docx', 'txt', 'md'].includes(ext)) return 'Document'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'Spreadsheet'
  if (['mp4', 'mov', 'webm'].includes(ext)) return 'Video'
  if (['mp3', 'wav', 'm4a'].includes(ext)) return 'Audio'
  if (['fig'].includes(ext)) return 'Design'
  if (['zip', 'rar'].includes(ext)) return 'Archive'
  return ext ? ext.toUpperCase() : 'File'
}

const FOLDERS = ['Design', 'Photography', 'Work', 'Music', 'Personal', 'Other']

export default function FilesPage() {
  const { state, me, deleteMediaFile, pushToast } = useStore()
  const { files, addFile, deleteFile } = useModules()
  const [query, setQuery] = useState('')
  const [folder, setFolder] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [picked, setPicked] = useState<File | null>(null)
  const [pickedFolder, setPickedFolder] = useState(FOLDERS[0])
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Module files (this slice) plus the main store's media library. Only
  // metadata is stored for uploads — the file itself is never uploaded to a
  // server in this demo build.
  const folders = useMemo(() => ['All', ...Array.from(new Set(files.map((f) => f.folder)))], [files])
  const filteredModules = useMemo(() => {
    const q = query.trim().toLowerCase()
    return files.filter((f) => (folder === 'All' || f.folder === folder) && (!q || f.name.toLowerCase().includes(q)))
  }, [files, folder, query])
  const filteredMedia = useMemo(() => {
    const q = query.trim().toLowerCase()
    return state.media.filter((m) => !q || m.name.toLowerCase().includes(q))
  }, [state.media, query])

  const handleUpload = () => {
    if (!me || !picked) return
    addFile({ name: picked.name, sizeBytes: picked.size, kind: kindFromName(picked.name), ownerId: me.id, folder: pickedFolder })
    setModalOpen(false)
    setPicked(null)
    pushToast({ title: 'File added', body: `${picked.name} (${formatSize(picked.size)}) is saved in ${pickedFolder}. Only its name and size are stored — the file itself is not uploaded anywhere.`, kind: 'success' })
  }

  const fileRow = (name: string, kind: string, sizeLabel: string, ownerId: string, at: string, onDelete: (() => void) | null, key: string) => {
    const owner = state.users.find((u) => u.id === ownerId)
    return (
      <li key={key} className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5 dark:border-navy-700">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-lightblue text-royal dark:bg-navy-800"><FileText size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="text-xs text-textgrey dark:text-slate-400">{kind} · {sizeLabel} · {owner?.displayName ?? 'Someone'} · {timeAgo(at)}</p>
        </div>
        {onDelete && (
          <button onClick={onDelete} aria-label={`Delete ${name}`} className="rounded-lg p-2 text-rose-500 hover:bg-rose-500/10"><Trash2 size={16} /></button>
        )}
      </li>
    )
  }

  return (
    <div>
      <PageHeader
        title="Files"
        subtitle="Your files and the shared media library — organised by folder."
        action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Upload size={16} /> Upload file</Btn>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Search files" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search files…" className="pl-9" />
        </div>
        <select aria-label="Filter by folder" value={folder} onChange={(e) => setFolder(e.target.value)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          {folders.map((f) => <option key={f} value={f}>{f}</option>)}
        </select>
      </div>

      {filteredModules.length === 0 && filteredMedia.length === 0 ? (
        <Card>
          <EmptyState
            icon={<FolderOpen size={28} />}
            title="No files found"
            body={query ? `Nothing matches "${query}".` : 'Upload your first file to get started.'}
            action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Upload size={16} /> Upload file</Btn>}
          />
        </Card>
      ) : (
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-3 text-base font-bold">My files <Badge tone="slate">{filteredModules.length}</Badge></h2>
            {filteredModules.length === 0 ? (
              <p className="text-sm text-textgrey dark:text-slate-400">No files in this folder yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {filteredModules.map((f) => fileRow(f.name, f.kind, formatSize(f.sizeBytes), f.ownerId, f.createdAt, f.ownerId === me?.id ? () => { deleteFile(f.id); pushToast({ title: 'File deleted', kind: 'info' }) } : null, f.id))}
              </ul>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-base font-bold">Media library <Badge tone="slate">{filteredMedia.length}</Badge></h2>
            <p className="mb-3 text-sm text-textgrey dark:text-slate-400">Files shared across MUSK. You can only delete your own.</p>
            {filteredMedia.length === 0 ? (
              <p className="text-sm text-textgrey dark:text-slate-400">Nothing in the media library matches.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {filteredMedia.map((m) => fileRow(m.name, m.kind, formatSize(m.sizeBytes), m.ownerId, m.createdAt, m.ownerId === me?.id ? () => { deleteMediaFile(m.id); pushToast({ title: 'Media file deleted', kind: 'info' }) } : null, m.id))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => { setModalOpen(false); setPicked(null) }} title="Upload file">
        <div className="flex flex-col gap-4">
          <div>
            <Label>Choose a file</Label>
            <input
              ref={fileInputRef}
              type="file"
              aria-label="Choose a file to upload"
              onChange={(e) => setPicked(e.target.files?.[0] ?? null)}
              className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800"
            />
            {picked && (
              <p className="mt-2 text-sm text-textgrey dark:text-slate-400">
                {picked.name} · {formatSize(picked.size)} · {kindFromName(picked.name)}
              </p>
            )}
            <p className="mt-1 text-xs text-textgrey dark:text-slate-400">Only the file name, size and kind are stored locally. The file contents are not uploaded to any server.</p>
          </div>
          <div>
            <Label htmlFor="file-folder">Folder</Label>
            <select id="file-folder" value={pickedFolder} onChange={(e) => setPickedFolder(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
              {FOLDERS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <Avatar user={me} size={32} />
            <p className="text-sm text-textgrey dark:text-slate-400">Uploading as {me?.displayName ?? 'guest'}.</p>
          </div>
          <Btn onClick={handleUpload} disabled={!picked}>Add file</Btn>
        </div>
      </Modal>
    </div>
  )
}
