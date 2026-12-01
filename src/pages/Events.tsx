import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, CalendarDays, Clock, Globe, MapPin, Plus, Trash2, Users, Video,
} from 'lucide-react'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Textarea } from '../components/ui'
import { useStore } from '../lib/store'
import { useEvents } from '../lib/queries'
import { timeAgo } from '../lib/utils'
import type { MuskEvent } from '../lib/types'

const TIMEZONES = ['Africa/Lagos', 'UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Australia/Sydney']

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function EventCard({ event }: { event: MuskEvent }) {
  const { state, me, rsvpEvent, cancelRsvpEvent } = useStore()
  const host = state.users.find((u) => u.id === event.hostId)
  const community = event.communityId ? state.communities.find((c) => c.id === event.communityId) : undefined
  const going = me ? event.rsvpIds.includes(me.id) : false
  const past = new Date(event.startAt).getTime() < Date.now()
  return (
    <Card className="overflow-hidden">
      {event.coverUrl && <img src={event.coverUrl} alt="" className="h-36 w-full object-cover" />}
      <div className="p-5">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={past ? 'slate' : 'royal'}>{past ? 'Past' : 'Upcoming'}</Badge>
          <Badge tone={event.online ? 'royal' : 'slate'}>{event.online ? 'Online' : 'In person'}</Badge>
          {community && <Badge tone="slate">{community.name}</Badge>}
        </div>
        <Link to={`/events/${event.id}`} className="mt-2 block text-base font-bold leading-snug hover:text-royal">{event.title}</Link>
        <p className="mt-1 line-clamp-2 text-sm text-textgrey dark:text-slate-400">{event.description}</p>
        <p className="mt-3 flex items-center gap-1.5 text-xs text-textgrey"><CalendarDays size={13} /> {fmtDateTime(event.startAt)} – {fmtTime(event.endAt)}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-textgrey">{event.online ? <Video size={13} /> : <MapPin size={13} />} {event.online ? 'Online' : event.location || 'Location to be announced'}</p>
        <div className="mt-3 flex items-center gap-2 border-t border-border pt-3 dark:border-navy-700">
          <Avatar user={host} size={24} />
          <span className="text-xs text-textgrey">Hosted by {host?.displayName}</span>
          <span className="ml-auto flex items-center gap-1 text-xs text-textgrey"><Users size={13} /> {event.rsvpIds.length} going</span>
          {!past && (
            <Btn variant={going ? 'secondary' : 'primary'} className="px-3 py-1.5 text-xs" disabled={!me} onClick={() => (going ? cancelRsvpEvent(event.id) : rsvpEvent(event.id))}>
              {going ? 'Going ✓' : 'RSVP'}
            </Btn>
          )}
        </div>
      </div>
    </Card>
  )
}

function CreateEventForm({ onDone }: { onDone: () => void }) {
  const { state, me, createEvent, pushToast } = useStore()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [timezone, setTimezone] = useState(state.timezone || 'Africa/Lagos')
  const [online, setOnline] = useState(true)
  const [location, setLocation] = useState('')
  const [communityId, setCommunityId] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})

  const myCommunities = me ? state.communities.filter((c) => c.members.some((m) => m.userId === me.id)) : []

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (title.trim().length < 4) errs.title = 'Give your event a title (at least 4 characters).'
    if (description.trim().length < 10) errs.description = 'Add a short description (at least 10 characters).'
    if (!startAt) errs.startAt = 'Choose a start date and time.'
    if (!endAt) errs.endAt = 'Choose an end date and time.'
    if (startAt && endAt && new Date(endAt).getTime() <= new Date(startAt).getTime()) errs.endAt = 'The end must be after the start.'
    if (startAt && new Date(startAt).getTime() < Date.now()) errs.startAt = 'The start must be in the future.'
    if (!online && location.trim().length < 3) errs.location = 'Enter a venue or address for an in-person event.'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    createEvent(title.trim(), new Date(startAt).toISOString(), new Date(endAt).toISOString(), {
      description: description.trim(),
      timezone,
      online,
      location: online ? 'Online — MUSK live room' : location.trim(),
      communityId: communityId || undefined,
    })
    pushToast({ title: 'Event created', body: title.trim(), kind: 'success' })
    onDone()
  }

  return (
    <Card className="p-5 sm:p-6">
      <form onSubmit={submit} noValidate>
        <div className="space-y-4">
          <div>
            <Label htmlFor="e-title">Title</Label>
            <Input id="e-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Design critique — portfolio reviews" />
            {errors.title && <p className="mt-1 text-xs text-rose-600">{errors.title}</p>}
          </div>
          <div>
            <Label htmlFor="e-desc">Description</Label>
            <Textarea id="e-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What will happen, and who is it for?" />
            {errors.description && <p className="mt-1 text-xs text-rose-600">{errors.description}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="e-start">Start</Label>
              <Input id="e-start" type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
              {errors.startAt && <p className="mt-1 text-xs text-rose-600">{errors.startAt}</p>}
            </div>
            <div>
              <Label htmlFor="e-end">End</Label>
              <Input id="e-end" type="datetime-local" value={endAt} onChange={(e) => setEndAt(e.target.value)} />
              {errors.endAt && <p className="mt-1 text-xs text-rose-600">{errors.endAt}</p>}
            </div>
          </div>
          <div>
            <Label htmlFor="e-tz">Timezone</Label>
            <select id="e-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </div>
          <div>
            <Label>Where</Label>
            <div className="flex gap-2">
              <Btn type="button" variant={online ? 'primary' : 'secondary'} className="flex-1" onClick={() => setOnline(true)}><Video size={15} /> Online</Btn>
              <Btn type="button" variant={!online ? 'primary' : 'secondary'} className="flex-1" onClick={() => setOnline(false)}><MapPin size={15} /> In person</Btn>
            </div>
            {!online && (
              <div className="mt-3">
                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Venue or address" aria-label="Location" />
                {errors.location && <p className="mt-1 text-xs text-rose-600">{errors.location}</p>}
              </div>
            )}
          </div>
          <div>
            <Label htmlFor="e-community">Community (optional)</Label>
            <select id="e-community" value={communityId} onChange={(e) => setCommunityId(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
              <option value="">No community — open event</option>
              {myCommunities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-border pt-4 dark:border-navy-700">
            <Btn type="submit">Create event</Btn>
            <Btn type="button" variant="ghost" onClick={onDone}>Cancel</Btn>
          </div>
        </div>
      </form>
    </Card>
  )
}

function EventDetail({ id }: { id: string }) {
  const { state, me, rsvpEvent, cancelRsvpEvent, deleteEvent } = useStore()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const eventsQuery = useEvents()
  const events = eventsQuery.data ?? state.events
  const event = events.find((e) => e.id === id)
  if (!event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <EmptyState icon={<CalendarDays size={24} />} title="Event not found" body="This event may have been deleted or the link is wrong." action={<Link to="/events"><Btn>Browse events</Btn></Link>} />
      </div>
    )
  }
  const host = state.users.find((u) => u.id === event.hostId)
  const community = event.communityId ? state.communities.find((c) => c.id === event.communityId) : undefined
  const isHost = me?.id === event.hostId
  const going = me ? event.rsvpIds.includes(me.id) : false
  const canSeeGuests = isHost || going
  const past = new Date(event.startAt).getTime() < Date.now()
  const guests = event.rsvpIds.map((uid) => state.users.find((u) => u.id === uid)).filter((u): u is NonNullable<typeof u> => Boolean(u))
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <Link to="/events"><Btn variant="ghost" className="mb-4 px-2"><ArrowLeft size={16} /> All events</Btn></Link>
      {event.coverUrl && <img src={event.coverUrl} alt="" className="mb-6 h-56 w-full rounded-xl object-cover" />}
      <div className="flex flex-wrap gap-1.5">
        <Badge tone={past ? 'slate' : 'royal'}>{past ? 'Past event' : 'Upcoming'}</Badge>
        <Badge tone={event.online ? 'royal' : 'slate'}>{event.online ? 'Online' : 'In person'}</Badge>
        {community && <Badge tone="slate">{community.name}</Badge>}
      </div>
      <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy-900 sm:text-3xl dark:text-white">{event.title}</h1>
      <p className="mt-2 text-base text-textgrey dark:text-slate-400">{event.description}</p>
      <Card className="mt-6 p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <p className="flex items-center gap-2 text-sm"><CalendarDays size={16} className="shrink-0 text-royal" /> {fmtDateTime(event.startAt)} – {fmtTime(event.endAt)}</p>
          <p className="flex items-center gap-2 text-sm"><Clock size={16} className="shrink-0 text-royal" /> Timezone: {event.timezone}</p>
          <p className="flex items-center gap-2 text-sm">{event.online ? <Video size={16} className="shrink-0 text-royal" /> : <MapPin size={16} className="shrink-0 text-royal" />} {event.online ? 'Online — MUSK live room' : event.location}</p>
          <p className="flex items-center gap-2 text-sm"><Globe size={16} className="shrink-0 text-royal" /> {community ? `Hosted in ${community.name}` : 'Open event'}</p>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4 dark:border-navy-700">
          <Avatar user={host} size={36} />
          <div>
            <p className="text-sm font-semibold">Hosted by {host?.displayName}</p>
            <p className="text-xs text-textgrey">Created {timeAgo(event.createdAt)}</p>
          </div>
          <div className="ml-auto flex gap-2">
            {!past && (
              <Btn variant={going ? 'secondary' : 'primary'} disabled={!me} onClick={() => (going ? cancelRsvpEvent(event.id) : rsvpEvent(event.id))}>
                {going ? 'Going ✓ — cancel RSVP' : 'RSVP — I am going'}
              </Btn>
            )}
            {isHost && (
              <Btn variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 size={15} /> Delete</Btn>
            )}
          </div>
        </div>
      </Card>

      <h2 className="mb-3 mt-8 flex items-center gap-2 text-base font-bold"><Users size={18} className="text-royal" /> Guest list · {event.rsvpIds.length} going</h2>
      {!canSeeGuests ? (
        <Card className="p-5">
          <p className="text-sm text-textgrey dark:text-slate-400">Guest names are only shown to the host and to people who have RSVP’d, to protect attendees’ privacy. RSVP to see who is coming.</p>
        </Card>
      ) : guests.length === 0 ? (
        <EmptyState icon={<Users size={24} />} title="No guests yet" body="Be the first to RSVP." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {guests.map((g) => (
            <Card key={g.id} className="flex items-center gap-3 p-3.5">
              <Avatar user={g} size={36} showOnline />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{g.displayName}{g.id === event.hostId && ' · Host'}</p>
                <p className="truncate text-xs text-textgrey">@{g.username}</p>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title="Delete this event?">
        <p className="text-sm text-textgrey">“{event.title}” will be permanently deleted, and all RSVPs will be removed. This cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="secondary" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { deleteEvent(event.id); setConfirmDelete(false); navigate('/events') }}>Delete event</Btn>
        </div>
      </Modal>
    </div>
  )
}

export default function EventsPage() {
  const { state, me } = useStore()
  const { id } = useParams()
  const [tab, setTab] = useState<'upcoming' | 'past' | 'mine'>('upcoming')
  const [place, setPlace] = useState<'all' | 'online' | 'in-person'>('all')
  const [creating, setCreating] = useState(false)

  // Events come through TanStack Query (src/lib/queries.ts): live API when
  // it is reachable, demo data from the store when it is not. The hook
  // runs before the early return below so hook order never changes.
  const eventsQuery = useEvents()
  const events = eventsQuery.data ?? state.events

  if (id) return <EventDetail id={id} />

  const now = Date.now()
  const upcoming = useMemo(() => events.filter((e) => new Date(e.startAt).getTime() >= now).sort((a, b) => a.startAt.localeCompare(b.startAt)), [events, now])
  const past = useMemo(() => events.filter((e) => new Date(e.startAt).getTime() < now).sort((a, b) => b.startAt.localeCompare(a.startAt)), [events, now])
  const mine = useMemo(() => (me ? events.filter((e) => e.hostId === me.id).sort((a, b) => a.startAt.localeCompare(b.startAt)) : []), [events, me])
  const base = tab === 'upcoming' ? upcoming : tab === 'past' ? past : mine
  const visible = base.filter((e) => place === 'all' || (place === 'online' ? e.online : !e.online))

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <PageHeader
        title="Events"
        subtitle="Community events, meetups and live sessions — RSVP and go."
        action={me ? <Btn onClick={() => setCreating((v) => !v)}><Plus size={16} /> {creating ? 'Close form' : 'Create event'}</Btn> : <Link to="/login"><Btn>Sign in to create</Btn></Link>}
      />
      {creating && me && <div className="mb-6"><CreateEventForm onDone={() => setCreating(false)} /></div>}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['upcoming', 'past', 'mine'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold capitalize ${tab === t ? 'bg-navy-900 text-white' : 'border border-border bg-white text-slate-600 hover:bg-mist dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300'}`}>
            {t === 'mine' ? 'My events' : t}
          </button>
        ))}
        <select value={place} onChange={(e) => setPlace(e.target.value as typeof place)} aria-label="Filter by place" className="ml-auto rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100">
          <option value="all">Online & in person</option>
          <option value="online">Online only</option>
          <option value="in-person">In person only</option>
        </select>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={24} />}
          title={tab === 'mine' ? 'You have no events here' : tab === 'past' ? 'No past events' : 'No upcoming events'}
          body={tab === 'mine' ? 'Create your first event to see it here.' : 'Events will appear here when they are scheduled.'}
          action={me ? <Btn onClick={() => setCreating(true)}>Create an event</Btn> : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">{visible.map((e) => <EventCard key={e.id} event={e} />)}</div>
      )}
    </div>
  )
}
