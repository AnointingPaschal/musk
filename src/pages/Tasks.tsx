import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { useModules } from '../lib/modules'
import type { ModuleTask } from '../lib/modules'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea } from '../components/ui'

const COLUMNS: { key: ModuleTask['status']; label: string }[] = [
  { key: 'todo', label: 'To do' },
  { key: 'doing', label: 'Doing' },
  { key: 'done', label: 'Done' },
]

function dueLabel(dueAt?: string): { label: string; urgent: boolean } | null {
  if (!dueAt) return null
  const due = new Date(dueAt)
  if (Number.isNaN(due.getTime())) return null
  const days = Math.ceil((due.getTime() - Date.now()) / 86400000)
  if (days < 0) return { label: `Overdue ${-days}d`, urgent: true }
  if (days === 0) return { label: 'Due today', urgent: true }
  if (days <= 3) return { label: `Due in ${days}d`, urgent: true }
  return { label: `Due ${due.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`, urgent: false }
}

export default function TasksPage() {
  const { state, pushToast } = useStore()
  const { tasks, addTask, moveTask, deleteTask } = useModules()
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [status, setStatus] = useState<ModuleTask['status']>('todo')

  const counts = useMemo(() => ({
    todo: tasks.filter((t) => t.status === 'todo').length,
    doing: tasks.filter((t) => t.status === 'doing').length,
    done: tasks.filter((t) => t.status === 'done').length,
  }), [tasks])

  const handleAdd = () => {
    if (!title.trim()) return
    addTask({
      title: description.trim() ? `${title.trim()} — ${description.trim()}` : title.trim(),
      status,
      dueAt: dueAt ? new Date(dueAt).toISOString() : undefined,
      assigneeId: assigneeId || undefined,
    })
    setModalOpen(false)
    setTitle('')
    setDescription('')
    setDueAt('')
    setAssigneeId('')
    setStatus('todo')
    pushToast({ title: 'Task added', body: `"${title.trim()}" is on your board.`, kind: 'success' })
  }

  const move = (task: ModuleTask, dir: -1 | 1) => {
    const order: ModuleTask['status'][] = ['todo', 'doing', 'done']
    const next = order[Math.min(2, Math.max(0, order.indexOf(task.status) + dir))]
    moveTask(task.id, next)
  }

  return (
    <div>
      <PageHeader
        title="Tasks"
        subtitle="Your personal board — move work from to-do to done."
        action={<Btn onClick={() => setModalOpen(true)}><Plus size={16} /> New task</Btn>}
      />
      <div className="mb-4 flex flex-wrap gap-2 text-sm text-textgrey dark:text-slate-400">
        <span><strong className="text-navy-900 dark:text-white">{counts.todo}</strong> to do</span>
        <span>·</span>
        <span><strong className="text-navy-900 dark:text-white">{counts.doing}</strong> doing</span>
        <span>·</span>
        <span><strong className="text-navy-900 dark:text-white">{counts.done}</strong> done</span>
        <span>·</span>
        <span>{tasks.length} total</span>
      </div>

      {tasks.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Plus size={28} />}
            title="No tasks yet"
            body="Add your first task and move it across the board as you work."
            action={<Btn onClick={() => setModalOpen(true)}><Plus size={16} /> New task</Btn>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {COLUMNS.map((col) => {
            const colTasks = tasks.filter((t) => t.status === col.key)
            return (
              <Card key={col.key} className="flex flex-col p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold">{col.label}</h2>
                  <Badge tone="slate">{colTasks.length}</Badge>
                </div>
                <div className="flex flex-1 flex-col gap-2">
                  {colTasks.length === 0 && (
                    <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-slate-400 dark:border-navy-700">Nothing here yet</p>
                  )}
                  {colTasks.map((task) => {
                    const assignee = task.assigneeId ? state.users.find((u) => u.id === task.assigneeId) : undefined
                    const due = dueLabel(task.dueAt)
                    return (
                      <div key={task.id} className="rounded-xl border border-border bg-mist p-3 dark:border-navy-700 dark:bg-navy-800">
                        <p className="text-sm font-semibold leading-snug">{task.title}</p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5">
                            {assignee ? <Avatar user={assignee} size={24} /> : <span className="text-xs text-slate-400">Unassigned</span>}
                            {due && <span className={`truncate text-xs font-semibold ${due.urgent ? 'text-rose-600 dark:text-rose-400' : 'text-textgrey dark:text-slate-400'}`}><CalendarDays size={12} className="mr-0.5 inline" />{due.label}</span>}
                          </div>
                          <div className="flex items-center gap-0.5">
                            <button onClick={() => move(task, -1)} disabled={task.status === 'todo'} aria-label={`Move ${task.title} back`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-navy-700"><ChevronLeft size={16} /></button>
                            <button onClick={() => move(task, 1)} disabled={task.status === 'done'} aria-label={`Move ${task.title} forward`} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-navy-700"><ChevronRight size={16} /></button>
                            <button onClick={() => { deleteTask(task.id); pushToast({ title: 'Task deleted', kind: 'info' }) }} aria-label={`Delete ${task.title}`} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"><Trash2 size={15} /></button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New task">
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="task-title">Task</Label>
            <Input id="task-title" placeholder="e.g. Write launch copy" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="task-desc">Details (optional)</Label>
            <Textarea id="task-desc" placeholder="Any extra context…" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="task-due">Due date</Label>
              <Input id="task-due" type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="task-status">Column</Label>
              <select id="task-status" value={status} onChange={(e) => setStatus(e.target.value as ModuleTask['status'])} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                {COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <Label htmlFor="task-assignee">Assignee</Label>
            <select id="task-assignee" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
              <option value="">Unassigned</option>
              {state.users.map((u) => <option key={u.id} value={u.id}>{u.displayName} (@{u.username})</option>)}
            </select>
          </div>
          <Btn onClick={handleAdd} disabled={!title.trim()}>Add task</Btn>
        </div>
      </Modal>
    </div>
  )
}
