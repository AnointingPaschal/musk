import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { nowIso, uid } from './utils'

/**
 * Demo dataset for the newer MUSK modules (groups, marketplace, jobs,
 * learning, files, notes, personal tasks). Same standing as the main store
 * seed: sample data derived from the existing seed users, persisted locally
 * under 'musk-modules-v1'. Audio rooms are NOT duplicated here — the main
 * store's liveRooms already cover them (see src/pages/Audio.tsx).
 */

export interface GroupDiscussion { id: string; groupId: string; authorId: string; text: string; createdAt: string }
export interface ModuleGroup {
  id: string; name: string; description: string; category: string
  memberIds: string[]; privacy: 'public' | 'private'; createdAt: string
  discussions: GroupDiscussion[]
}
export interface Listing {
  id: string; title: string; price: number; currency: string; category: string
  condition: 'New' | 'Like new' | 'Good' | 'Fair'; sellerId: string; description: string
  status: 'available' | 'sold'; createdAt: string
}
export interface Job {
  id: string; title: string; company: string; location: string
  type: 'Full-time' | 'Part-time' | 'Contract' | 'Remote'; salary: string; description: string
  posterId: string; applicants: string[]; savedBy: string[]; createdAt: string
}
export interface CourseLesson { id: string; title: string }
export interface Course {
  id: string; title: string; provider: string; lessons: CourseLesson[]; durationMin: number
  level: 'Beginner' | 'Intermediate' | 'Advanced'; enrolledIds: string[]
  completedLessonIds: string[]; progressPct: number; createdAt: string
}
export interface ModuleFile {
  id: string; name: string; sizeBytes: number; kind: string; ownerId: string; folder: string; createdAt: string
}
export interface ModuleNote { id: string; title: string; body: string; updatedAt: string }
export interface ModuleTask {
  id: string; title: string; status: 'todo' | 'doing' | 'done'
  dueAt?: string; projectId?: string; assigneeId?: string; createdAt: string
}

export interface ModulesState {
  groups: ModuleGroup[]
  listings: Listing[]
  jobs: Job[]
  courses: Course[]
  files: ModuleFile[]
  notes: ModuleNote[]
  tasks: ModuleTask[]
}

const STORAGE_KEY = 'musk-modules-v1'
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString()
const daysAhead = (n: number) => new Date(Date.now() + n * 86400000).toISOString()

function lessons(prefix: string, titles: string[]): CourseLesson[] {
  return titles.map((t, i) => ({ id: `${prefix}-l${i + 1}`, title: t }))
}

function buildSeed(): ModulesState {
  return {
    groups: [
      { id: 'mod-group-1', name: 'Lisbon Light Walkers', description: 'Photographers chasing golden hour together — weekly prompts, honest critique, no gear snobbery.', category: 'Photography', memberIds: ['u-maya', 'u-demo', 'u-leo'], privacy: 'public', createdAt: daysAgo(120), discussions: [
        { id: 'gd1', groupId: 'mod-group-1', authorId: 'u-maya', text: 'This week’s prompt: shoot the same street at dawn and at dusk. Compare the light.', createdAt: daysAgo(2) },
        { id: 'gd2', groupId: 'mod-group-1', authorId: 'u-leo', text: 'Dawn wins for me — the city is empty and the shadows are long.', createdAt: daysAgo(1) },
      ] },
      { id: 'mod-group-2', name: 'Indie Builders Circle', description: 'Founders shipping small products and sharing numbers honestly.', category: 'Startups', memberIds: ['u-ken', 'u-demo', 'u-ana'], privacy: 'public', createdAt: daysAgo(90), discussions: [
        { id: 'gd3', groupId: 'mod-group-2', authorId: 'u-ken', text: 'Demo night is Thursday — five minutes each, numbers welcome.', createdAt: daysAgo(3) },
      ] },
      { id: 'mod-group-3', name: 'Design Tokens Lab', description: 'Naming, theming and shipping design tokens that teams actually use.', category: 'Design', memberIds: ['u-demo', 'u-maya', 'u-ken', 'u-sara'], privacy: 'public', createdAt: daysAgo(75), discussions: [
        { id: 'gd4', groupId: 'mod-group-3', authorId: 'u-demo', text: 'Ship the boring tokens first — the fancy ones can wait until someone needs them.', createdAt: daysAgo(4) },
      ] },
      { id: 'mod-group-4', name: 'Morning Runners', description: 'Early runs, route ideas and the occasional 10k rematch.', category: 'Fitness', memberIds: ['u-sara', 'u-demo', 'u-leo'], privacy: 'public', createdAt: daysAgo(60), discussions: [] },
      { id: 'mod-group-5', name: 'AI Builders', description: 'Small models, long chats, and what actually works in production.', category: 'Technology', memberIds: ['u-ana', 'u-ken', 'u-demo'], privacy: 'private', createdAt: daysAgo(30), discussions: [
        { id: 'gd5', groupId: 'mod-group-5', authorId: 'u-ana', text: 'Give the model the whole thread, not just the last message — the summary gets dramatically better.', createdAt: daysAgo(1) },
      ] },
    ],
    listings: [
      { id: 'mod-list-1', title: 'Sony A7 III camera body', price: 1450, currency: 'USD', category: 'Electronics', condition: 'Like new', sellerId: 'u-maya', description: 'Barely used, 12k shutter count. Includes two batteries and the original box.', status: 'available', createdAt: daysAgo(3) },
      { id: 'mod-list-2', title: 'Herman Miller Aeron chair', price: 620, currency: 'USD', category: 'Furniture', condition: 'Good', sellerId: 'u-ken', description: 'Size B, fully adjustable. A few scuffs on the armrests, otherwise solid.', status: 'available', createdAt: daysAgo(5) },
      { id: 'mod-list-3', title: 'Keychron K8 mechanical keyboard', price: 85, currency: 'USD', category: 'Electronics', condition: 'Like new', sellerId: 'u-leo', description: 'Hot-swappable, brown switches, RGB. Selling because I switched to a smaller board.', status: 'available', createdAt: daysAgo(2) },
      { id: 'mod-list-4', title: 'Lisbon photo prints — set of 3', price: 45, currency: 'USD', category: 'Art', condition: 'New', sellerId: 'u-maya', description: 'Three A4 fine-art prints from the golden-hour series, signed on the back.', status: 'available', createdAt: daysAgo(6) },
      { id: 'mod-list-5', title: 'MacBook Pro 14" (M3, 16GB, 512GB)', price: 1800, currency: 'USD', category: 'Electronics', condition: 'Good', sellerId: 'u-nova', description: 'One year old, battery health 94%. Charger included, no dents or scratches.', status: 'available', createdAt: daysAgo(1) },
    ],
    jobs: [
      { id: 'mod-job-1', title: 'Senior Product Designer', company: 'Nova Labs', location: 'Remote', type: 'Remote', salary: '$90k – $120k', description: 'Own the design system and the core product experience for Nova Boards. You will work directly with founders and ship weekly.', posterId: 'u-nova', applicants: ['u-sara'], savedBy: ['u-demo'], createdAt: daysAgo(4) },
      { id: 'mod-job-2', title: 'Frontend Engineer (React)', company: 'Northwind Studio', location: 'Lagos, NG', type: 'Full-time', salary: '$60k – $80k', description: 'Build polished, accessible React interfaces for client products. Strong TypeScript and a good eye for detail required.', posterId: 'u-ken', applicants: [], savedBy: [], createdAt: daysAgo(6) },
      { id: 'mod-job-3', title: 'Content Writer', company: 'MUSK', location: 'Remote', type: 'Part-time', salary: '$25 / hour', description: 'Write clear help guides and product notes for new MUSK features. 10–15 hours a week, flexible schedule.', posterId: 'u-demo', applicants: ['u-ana'], savedBy: [], createdAt: daysAgo(2) },
      { id: 'mod-job-4', title: 'Community Manager', company: 'Light Chasers', location: 'Remote', type: 'Contract', salary: '$3,000 / month', description: 'Run the weekly photo prompt, keep critiques kind and specific, and grow the community to 5,000 members.', posterId: 'u-maya', applicants: [], savedBy: ['u-demo'], createdAt: daysAgo(8) },
      { id: 'mod-job-5', title: 'iOS Engineer', company: 'Nova Labs', location: 'Remote', type: 'Full-time', salary: '$80k – $110k', description: 'Ship the Nova Boards iOS app with SwiftUI. Experience with offline sync is a plus.', posterId: 'u-nova', applicants: ['u-leo'], savedBy: [], createdAt: daysAgo(3) },
    ],
    courses: [
      { id: 'mod-course-1', title: 'Design Systems in Practice', provider: 'Nova Labs', lessons: lessons('mod-course-1', ['Why systems fail', 'Naming tokens', 'Colour and type scales', 'Components that survive', 'Documenting decisions', 'Adoption over perfection']), durationMin: 320, level: 'Intermediate', enrolledIds: ['u-demo'], completedLessonIds: ['mod-course-1-l1', 'mod-course-1-l2'], progressPct: 33, createdAt: daysAgo(40) },
      { id: 'mod-course-2', title: 'Photography: Chasing Light', provider: 'Maya Chen', lessons: lessons('mod-course-2', ['Reading golden hour', 'The 28 tram route', 'Shooting without a plan', 'Editing for warmth']), durationMin: 180, level: 'Beginner', enrolledIds: [], completedLessonIds: [], progressPct: 0, createdAt: daysAgo(25) },
      { id: 'mod-course-3', title: 'Ship Your First Product', provider: 'Ken Okafor', lessons: lessons('mod-course-3', ['Pick a painful problem', 'Scope to one week', 'Pricing without fear', 'Launch day checklist', 'What the numbers say']), durationMin: 240, level: 'Intermediate', enrolledIds: ['u-demo', 'u-ken'], completedLessonIds: ['mod-course-3-l1'], progressPct: 20, createdAt: daysAgo(20) },
      { id: 'mod-course-4', title: 'AI for Everyday Work', provider: 'Ana Petrova', lessons: lessons('mod-course-4', ['Prompts that work', 'Summarising long threads', 'Checking the output']), durationMin: 120, level: 'Beginner', enrolledIds: [], completedLessonIds: [], progressPct: 0, createdAt: daysAgo(10) },
    ],
    files: [
      { id: 'mod-file-1', name: 'brand-tokens-v3.fig', sizeBytes: 2516582, kind: 'Design', ownerId: 'u-demo', folder: 'Design', createdAt: daysAgo(1) },
      { id: 'mod-file-2', name: 'lisbon-shoot-notes.pdf', sizeBytes: 312000, kind: 'Document', ownerId: 'u-maya', folder: 'Photography', createdAt: daysAgo(4) },
      { id: 'mod-file-3', name: 'launch-plan-2026.docx', sizeBytes: 184320, kind: 'Document', ownerId: 'u-ken', folder: 'Work', createdAt: daysAgo(2) },
      { id: 'mod-file-4', name: 'midnight-static-demo.mp3', sizeBytes: 5242880, kind: 'Audio', ownerId: 'u-leo', folder: 'Music', createdAt: daysAgo(2) },
      { id: 'mod-file-5', name: 'q4-budget.xlsx', sizeBytes: 96256, kind: 'Spreadsheet', ownerId: 'u-nova', folder: 'Work', createdAt: daysAgo(7) },
    ],
    notes: [
      { id: 'mod-note-1', title: 'Lisbon field guide follow-up', body: 'Best spots for blue hour, not just golden hour. Check the miradouros after sunset — the city lights come on fast.', updatedAt: daysAgo(1) },
      { id: 'mod-note-2', title: 'Design systems talk outline', body: 'Tokens, naming, and the boring parts that actually matter. Open with: the best system is the one your team uses.', updatedAt: daysAgo(2) },
      { id: 'mod-note-3', title: 'Demo night checklist', body: 'Five builders, five minutes each. Confirm the live room, test screen share, remind everyone to bring numbers.', updatedAt: daysAgo(3) },
      { id: 'mod-note-4', title: 'Running plan', body: '8k on Tuesday, intervals Thursday, long slow run Sunday. Rematch with Sara on the 10k next month.', updatedAt: daysAgo(5) },
    ],
    tasks: [
      { id: 'mod-task-1', title: 'Audit current pages', status: 'done', dueAt: daysAgo(1), assigneeId: 'u-sara', createdAt: daysAgo(6) },
      { id: 'mod-task-2', title: 'New hero exploration', status: 'doing', dueAt: daysAhead(2), assigneeId: 'u-maya', createdAt: daysAgo(4) },
      { id: 'mod-task-3', title: 'Write launch copy', status: 'todo', dueAt: daysAhead(4), assigneeId: 'u-ken', createdAt: daysAgo(3) },
      { id: 'mod-task-4', title: 'Review Lisbon prints for the shop', status: 'todo', dueAt: daysAhead(1), assigneeId: 'u-demo', createdAt: daysAgo(2) },
      { id: 'mod-task-5', title: 'Fix mobile nav prototype', status: 'doing', dueAt: daysAhead(3), assigneeId: 'u-demo', createdAt: daysAgo(1) },
    ],
  }
}

function loadState(): ModulesState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ModulesState>
      const seed = buildSeed()
      if (Array.isArray(parsed.groups) && Array.isArray(parsed.listings) && Array.isArray(parsed.jobs)) {
        return { ...seed, ...parsed } as ModulesState
      }
    }
  } catch { /* corrupted storage — fall through to seed */ }
  return buildSeed()
}

export interface ModulesApi extends ModulesState {
  addGroup: (name: string, description: string, category: string, privacy: 'public' | 'private', creatorId: string) => string
  joinGroup: (id: string, userId: string) => void
  leaveGroup: (id: string, userId: string) => void
  deleteGroup: (id: string) => void
  addGroupPost: (groupId: string, authorId: string, text: string) => void
  addListing: (l: Omit<Listing, 'id' | 'status' | 'createdAt'>) => string
  markListingSold: (id: string) => void
  deleteListing: (id: string) => void
  addJob: (j: Omit<Job, 'id' | 'applicants' | 'savedBy' | 'createdAt'>) => string
  applyJob: (id: string, userId: string) => void
  toggleSaveJob: (id: string, userId: string) => void
  deleteJob: (id: string) => void
  enrollCourse: (id: string, userId: string) => void
  unenrollCourse: (id: string, userId: string) => void
  toggleLesson: (courseId: string, lessonId: string) => void
  addFile: (f: Omit<ModuleFile, 'id' | 'createdAt'>) => string
  deleteFile: (id: string) => void
  addNote: (title: string, body: string) => string
  updateNote: (id: string, patch: Partial<Pick<ModuleNote, 'title' | 'body'>>) => void
  deleteNote: (id: string) => void
  addTask: (t: Omit<ModuleTask, 'id' | 'createdAt'>) => string
  moveTask: (id: string, status: ModuleTask['status']) => void
  deleteTask: (id: string) => void
  resetModules: () => void
}

const ModulesCtx = createContext<ModulesApi | null>(null)

export function useModules(): ModulesApi {
  const ctx = useContext(ModulesCtx)
  if (!ctx) throw new Error('useModules must be used inside <ModulesProvider>')
  return ctx
}

export function ModulesProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ModulesState>(loadState)

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) } catch { /* storage unavailable */ }
  }, [state])

  const update = useCallback((fn: (s: ModulesState) => ModulesState) => setState((prev) => fn(prev)), [])

  const api: ModulesApi = {
    ...state,
    addGroup: (name, description, category, privacy, creatorId) => {
      const id = uid()
      update((s) => ({ ...s, groups: [{ id, name, description, category, memberIds: [creatorId], privacy, createdAt: nowIso(), discussions: [] }, ...s.groups] }))
      return id
    },
    joinGroup: (id, userId) => update((s) => ({ ...s, groups: s.groups.map((g) => (g.id === id && !g.memberIds.includes(userId) ? { ...g, memberIds: [...g.memberIds, userId] } : g)) })),
    leaveGroup: (id, userId) => update((s) => ({ ...s, groups: s.groups.map((g) => (g.id === id ? { ...g, memberIds: g.memberIds.filter((m) => m !== userId) } : g)) })),
    deleteGroup: (id) => update((s) => ({ ...s, groups: s.groups.filter((g) => g.id !== id) })),
    addGroupPost: (groupId, authorId, text) => update((s) => ({ ...s, groups: s.groups.map((g) => (g.id === groupId ? { ...g, discussions: [...g.discussions, { id: uid(), groupId, authorId, text, createdAt: nowIso() }] } : g)) })),
    addListing: (l) => {
      const id = uid()
      update((s) => ({ ...s, listings: [{ ...l, id, status: 'available', createdAt: nowIso() }, ...s.listings] }))
      return id
    },
    markListingSold: (id) => update((s) => ({ ...s, listings: s.listings.map((l) => (l.id === id ? { ...l, status: 'sold' } : l)) })),
    deleteListing: (id) => update((s) => ({ ...s, listings: s.listings.filter((l) => l.id !== id) })),
    addJob: (j) => {
      const id = uid()
      update((s) => ({ ...s, jobs: [{ ...j, id, applicants: [], savedBy: [], createdAt: nowIso() }, ...s.jobs] }))
      return id
    },
    applyJob: (id, userId) => update((s) => ({ ...s, jobs: s.jobs.map((j) => (j.id === id && !j.applicants.includes(userId) ? { ...j, applicants: [...j.applicants, userId] } : j)) })),
    toggleSaveJob: (id, userId) => update((s) => ({ ...s, jobs: s.jobs.map((j) => (j.id === id ? { ...j, savedBy: j.savedBy.includes(userId) ? j.savedBy.filter((x) => x !== userId) : [...j.savedBy, userId] } : j)) })),
    deleteJob: (id) => update((s) => ({ ...s, jobs: s.jobs.filter((j) => j.id !== id) })),
    enrollCourse: (id, userId) => update((s) => ({ ...s, courses: s.courses.map((c) => (c.id === id && !c.enrolledIds.includes(userId) ? { ...c, enrolledIds: [...c.enrolledIds, userId] } : c)) })),
    unenrollCourse: (id, userId) => update((s) => ({ ...s, courses: s.courses.map((c) => (c.id === id ? { ...c, enrolledIds: c.enrolledIds.filter((x) => x !== userId) } : c)) })),
    toggleLesson: (courseId, lessonId) => update((s) => ({
      ...s,
      courses: s.courses.map((c) => {
        if (c.id !== courseId) return c
        const done = c.completedLessonIds.includes(lessonId)
        const completed = done ? c.completedLessonIds.filter((x) => x !== lessonId) : [...c.completedLessonIds, lessonId]
        return { ...c, completedLessonIds: completed, progressPct: Math.round((completed.length / Math.max(1, c.lessons.length)) * 100) }
      }),
    })),
    addFile: (f) => {
      const id = uid()
      update((s) => ({ ...s, files: [{ ...f, id, createdAt: nowIso() }, ...s.files] }))
      return id
    },
    deleteFile: (id) => update((s) => ({ ...s, files: s.files.filter((f) => f.id !== id) })),
    addNote: (title, body) => {
      const id = uid()
      update((s) => ({ ...s, notes: [{ id, title, body, updatedAt: nowIso() }, ...s.notes] }))
      return id
    },
    updateNote: (id, patch) => update((s) => ({ ...s, notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: nowIso() } : n)) })),
    deleteNote: (id) => update((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) })),
    addTask: (t) => {
      const id = uid()
      update((s) => ({ ...s, tasks: [{ ...t, id, createdAt: nowIso() }, ...s.tasks] }))
      return id
    },
    moveTask: (id, status) => update((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, status } : t)) })),
    deleteTask: (id) => update((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) })),
    resetModules: () => setState(buildSeed()),
  }

  return <ModulesCtx.Provider value={api}>{children}</ModulesCtx.Provider>
}
