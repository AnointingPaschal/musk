import { useEffect, useRef, useState } from 'react'
import { FileText, Plus, Search, StickyNote, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { useModules } from '../lib/modules'
import type { ModuleNote } from '../lib/modules'
import { timeAgo } from '../lib/utils'
import { Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea } from '../components/ui'

export default function NotesPage() {
  const { pushToast } = useStore()
  const { notes, addNote, updateNote, deleteNote } = useModules()
  const [query, setQuery] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftBody, setDraftBody] = useState('')
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'idle'>('idle')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const filtered = notes.filter((n) => {
    const q = query.trim().toLowerCase()
    return !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
  })

  // Autosave: any change to the open draft persists 600ms after the last
  // keystroke, so closing the editor never loses work.
  useEffect(() => {
    if (!editorOpen || !editingId) return
    setSaveState('saving')
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      updateNote(editingId, { title: draftTitle, body: draftBody })
      setSaveState('saved')
    }, 600)
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current) }
    // updateNote is a stable store method; draft values are the only deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftTitle, draftBody, editorOpen, editingId])

  const openNew = () => {
    const id = addNote('Untitled note', '')
    setEditingId(id)
    setDraftTitle('Untitled note')
    setDraftBody('')
    setSaveState('idle')
    setEditorOpen(true)
  }

  const openExisting = (note: ModuleNote) => {
    setEditingId(note.id)
    setDraftTitle(note.title)
    setDraftBody(note.body)
    setSaveState('saved')
    setEditorOpen(true)
  }

  const closeEditor = () => {
    if (editingId) updateNote(editingId, { title: draftTitle.trim() || 'Untitled note', body: draftBody })
    setEditorOpen(false)
    setEditingId(null)
  }

  const confirmDelete = () => {
    if (!confirmDeleteId) return
    deleteNote(confirmDeleteId)
    setConfirmDeleteId(null)
    pushToast({ title: 'Note deleted', kind: 'info' })
  }

  return (
    <div>
      <PageHeader
        title="Notes"
        subtitle="Quick notes that save themselves as you type."
        action={<Btn onClick={openNew}><Plus size={16} /> New note</Btn>}
      />
      <div className="relative mb-4">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <Input aria-label="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes…" className="pl-9" />
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<StickyNote size={28} />}
            title="No notes found"
            body={query ? `Nothing matches "${query}".` : 'Write your first note — it saves automatically.'}
            action={<Btn onClick={openNew}><Plus size={16} /> New note</Btn>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((n) => (
            <Card key={n.id} className="flex flex-col p-5">
              <button onClick={() => openExisting(n)} className="flex-1 text-left">
                <h2 className="flex items-center gap-2 text-base font-bold"><FileText size={17} className="shrink-0 text-royal" /> <span className="truncate">{n.title}</span></h2>
                <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm text-textgrey dark:text-slate-400">{n.body || 'No content yet.'}</p>
              </button>
              <div className="mt-3 flex items-center justify-between border-t border-border pt-3 dark:border-navy-700">
                <span className="text-xs text-textgrey dark:text-slate-400">Updated {timeAgo(n.updatedAt)}</span>
                <button onClick={() => setConfirmDeleteId(n.id)} aria-label={`Delete ${n.title}`} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"><Trash2 size={16} /></button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={editorOpen} onClose={closeEditor} title="Edit note" wide>
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="note-title">Title</Label>
            <Input id="note-title" placeholder="Note title" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="note-body">Note</Label>
            <Textarea id="note-body" className="min-h-[220px]" placeholder="Write it down…" value={draftBody} onChange={(e) => setDraftBody(e.target.value)} />
          </div>
          <div className="flex items-center justify-between">
            <p className="text-xs text-textgrey dark:text-slate-400" aria-live="polite">
              {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'All changes saved' : 'Edits save automatically'}
            </p>
            <Btn onClick={closeEditor}>Done</Btn>
          </div>
        </div>
      </Modal>

      <Modal open={confirmDeleteId !== null} onClose={() => setConfirmDeleteId(null)} title="Delete note?">
        <p className="text-sm">
          Delete “{notes.find((n) => n.id === confirmDeleteId)?.title ?? 'this note'}”? This cannot be undone.
        </p>
        <div className="mt-5 flex gap-2">
          <Btn variant="danger" className="flex-1" onClick={confirmDelete}><Trash2 size={16} /> Delete</Btn>
          <Btn variant="outline" className="flex-1" onClick={() => setConfirmDeleteId(null)}>Keep it</Btn>
        </div>
      </Modal>
    </div>
  )
}
