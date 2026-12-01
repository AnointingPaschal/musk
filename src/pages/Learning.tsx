import { useMemo, useState } from 'react'
import { BookOpen, CheckCircle2, Clock, GraduationCap } from 'lucide-react'
import { useStore } from '../lib/store'
import { useModules } from '../lib/modules'
import type { Course } from '../lib/modules'
import { Badge, Btn, Card, EmptyState, PageHeader } from '../components/ui'

const LEVELS: Course['level'][] = ['Beginner', 'Intermediate', 'Advanced']

export default function LearningPage() {
  const { me, pushToast } = useStore()
  const { courses, enrollCourse, unenrollCourse, toggleLesson } = useModules()
  const [level, setLevel] = useState('All')
  const [tab, setTab] = useState<'all' | 'mine'>('all')
  const [openCourseId, setOpenCourseId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    return courses.filter((c) => {
      if (level !== 'All' && c.level !== level) return false
      if (tab === 'mine' && !(me && c.enrolledIds.includes(me.id))) return false
      return true
    })
  }, [courses, level, tab, me])
  const enroll = (c: Course) => {
    if (!me) return
    enrollCourse(c.id, me.id)
    pushToast({ title: 'Enrolled', body: `You are now learning "${c.title}".`, kind: 'success' })
  }
  const unenroll = (c: Course) => {
    if (!me) return
    unenrollCourse(c.id, me.id)
    pushToast({ title: 'Unenrolled', body: `You left "${c.title}". Your lesson progress is kept if you rejoin.`, kind: 'info' })
  }

  return (
    <div>
      <PageHeader title="Learning" subtitle="Short courses from people on MUSK — enrol, work through the lessons, keep your progress." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-border bg-white p-1 dark:border-navy-700 dark:bg-navy-900" role="tablist" aria-label="Courses">
          {([
            { key: 'all', label: 'All courses' },
            { key: 'mine', label: 'My learning' },
          ] as const).map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${tab === t.key ? 'bg-navy-900 text-white dark:bg-royal' : 'text-slate-600 dark:text-slate-300'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <select aria-label="Filter by level" value={level} onChange={(e) => setLevel(e.target.value)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          <option value="All">All levels</option>
          {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<GraduationCap size={28} />}
            title={tab === 'mine' ? 'You are not enrolled in any courses yet' : 'No courses at this level'}
            body={tab === 'mine' ? 'Browse all courses and enrol in one to start learning.' : 'Try a different level filter.'}
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filtered.map((c) => {
            const enrolled = me ? c.enrolledIds.includes(me.id) : false
            return (
              <Card key={c.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-lightblue text-royal dark:bg-navy-800"><BookOpen size={20} /></span>
                  <Badge tone={c.level === 'Beginner' ? 'green' : c.level === 'Intermediate' ? 'royal' : 'amber'}>{c.level}</Badge>
                </div>
                <h2 className="mt-3 text-base font-bold">{c.title}</h2>
                <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">by {c.provider}</p>
                <p className="mt-2 flex items-center gap-3 text-xs text-textgrey dark:text-slate-400">
                  <span className="flex items-center gap-1"><BookOpen size={13} /> {c.lessons.length} lessons</span>
                  <span className="flex items-center gap-1"><Clock size={13} /> {Math.floor(c.durationMin / 60)}h {c.durationMin % 60}m</span>
                  <span>{c.enrolledIds.length} enrolled</span>
                </p>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Progress</span>
                    <span>{enrolled ? `${c.progressPct}%` : 'Not enrolled'}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-mist dark:bg-navy-800" role="progressbar" aria-valuenow={enrolled ? c.progressPct : 0} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress in ${c.title}`}>
                    <div className="h-full rounded-full bg-royal transition-all" style={{ width: `${enrolled ? c.progressPct : 0}%` }} />
                  </div>
                </div>
                <div className="mt-4 flex gap-2">
                  <Btn variant="outline" className="flex-1" onClick={() => setOpenCourseId(openCourseId === c.id ? null : c.id)}>
                    {openCourseId === c.id ? 'Hide lessons' : 'View lessons'}
                  </Btn>
                  {enrolled ? (
                    <Btn variant="secondary" className="flex-1" onClick={() => unenroll(c)}>Unenrol</Btn>
                  ) : (
                    <Btn className="flex-1" disabled={!me} onClick={() => enroll(c)}>Enrol</Btn>
                  )}
                </div>
                {openCourseId === c.id && (
                  <div className="mt-4 border-t border-border pt-4 dark:border-navy-700">
                    <h3 className="mb-2 text-sm font-bold">Lessons</h3>
                    {!enrolled && <p className="mb-2 text-xs text-textgrey dark:text-slate-400">Enrol to tick lessons off as you complete them.</p>}
                    <ul className="space-y-2">
                      {c.lessons.map((lesson, i) => {
                        const done = c.completedLessonIds.includes(lesson.id)
                        return (
                          <li key={lesson.id}>
                            <button
                              disabled={!enrolled}
                              onClick={() => { toggleLesson(c.id, lesson.id); pushToast({ title: done ? 'Lesson marked incomplete' : 'Lesson complete', body: done ? undefined : lesson.title, kind: 'success' }) }}
                              className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left text-sm hover:bg-mist disabled:opacity-60 dark:hover:bg-navy-800"
                              aria-pressed={done}
                            >
                              <CheckCircle2 size={18} className={done ? 'text-success' : 'text-slate-300 dark:text-slate-600'} />
                              <span className={done ? 'text-textgrey line-through dark:text-slate-400' : ''}>{i + 1}. {lesson.title}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
