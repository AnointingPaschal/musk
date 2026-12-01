import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock, Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { useModules } from '../lib/modules'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea } from '../components/ui'

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function keyOfIso(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : dayKey(d)
}

export default function CalendarPage() {
  const { state, me, createEvent, rsvpEvent, cancelRsvpEvent, deleteEvent, pushToast } = useStore()
  const { tasks } = useModules()
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [selectedDay, setSelectedDay] = useState<string>(dayKey(today))
  const [modalOpen, setModalOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [location, setLocation] = useState('')
  const [online, setOnline] = useState(true)

  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstWeekday = new Date(year, month, 1).getDay()
  const cells: (Date | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1)),
  ]
  const monthName = new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const eventsByDay = useMemo(() => {
    const map = new Map<string, typeof state.events>()
    state.events.forEach((e) => {
      const k = keyOfIso(e.startAt)
      if (k) map.set(k, [...(map.get(k) ?? []), e])
    })
    return map
  }, [state.events])
  const tasksByDay = useMemo(() => {
    const map = new Map<string, typeof tasks>()
    tasks.forEach((t) => {
      if (!t.dueAt) return
      const k = keyOfIso(t.dueAt)
      if (k) map.set(k, [...(map.get(k) ?? []), t])
    })
    return map
  }, [tasks])

  const dayEvents = eventsByDay.get(selectedDay) ?? []
  const dayTasks = tasksByDay.get(selectedDay) ?? []
  const selectedLabel = new Date(`${selectedDay}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

  const shiftMonth = (dir: -1 | 1) => {
    const d = new Date(year, month + dir, 1)
    setYear(d.getFullYear())
    setMonth(d.getMonth())
  }

  const handleCreate = () => {
    if (!me || !title.trim() || !start || !end) return
    const id = createEvent(title.trim(), new Date(start).toISOString(), new Date(end).toISOString(), { description: description.trim(), location: location.trim(), online })
    setModalOpen(false)
    setTitle('')
    setDescription('')
    setStart('')
    setEnd('')
    setLocation('')
    setSelectedDay(keyOfIso(new Date(start).toISOString()))
    pushToast({ title: 'Event created', body: `"${title.trim()}" is on the calendar.`, kind: 'success' })
    void id
  }

  const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })

  return (
    <div>
      <PageHeader
        title="Calendar"
        subtitle="Events and task due dates, month by month."
        action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> New event</Btn>}
      />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold">{monthName}</h2>
            <div className="flex gap-1">
              <Btn variant="outline" aria-label="Previous month" className="px-2.5" onClick={() => shiftMonth(-1)}><ChevronLeft size={16} /></Btn>
              <Btn variant="outline" onClick={() => { setYear(today.getFullYear()); setMonth(today.getMonth()); setSelectedDay(dayKey(today)) }}>Today</Btn>
              <Btn variant="outline" aria-label="Next month" className="px-2.5" onClick={() => shiftMonth(1)}><ChevronRight size={16} /></Btn>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-textgrey dark:text-slate-400">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="py-1">{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => {
              if (!d) return <div key={`empty-${i}`} />
              const k = dayKey(d)
              const evCount = eventsByDay.get(k)?.length ?? 0
              const taskCount = tasksByDay.get(k)?.length ?? 0
              const isToday = k === dayKey(today)
              const isSelected = k === selectedDay
              return (
                <button
                  key={k}
                  onClick={() => setSelectedDay(k)}
                  aria-label={`${d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} — ${evCount} events, ${taskCount} tasks due`}
                  aria-pressed={isSelected}
                  className={`flex min-h-[56px] flex-col items-start rounded-[10px] border p-1.5 text-left text-sm ${
                    isSelected ? 'border-royal bg-lightblue dark:bg-navy-800' : 'border-border hover:bg-mist dark:border-navy-700 dark:hover:bg-navy-800'
                  }`}
                >
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${isToday ? 'bg-navy-900 text-white dark:bg-royal' : ''}`}>{d.getDate()}</span>
                  {evCount > 0 && <span className="mt-1 rounded-full bg-royal px-1.5 py-0.5 text-[10px] font-semibold text-white">{evCount} event{evCount === 1 ? '' : 's'}</span>}
                  {taskCount > 0 && <span className="mt-1 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">{taskCount} due</span>}
                </button>
              )
            })}
          </div>
        </Card>

        <Card className="h-fit p-5">
          <h2 className="text-base font-bold">{selectedLabel}</h2>
          {dayEvents.length === 0 && dayTasks.length === 0 ? (
            <div className="mt-2">
              <EmptyState icon={<CalendarDays size={24} />} title="Nothing on this day" body="No events or tasks due. Create an event to fill the day." action={<Btn onClick={() => setModalOpen(true)} disabled={!me}><Plus size={16} /> New event</Btn>} />
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {dayEvents.map((e) => {
                const going = me ? e.rsvpIds.includes(me.id) : false
                const host = state.users.find((u) => u.id === e.hostId)
                const isHost = me?.id === e.hostId
                return (
                  <div key={e.id} className="rounded-xl border border-border p-3 dark:border-navy-700">
                    <p className="text-sm font-semibold">{e.title}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-textgrey dark:text-slate-400"><Clock size={13} /> {fmtTime(e.startAt)} – {fmtTime(e.endAt)} · {e.online ? 'Online' : e.location}</p>
                    <p className="mt-0.5 text-xs text-textgrey dark:text-slate-400">Hosted by {host?.displayName} · {e.rsvpIds.length} going</p>
                    {e.description && <p className="mt-1 text-sm">{e.description}</p>}
                    <div className="mt-2 flex gap-2">
                      <Btn variant={going ? 'secondary' : 'primary'} className="px-3 py-1.5 text-xs" disabled={!me} onClick={() => { if (going) { cancelRsvpEvent(e.id); pushToast({ title: 'RSVP cancelled', kind: 'info' }) } else { rsvpEvent(e.id); pushToast({ title: 'You are going', body: e.title, kind: 'success' }) } }}>
                        {going ? 'Going ✓' : 'RSVP'}
                      </Btn>
                      {isHost && <Btn variant="danger" className="px-3 py-1.5 text-xs" onClick={() => { deleteEvent(e.id); pushToast({ title: 'Event deleted', kind: 'info' }) }}>Delete</Btn>}
                    </div>
                  </div>
                )
              })}
              {dayTasks.map((t) => (
                <div key={t.id} className="flex items-center gap-3 rounded-xl border border-border p-3 dark:border-navy-700">
                  <Avatar user={t.assigneeId ? state.users.find((u) => u.id === t.assigneeId) : undefined} size={28} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.title}</p>
                    <p className="text-xs text-textgrey dark:text-slate-400">Task due today</p>
                  </div>
                  <Badge tone={t.status === 'done' ? 'green' : t.status === 'doing' ? 'royal' : 'slate'}>{t.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New event">
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="cal-title">Event title</Label>
            <Input id="cal-title" placeholder="e.g. Design critique — portfolio reviews" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="cal-desc">Description</Label>
            <Textarea id="cal-desc" placeholder="What is happening?" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cal-start">Starts</Label>
              <Input id="cal-start" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="cal-end">Ends</Label>
              <Input id="cal-end" type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="cal-location">Location</Label>
            <Input id="cal-location" placeholder="e.g. Online — MUSK live room" value={location} onChange={(e) => setLocation(e.target.value)} disabled={online} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} /> Online event
          </label>
          <Btn onClick={handleCreate} disabled={!title.trim() || !start || !end}>Create event</Btn>
        </div>
      </Modal>
    </div>
  )
}
