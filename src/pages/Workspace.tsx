import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, FileText, FolderKanban, Plus, Trash2, Upload, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea } from '../components/ui'
import type { Project, TaskItem } from '../lib/types'

const COLUMNS: { key: TaskItem['status']; label: string }[] = [
  { key: 'todo', label: 'To do' },
  { key: 'doing', label: 'Doing' },
  { key: 'done', label: 'Done' },
]

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function typeFromName(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return 'Image'
  if (['pdf'].includes(ext)) return 'PDF'
  if (['doc', 'docx', 'txt', 'md'].includes(ext)) return 'Document'
  if (['xls', 'xlsx', 'csv'].includes(ext)) return 'Spreadsheet'
  if (['mp4', 'mov', 'webm'].includes(ext)) return 'Video'
  if (['mp3', 'wav'].includes(ext)) return 'Audio'
  if (['zip', 'rar'].includes(ext)) return 'Archive'
  return ext ? ext.toUpperCase() : 'File'
}

export default function WorkspacePage() {
  const { state, me, createTeam, createProject, addTask, moveTask, deleteTask, addFile, updateProjectNotes, pushToast } = useStore()

  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(state.teams[0]?.id ?? null)
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [teamModalOpen, setTeamModalOpen] = useState(false)
  const [projectModalOpen, setProjectModalOpen] = useState(false)
  const [teamName, setTeamName] = useState('')
  const [teamDesc, setTeamDesc] = useState('')
  const [projectName, setProjectName] = useState('')
  const [projectDesc, setProjectDesc] = useState('')
  const [newTaskTitles, setNewTaskTitles] = useState<Record<string, string>>({})
  const [detailTask, setDetailTask] = useState<TaskItem | null>(null)
  const [detailAssignee, setDetailAssignee] = useState('')
  const [detailStatus, setDetailStatus] = useState<TaskItem['status']>('todo')
  const [notesDraft, setNotesDraft] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  // When a task is recreated to change its assignee, the new copy starts as
  // 'todo'; this carries the status it must be moved back to once it exists.
  const pendingMoveRef = useRef<{ projectId: string; title: string; assigneeId: string; status: TaskItem['status'] } | null>(null)

  const selectedTeam = state.teams.find((t) => t.id === selectedTeamId) ?? state.teams[0] ?? null
  const teamProjects = useMemo(
    () => (selectedTeam ? state.projects.filter((p) => p.teamId === selectedTeam.id) : []),
    [state.projects, selectedTeam],
  )
  const selectedProject: Project | undefined =
    teamProjects.find((p) => p.id === selectedProjectId) ?? teamProjects[0]
  const teamFiles = selectedTeam ? state.files.filter((f) => f.teamId === selectedTeam.id) : []
  const teamMembers = selectedTeam ? selectedTeam.memberIds.map((id) => state.users.find((u) => u.id === id)).filter((u): u is NonNullable<typeof u> => Boolean(u)) : []

  useEffect(() => {
    if (selectedTeam && !state.teams.some((t) => t.id === selectedTeamId)) setSelectedTeamId(selectedTeam.id)
  }, [state.teams, selectedTeamId, selectedTeam])

  useEffect(() => {
    setNotesDraft(selectedProject?.notes ?? '')
  }, [selectedProject?.id, selectedProject?.notes])

  useEffect(() => {
    const pending = pendingMoveRef.current
    if (!pending) return
    if (pending.status === 'todo') { pendingMoveRef.current = null; return }
    const project = state.projects.find((p) => p.id === pending.projectId)
    const created = project?.tasks.find(
      (t) => t.title === pending.title && (t.assigneeId ?? '') === pending.assigneeId && t.status === 'todo',
    )
    if (created) {
      pendingMoveRef.current = null
      moveTask(pending.projectId, created.id, pending.status)
    }
  }, [state.projects, moveTask])

  if (!state.featureFlags.workspace) {
    return (
      <div>
        <PageHeader title="Workspace" subtitle="Teams, projects and shared work." />
        <Card>
          <EmptyState
            icon={<FolderKanban size={28} />}
            title="Workspace is currently unavailable"
            body="Team workspaces are turned off for now. Check back soon to plan projects together."
          />
        </Card>
      </div>
    )
  }

  const pickTeam = (teamId: string) => {
    setSelectedTeamId(teamId)
    setSelectedProjectId(null)
    setDetailTask(null)
  }

  const handleCreateTeam = () => {
    if (!teamName.trim()) return
    const id = createTeam(teamName.trim(), teamDesc.trim())
    setTeamModalOpen(false)
    setTeamName('')
    setTeamDesc('')
    setSelectedTeamId(id)
    setSelectedProjectId(null)
    pushToast({ title: 'Team created', body: `${teamName.trim()} is ready — add a project to get started.`, kind: 'success' })
  }

  const handleCreateProject = () => {
    if (!selectedTeam || !projectName.trim()) return
    const id = createProject(selectedTeam.id, projectName.trim(), projectDesc.trim())
    setProjectModalOpen(false)
    setProjectName('')
    setProjectDesc('')
    setSelectedProjectId(id)
    pushToast({ title: 'Project created', body: `${projectName.trim()} is ready for tasks.`, kind: 'success' })
  }

  const handleAddTask = (status: TaskItem['status']) => {
    if (!selectedProject) return
    const title = (newTaskTitles[status] ?? '').trim()
    if (!title) return
    addTask(selectedProject.id, title, me?.id)
    setNewTaskTitles((prev) => ({ ...prev, [status]: '' }))
  }

  const openDetail = (task: TaskItem) => {
    setDetailTask(task)
    setDetailAssignee(task.assigneeId ?? '')
    setDetailStatus(task.status)
  }

  const saveDetail = () => {
    if (!selectedProject || !detailTask) return
    // The store has no direct assignee update: when the assignee changed,
    // recreate the task with the new assignee and restore its status via
    // pendingMoveRef (applied once the new task exists in state).
    if ((detailTask.assigneeId ?? '') !== detailAssignee) {
      pendingMoveRef.current = { projectId: selectedProject.id, title: detailTask.title, assigneeId: detailAssignee, status: detailStatus }
      deleteTask(selectedProject.id, detailTask.id)
      addTask(selectedProject.id, detailTask.title, detailAssignee || undefined)
    } else {
      moveTask(selectedProject.id, detailTask.id, detailStatus)
    }
    setDetailTask(null)
    pushToast({ title: 'Task updated', kind: 'success' })
  }

  const deleteDetailTask = () => {
    if (!selectedProject || !detailTask) return
    deleteTask(selectedProject.id, detailTask.id)
    setDetailTask(null)
    pushToast({ title: 'Task deleted', kind: 'success' })
  }

  const handleFiles = (files: FileList | null) => {
    if (!selectedTeam || !files) return
    Array.from(files).forEach((file) => {
      addFile(selectedTeam.id, file.name, formatSize(file.size), typeFromName(file.name))
    })
    pushToast({ title: files.length === 1 ? 'File uploaded' : `${files.length} files uploaded`, body: 'Shared with everyone on this team.', kind: 'success' })
  }

  const saveNotes = () => {
    if (!selectedProject) return
    updateProjectNotes(selectedProject.id, notesDraft)
    pushToast({ title: 'Notes saved', kind: 'success' })
  }

  const move = (task: TaskItem, dir: -1 | 1) => {
    if (!selectedProject) return
    const order: TaskItem['status'][] = ['todo', 'doing', 'done']
    const next = order[Math.min(2, Math.max(0, order.indexOf(task.status) + dir))]
    moveTask(selectedProject.id, task.id, next)
  }

  return (
    <div>
      <PageHeader
        title="Workspace"
        subtitle="Plan projects, track tasks and share files with your team."
        action={<Btn onClick={() => setTeamModalOpen(true)}><Plus size={16} /> New team</Btn>}
      />

      {state.teams.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users size={28} />}
            title="No teams yet"
            body="Create your first team to start planning projects and working together."
            action={<Btn onClick={() => setTeamModalOpen(true)}><Plus size={16} /> Create a team</Btn>}
          />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
          {/* Teams sidebar */}
          <Card className="h-fit p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Your teams</h2>
            <div className="flex flex-col gap-2">
              {state.teams.map((team) => (
                <button
                  key={team.id}
                  onClick={() => pickTeam(team.id)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    selectedTeam?.id === team.id
                      ? 'bg-violet/10 text-violet dark:text-cyanx'
                      : 'hover:bg-slate-100 dark:hover:bg-navy-800'
                  }`}
                  aria-pressed={selectedTeam?.id === team.id}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ background: team.color }}>
                    {team.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{team.name}</span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{team.memberIds.length} members</span>
                  </span>
                </button>
              ))}
            </div>
            <Btn variant="outline" className="mt-4 w-full" onClick={() => setTeamModalOpen(true)}>
              <Plus size={16} /> New team
            </Btn>

            {selectedTeam && (
              <div className="mt-5 border-t border-slate-200/80 pt-4 dark:border-navy-700/60">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Members</h3>
                <div className="flex flex-wrap gap-2">
                  {teamMembers.map((u) => (
                    <Avatar key={u.id} user={u} size={32} showOnline />
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{selectedTeam.description || 'No description yet.'}</p>
              </div>
            )}
          </Card>

          {/* Project area */}
          <div>
            {!selectedTeam ? (
              <Card><EmptyState icon={<Users size={28} />} title="Pick a team" body="Choose a team on the left to see its projects." /></Card>
            ) : (
              <>
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  {teamProjects.map((p) => (
                    <Btn
                      key={p.id}
                      variant={selectedProject?.id === p.id ? 'primary' : 'outline'}
                      onClick={() => setSelectedProjectId(p.id)}
                    >
                      {p.name}
                    </Btn>
                  ))}
                  <Btn variant="ghost" onClick={() => setProjectModalOpen(true)}>
                    <Plus size={16} /> New project
                  </Btn>
                </div>

                {!selectedProject ? (
                  <Card>
                    <EmptyState
                      icon={<FolderKanban size={28} />}
                      title="No projects yet"
                      body={`Create the first project for ${selectedTeam.name} to start tracking tasks.`}
                      action={<Btn onClick={() => setProjectModalOpen(true)}><Plus size={16} /> Create a project</Btn>}
                    />
                  </Card>
                ) : (
                  <>
                    <div className="mb-4">
                      <h2 className="font-display text-lg font-bold">{selectedProject.name}</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">{selectedProject.description || 'No description.'}</p>
                    </div>

                    {/* Kanban board */}
                    <div className="grid gap-4 md:grid-cols-3">
                      {COLUMNS.map((col) => {
                        const tasks = selectedProject.tasks.filter((t) => t.status === col.key)
                        return (
                          <Card key={col.key} className="flex flex-col p-4">
                            <div className="mb-3 flex items-center justify-between">
                              <h3 className="text-sm font-bold">{col.label}</h3>
                              <Badge tone="slate">{tasks.length}</Badge>
                            </div>
                            <div className="flex flex-1 flex-col gap-2">
                              {tasks.length === 0 && (
                                <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-center text-xs text-slate-400 dark:border-navy-600">
                                  Nothing here yet
                                </p>
                              )}
                              {tasks.map((task) => {
                                const assignee = task.assigneeId ? state.users.find((u) => u.id === task.assigneeId) : undefined
                                return (
                                  <div key={task.id} className="rounded-xl border border-slate-200/80 bg-slate-50 p-3 dark:border-navy-700/60 dark:bg-navy-800">
                                    <button onClick={() => openDetail(task)} className="w-full text-left" aria-label={`Open task ${task.title}`}>
                                      <p className="text-sm font-semibold leading-snug">{task.title}</p>
                                    </button>
                                    <div className="mt-2 flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1.5">
                                        {assignee ? <Avatar user={assignee} size={24} /> : <span className="text-xs text-slate-400">Unassigned</span>}
                                        {task.due && <span className="text-xs text-slate-500 dark:text-slate-400">{task.due}</span>}
                                      </div>
                                      <div className="flex items-center gap-0.5">
                                        <button
                                          onClick={() => move(task, -1)}
                                          disabled={task.status === 'todo'}
                                          aria-label={`Move ${task.title} back`}
                                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-navy-700"
                                        >
                                          <ChevronLeft size={16} />
                                        </button>
                                        <button
                                          onClick={() => move(task, 1)}
                                          disabled={task.status === 'done'}
                                          aria-label={`Move ${task.title} forward`}
                                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-navy-700"
                                        >
                                          <ChevronRight size={16} />
                                        </button>
                                        <button
                                          onClick={() => { if (selectedProject) { deleteTask(selectedProject.id, task.id); pushToast({ title: 'Task deleted', kind: 'success' }) } }}
                                          aria-label={`Delete ${task.title}`}
                                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-500/10"
                                        >
                                          <Trash2 size={15} />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                            <div className="mt-3 flex gap-2">
                              <Input
                                aria-label={`Add a task to ${col.label}`}
                                placeholder="Add a task…"
                                value={newTaskTitles[col.key] ?? ''}
                                onChange={(e) => setNewTaskTitles((prev) => ({ ...prev, [col.key]: e.target.value }))}
                                onKeyDown={(e) => { if (e.key === 'Enter') handleAddTask(col.key) }}
                              />
                              <Btn aria-label={`Add task to ${col.label}`} onClick={() => handleAddTask(col.key)} disabled={!(newTaskTitles[col.key] ?? '').trim()}>
                                <Plus size={16} />
                              </Btn>
                            </div>
                          </Card>
                        )
                      })}
                    </div>

                    {/* Notes + files */}
                    <div className="mt-5 grid gap-4 lg:grid-cols-2">
                      <Card className="p-5">
                        <h3 className="font-display text-base font-bold">Collaboration notes</h3>
                        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Shared notes for {selectedProject.name} — everyone on the team can read them.</p>
                        <Textarea
                          aria-label="Project notes"
                          className="mt-3 min-h-[120px]"
                          placeholder="Decisions, links, next steps…"
                          value={notesDraft}
                          onChange={(e) => setNotesDraft(e.target.value)}
                        />
                        <Btn className="mt-3" onClick={saveNotes}>Save notes</Btn>
                      </Card>

                      <Card className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-display text-base font-bold">Shared files</h3>
                            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Files shared with {selectedTeam.name}.</p>
                          </div>
                          <Btn variant="outline" onClick={() => fileInputRef.current?.click()}>
                            <Upload size={16} /> Upload
                          </Btn>
                          <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            className="hidden"
                            aria-label="Upload files"
                            onChange={(e) => { handleFiles(e.target.files); e.target.value = '' }}
                          />
                        </div>
                        {teamFiles.length === 0 ? (
                          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No files shared yet. Upload the first one.</p>
                        ) : (
                          <ul className="mt-3 flex flex-col gap-2">
                            {teamFiles.map((file) => {
                              const uploader = state.users.find((u) => u.id === file.uploadedBy)
                              return (
                                <li key={file.id} className="flex items-center gap-3 rounded-xl border border-slate-200/80 px-3 py-2.5 dark:border-navy-700/60">
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet/10 text-violet dark:text-cyanx">
                                    <FileText size={18} />
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm font-semibold">{file.name}</p>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                      {file.type} · {file.size} · {uploader?.displayName ?? 'Someone'} · {timeAgo(file.createdAt)}
                                    </p>
                                  </div>
                                </li>
                              )
                            })}
                          </ul>
                        )}
                      </Card>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* New team modal */}
      <Modal open={teamModalOpen} onClose={() => setTeamModalOpen(false)} title="New team">
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="team-name">Team name</Label>
            <Input id="team-name" placeholder="e.g. Design crew" value={teamName} onChange={(e) => setTeamName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="team-desc">Description</Label>
            <Textarea id="team-desc" placeholder="What does this team work on?" value={teamDesc} onChange={(e) => setTeamDesc(e.target.value)} />
          </div>
          <Btn onClick={handleCreateTeam} disabled={!teamName.trim()}>Create team</Btn>
        </div>
      </Modal>

      {/* New project modal */}
      <Modal open={projectModalOpen} onClose={() => setProjectModalOpen(false)} title="New project">
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="project-name">Project name</Label>
            <Input id="project-name" placeholder="e.g. Website relaunch" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="project-desc">Description</Label>
            <Textarea id="project-desc" placeholder="What are we building?" value={projectDesc} onChange={(e) => setProjectDesc(e.target.value)} />
          </div>
          <Btn onClick={handleCreateProject} disabled={!projectName.trim()}>Create project</Btn>
        </div>
      </Modal>

      {/* Task detail modal */}
      <Modal open={detailTask !== null} onClose={() => setDetailTask(null)} title="Task details">
        {detailTask && (
          <div className="flex flex-col gap-4">
            <div>
              <Label>Title</Label>
              <p className="text-sm font-semibold">{detailTask.title}</p>
            </div>
            <div>
              <Label htmlFor="task-assignee">Assignee</Label>
              <select
                id="task-assignee"
                value={detailAssignee}
                onChange={(e) => setDetailAssignee(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800"
              >
                <option value="">Unassigned</option>
                {teamMembers.map((u) => (
                  <option key={u.id} value={u.id}>{u.displayName} (@{u.username})</option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="task-status">Status</Label>
              <select
                id="task-status"
                value={detailStatus}
                onChange={(e) => setDetailStatus(e.target.value as TaskItem['status'])}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm dark:border-navy-600 dark:bg-navy-800"
              >
                {COLUMNS.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Changing the assignee here updates who the task is shown with; changing the status moves it on the board.
            </p>
            <div className="flex gap-2">
              <Btn className="flex-1" onClick={saveDetail}>Save changes</Btn>
              <Btn variant="danger" onClick={deleteDetailTask}><Trash2 size={16} /> Delete</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
