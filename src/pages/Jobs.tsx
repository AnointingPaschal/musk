import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Briefcase, MapPin, Plus, Search, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { useModules } from '../lib/modules'
import type { Job } from '../lib/modules'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea } from '../components/ui'

const JOB_TYPES: Job['type'][] = ['Full-time', 'Part-time', 'Contract', 'Remote']

export default function JobsPage() {
  const { state, me, pushToast } = useStore()
  const { jobs, addJob, applyJob, toggleSaveJob, deleteJob } = useModules()
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [company, setCompany] = useState('')
  const [location, setLocation] = useState('')
  const [type, setType] = useState<Job['type']>('Full-time')
  const [salary, setSalary] = useState('')
  const [description, setDescription] = useState('')

  // Posting a job is a Pro / Business benefit. The seed demo account is on
  // Pro (state.myPlanId), so the form is open for the demo user; Free users
  // get an honest upgrade note instead of a form that pretends to post.
  const canPost = state.myPlanId === 'plan-pro' || state.myPlanId === 'plan-business'

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return jobs.filter((j) => (typeFilter === 'All' || j.type === typeFilter) && (!q || j.title.toLowerCase().includes(q) || j.company.toLowerCase().includes(q) || j.location.toLowerCase().includes(q)))
  }, [jobs, query, typeFilter])
  const selected = selectedId ? jobs.find((j) => j.id === selectedId) : undefined

  const handlePost = () => {
    if (!me || !canPost || !title.trim() || !company.trim()) return
    addJob({ title: title.trim(), company: company.trim(), location: location.trim() || 'Remote', type, salary: salary.trim() || 'Not specified', description: description.trim(), posterId: me.id })
    setModalOpen(false)
    setTitle('')
    setCompany('')
    setLocation('')
    setSalary('')
    setDescription('')
    pushToast({ title: 'Job posted', body: `"${title.trim()}" is now listed.`, kind: 'success' })
  }

  const apply = (job: Job) => {
    if (!me) return
    applyJob(job.id, me.id)
    pushToast({ title: 'Application sent', body: `You applied for ${job.title} at ${job.company}.`, kind: 'success' })
  }

  return (
    <div>
      <PageHeader
        title="Jobs"
        subtitle="Roles from teams on MUSK — apply in one tap, save the ones to think about."
        action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> Post a job</Btn>}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Search jobs" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title, company or location…" className="pl-9" />
        </div>
        <select aria-label="Filter by type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          <option value="All">All types</option>
          {JOB_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        {filtered.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Briefcase size={28} />}
              title="No jobs found"
              body={query ? `Nothing matches "${query}".` : 'No jobs of this type right now.'}
              action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> Post a job</Btn>}
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((j) => {
              const poster = state.users.find((u) => u.id === j.posterId)
              const applied = me ? j.applicants.includes(me.id) : false
              const saved = me ? j.savedBy.includes(me.id) : false
              const mine = me?.id === j.posterId
              return (
                <Card key={j.id} className={`p-4 ${selectedId === j.id ? 'ring-2 ring-royal' : ''}`}>
                  <div className="flex items-start gap-3">
                    <Avatar user={poster} size={40} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <button onClick={() => setSelectedId(j.id)} title={j.title} className="block w-full truncate text-left text-base font-bold hover:text-royal">{j.title}</button>
                      <p className="truncate text-sm text-textgrey dark:text-slate-400">{j.company} · <MapPin size={12} className="inline" /> {j.location}</p>
                      <p className="mt-1 text-sm font-semibold whitespace-nowrap">{j.salary}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-textgrey dark:text-slate-400">
                        <Badge tone="royal">{j.type}</Badge>
                        <span>{j.applicants.length} applicant{j.applicants.length === 1 ? '' : 's'} · {timeAgo(j.createdAt)}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Btn variant="outline" className="whitespace-nowrap px-3 py-1.5 text-xs" disabled={!me} onClick={() => { toggleSaveJob(j.id, me!.id); pushToast({ title: saved ? 'Job unsaved' : 'Job saved', kind: 'info' }) }}>
                        <Bookmark size={14} fill={saved ? 'currentColor' : 'none'} /> {saved ? 'Saved' : 'Save'}
                      </Btn>
                      <Btn className="whitespace-nowrap px-3 py-1.5 text-xs" disabled={!me || applied} onClick={() => apply(j)}>
                        {applied ? 'Applied ✓' : 'Apply'}
                      </Btn>
                      {mine && (
                        <Btn variant="danger" aria-label={`Delete ${j.title}`} className="px-2.5 py-1.5 text-xs" onClick={() => { deleteJob(j.id); if (selectedId === j.id) setSelectedId(null); pushToast({ title: 'Job deleted', kind: 'info' }) }}>
                          <Trash2 size={14} />
                        </Btn>
                      )}
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}

        <Card className="h-fit p-5">
          {!selected ? (
            <div>
              <h2 className="text-base font-bold">Job details</h2>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">Select a job to read the full description and apply.</p>
            </div>
          ) : (
            <div>
              <h2 className="text-base font-bold">{selected.title}</h2>
              <p className="mt-0.5 text-sm text-textgrey dark:text-slate-400">{selected.company} · {selected.location} · {selected.type}</p>
              <p className="mt-1 text-sm font-semibold">{selected.salary}</p>
              <p className="mt-3 whitespace-pre-wrap text-sm">{selected.description}</p>
              <p className="mt-3 text-xs text-textgrey dark:text-slate-400">{selected.applicants.length} applicants · posted {timeAgo(selected.createdAt)} by {state.users.find((u) => u.id === selected.posterId)?.displayName}</p>
              <Btn className="mt-4 w-full" disabled={!me || (me ? selected.applicants.includes(me.id) : false)} onClick={() => apply(selected)}>
                {me && selected.applicants.includes(me.id) ? 'Applied ✓' : 'Apply now'}
              </Btn>
            </div>
          )}
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Post a job">
        {!canPost ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm">Posting jobs is available on <strong>Pro</strong> and <strong>Business</strong> plans. Your current plan is <strong>{state.plans.find((p) => p.id === state.myPlanId)?.name ?? 'Free'}</strong>, so this job was not posted.</p>
            <Link to="/premium"><Btn className="w-full">See Pro and Business plans</Btn></Link>
            <Btn variant="outline" onClick={() => setModalOpen(false)}>Not now</Btn>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <Label htmlFor="job-title">Job title</Label>
              <Input id="job-title" placeholder="e.g. Senior Product Designer" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="job-company">Company</Label>
              <Input id="job-company" placeholder="e.g. Nova Labs" value={company} onChange={(e) => setCompany(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="job-location">Location</Label>
                <Input id="job-location" placeholder="Remote or Lagos, NG" value={location} onChange={(e) => setLocation(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="job-type">Type</Label>
                <select id="job-type" value={type} onChange={(e) => setType(e.target.value as Job['type'])} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                  {JOB_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="job-salary">Salary or rate</Label>
              <Input id="job-salary" placeholder="e.g. $90k – $120k" value={salary} onChange={(e) => setSalary(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="job-desc">Description</Label>
              <Textarea id="job-desc" placeholder="What will this person do, and what do they need?" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <Btn onClick={handlePost} disabled={!title.trim() || !company.trim()}>Post job</Btn>
          </div>
        )}
      </Modal>
    </div>
  )
}
