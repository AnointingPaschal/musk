import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Bell, CalendarClock, Megaphone, Plus, Radio, Trash2, Users,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { cx, timeAgo, uid } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Stat, Textarea } from '../components/ui'

interface ScheduledBroadcast { id: string; channelId: string; text: string; at: string }

function loadJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback } catch { return fallback }
}
function saveJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage unavailable */ }
}

export default function ChannelsPage() {
  const { state, me, createBroadcastChannel, subscribeBroadcast, postBroadcast, deleteBroadcast, createPost, pushToast, notify } = useStore()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newType, setNewType] = useState<'public' | 'private'>('public')
  const [composerText, setComposerText] = useState('')
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scheduleText, setScheduleText] = useState('')
  const [scheduleAt, setScheduleAt] = useState('')
  const [pollOpen, setPollOpen] = useState(false)
  const [pollQ, setPollQ] = useState('')
  const [pollOpts, setPollOpts] = useState(['', ''])
  const [pollText, setPollText] = useState('')
  const [tab, setTab] = useState<'posts' | 'subscribers' | 'analytics'>('posts')
  const [scheduled, setScheduled] = useState<ScheduledBroadcast[]>(() => loadJson<ScheduledBroadcast[]>('musk-scheduled-broadcasts', []))
  const schedTimersRef = useRef<Record<string, number>>({})

  const channel = id ? state.broadcastChannels.find((c) => c.id === id) : undefined

  useEffect(() => () => {
    Object.values(schedTimersRef.current).forEach((t) => window.clearTimeout(t))
  }, [])

  // Re-arm scheduled announcements on load.
  useEffect(() => {
    scheduled.forEach((s) => {
      if (schedTimersRef.current[s.id]) return
      const delay = new Date(s.at).getTime() - Date.now()
      if (delay <= 0) {
        postBroadcast(s.channelId, s.text)
        setScheduled((prev) => { const next = prev.filter((x) => x.id !== s.id); saveJson('musk-scheduled-broadcasts', next); return next })
        return
      }
      schedTimersRef.current[s.id] = window.setTimeout(() => {
        postBroadcast(s.channelId, s.text)
        pushToast({ title: 'Scheduled announcement posted', body: s.text.slice(0, 60), kind: 'success' })
        setScheduled((prev) => { const next = prev.filter((x) => x.id !== s.id); saveJson('musk-scheduled-broadcasts', next); return next })
      }, delay)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!me) return null

  // ---------- Detail view ----------
  if (id) {
    if (!channel) {
      return (
        <Card>
          <EmptyState icon={<Radio size={26} />} title="Channel not found" body="It may have been removed, or the link is wrong." action={<Btn onClick={() => navigate('/channels')}>Browse channels</Btn>} />
        </Card>
      )
    }
    const isOwner = channel.ownerId === me.id
    const isSubscribed = channel.subscribers.includes(me.id)
    const owner = state.users.find((u) => u.id === channel.ownerId)
    const posts = [...channel.posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const channelPolls = state.posts.filter((p) => p.channelId === channel.id && p.poll).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const myScheduled = scheduled.filter((s) => s.channelId === channel.id)

    const submitPost = () => {
      if (!composerText.trim()) return
      postBroadcast(channel.id, composerText.trim())
      setComposerText('')
      pushToast({ title: 'Broadcast posted', kind: 'success' })
    }
    const submitSchedule = () => {
      if (!scheduleText.trim() || !scheduleAt) { pushToast({ title: 'Write the announcement and pick a time', kind: 'error' }); return }
      const at = new Date(scheduleAt)
      if (at.getTime() <= Date.now()) { pushToast({ title: 'Pick a future time', kind: 'error' }); return }
      const item: ScheduledBroadcast = { id: uid(), channelId: channel.id, text: scheduleText.trim(), at: at.toISOString() }
      const next = [...scheduled, item]
      setScheduled(next); saveJson('musk-scheduled-broadcasts', next)
      schedTimersRef.current[item.id] = window.setTimeout(() => {
        postBroadcast(item.channelId, item.text)
        pushToast({ title: 'Scheduled announcement posted', body: item.text.slice(0, 60), kind: 'success' })
        setScheduled((prev) => { const n = prev.filter((x) => x.id !== item.id); saveJson('musk-scheduled-broadcasts', n); return n })
      }, at.getTime() - Date.now())
      setScheduleOpen(false); setScheduleText(''); setScheduleAt('')
      pushToast({ title: 'Announcement scheduled', body: `Will post ${timeAgo(at.toISOString())}.`, kind: 'success' })
    }
    const submitPoll = () => {
      const opts = pollOpts.map((o) => o.trim()).filter(Boolean)
      if (!pollText.trim() || !pollQ.trim()) { pushToast({ title: 'Add the announcement text and a poll question', kind: 'error' }); return }
      if (opts.length < 2) { pushToast({ title: 'Add at least two poll options', kind: 'error' }); return }
      createPost(pollText.trim(), {
        channelId: channel.id,
        poll: { question: pollQ.trim(), options: opts.map((label) => ({ id: uid(), label, votes: [] as string[] })), endsAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString() },
      })
      setPollOpen(false); setPollText(''); setPollQ(''); setPollOpts(['', ''])
      pushToast({ title: 'Poll posted to the channel', kind: 'success' })
    }
    const doSubscribe = () => {
      subscribeBroadcast(channel.id)
      notify({ kind: 'announcement', title: `Subscribed to ${channel.name}`, body: 'You will be notified about new broadcasts.', actorId: channel.ownerId })
    }

    return (
      <div>
        <button type="button" onClick={() => navigate('/channels')} className="text-sm font-semibold text-royal">← All channels</button>
        <Card className="mt-3 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-white"><Radio size={22} /></span>
              <div>
                <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold tracking-tight">{channel.name}
                  <Badge tone={channel.type === 'public' ? 'royal' : 'slate'}>{channel.type === 'public' ? 'Public' : 'Private · subscribers only'}</Badge>
                  {isOwner && <Badge tone="lightblue">You are the admin</Badge>}
                </h1>
                <p className="mt-1 max-w-xl text-sm text-slate-500 dark:text-slate-400">{channel.description}</p>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1"><Users size={14} /> {channel.subscribers.length} subscriber{channel.subscribers.length === 1 ? '' : 's'}</span>
                  <span>· {channel.posts.length} broadcast{channel.posts.length === 1 ? '' : 's'}</span>
                  <span>· by {owner?.displayName ?? 'Someone'}</span>
                  <span>· created {timeAgo(channel.createdAt)}</span>
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              {isOwner ? (
                <>
                  <Btn variant="outline" onClick={() => { setScheduleText(composerText); setScheduleOpen(true) }}><CalendarClock size={16} /> Schedule</Btn>
                  <Btn variant="danger" onClick={() => { deleteBroadcast(channel.id); navigate('/channels') }}><Trash2 size={16} /> Delete channel</Btn>
                </>
              ) : isSubscribed ? (
                <Btn variant="outline" disabled><Bell size={16} /> Subscribed ✓</Btn>
              ) : (
                <Btn onClick={doSubscribe}><Bell size={16} /> Subscribe</Btn>
              )}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-mist p-3 text-xs dark:bg-navy-800">
            <span className="font-bold">Roles:</span>
            <span><span className="font-semibold">{owner?.displayName ?? 'Owner'}</span> — Admin (posts, schedules, manages)</span>
            <span>·</span>
            <span>Subscribers — Viewers (read broadcasts, vote in polls)</span>
            <span>·</span>
            <span>Editor role is held by the owner only; there is no separate editor invite yet.</span>
          </div>
        </Card>

        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Channel">
          {(['posts', 'subscribers', 'analytics'] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cx('rounded-full px-4 py-2 text-sm font-semibold capitalize', tab === t ? 'bg-navy-900 text-white shadow-soft dark:bg-royal' : 'border border-border bg-white text-slate-600 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-300')}>
              {t === 'posts' ? 'Broadcasts' : t === 'subscribers' ? `Subscribers (${channel.subscribers.length})` : 'Analytics'}
            </button>
          ))}
        </div>

        {tab === 'posts' && (
          <div className="mt-4 space-y-4">
            {isOwner && (
              <Card className="p-4">
                <div className="flex gap-3">
                  <Avatar user={me} size={40} />
                  <div className="flex-1">
                    <Textarea value={composerText} onChange={(e) => setComposerText(e.target.value)} rows={2} placeholder="Write a broadcast to your subscribers…" aria-label="Write a broadcast" />
                    <div className="mt-2 flex justify-between gap-2">
                      <Btn variant="outline" className="!py-1.5 text-xs" onClick={() => setPollOpen(true)}>Post with a poll</Btn>
                      <Btn onClick={submitPost} disabled={!composerText.trim()}><Megaphone size={16} /> Broadcast</Btn>
                    </div>
                  </div>
                </div>
              </Card>
            )}
            {myScheduled.length > 0 && (
              <Card className="p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold"><CalendarClock size={13} /> Scheduled announcements</p>
                {myScheduled.map((s) => (
                  <p key={s.id} className="mt-1.5 flex items-center justify-between gap-2 text-sm">
                    <span className="truncate">“{s.text}” · {new Date(s.at).toLocaleString()}</span>
                    <button className="shrink-0 text-xs font-semibold text-rose-600" onClick={() => { if (schedTimersRef.current[s.id]) window.clearTimeout(schedTimersRef.current[s.id]); setScheduled((prev) => { const n = prev.filter((x) => x.id !== s.id); saveJson('musk-scheduled-broadcasts', n); return n }) }}>Cancel</button>
                  </p>
                ))}
              </Card>
            )}
            {channelPolls.length > 0 && (
              <Card className="p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-textgrey">Channel polls</p>
                {channelPolls.map((p) => {
                  const total = p.poll ? p.poll.options.reduce((n, o) => n + o.votes.length, 0) : 0
                  return (
                    <div key={p.id} className="mt-3 rounded-xl border border-border p-3 dark:border-navy-700">
                      <p className="text-sm font-semibold">{p.text}</p>
                      <p className="mt-1 text-sm font-bold">{p.poll?.question}</p>
                      <div className="mt-2 space-y-1.5">
                        {p.poll?.options.map((o) => (
                          <div key={o.id} className="rounded-lg bg-mist px-2.5 py-1.5 text-xs dark:bg-navy-800">
                            <span className="flex justify-between font-semibold"><span>{o.label}</span><span>{o.votes.length} · {total > 0 ? Math.round((o.votes.length / total) * 100) : 0}%</span></span>
                            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-navy-700"><span className="block h-full rounded-full bg-royal" style={{ width: `${total > 0 ? (o.votes.length / total) * 100 : 0}%` }} /></span>
                          </div>
                        ))}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">{total} votes · vote from the feed post to take part</p>
                    </div>
                  )
                })}
              </Card>
            )}
            {posts.length === 0 ? (
              <Card><EmptyState icon={<Megaphone size={26} />} title="No broadcasts yet" body={isOwner ? 'Post your first broadcast to your subscribers.' : 'This channel has not posted anything yet.'} /></Card>
            ) : (
              posts.map((p) => {
                const author = state.users.find((u) => u.id === p.authorId)
                return (
                  <Card key={p.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <Avatar user={author} size={40} />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-1.5 text-sm"><span className="font-bold">{author?.displayName ?? 'Someone'}</span>{author?.verified && <span className="text-royal">✓</span>}<span className="text-slate-500">· {timeAgo(p.createdAt)}</span><Badge tone="royal">Broadcast</Badge></p>
                        <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">{p.text}</p>
                        {p.imageUrl && <img src={p.imageUrl} alt="Broadcast attachment" className="mt-2 max-h-72 w-full rounded-2xl object-cover" />}
                      </div>
                    </div>
                  </Card>
                )
              })
            )}
          </div>
        )}

        {tab === 'subscribers' && (
          <Card className="mt-4 p-4">
            <h2 className="text-base font-bold">Subscribers ({channel.subscribers.length})</h2>
            {channel.subscribers.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No subscribers yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 dark:divide-navy-800">
                {channel.subscribers.map((uid2) => {
                  const u = state.users.find((x) => x.id === uid2)
                  if (!u) return null
                  return (
                    <li key={uid2} className="flex items-center gap-3 py-3">
                      <Avatar user={u} size={40} showOnline />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-sm font-semibold">{u.displayName}{u.verified && <span className="text-royal">✓</span>}
                          {u.id === channel.ownerId ? <Badge tone="royal">Admin</Badge> : <Badge tone="slate">Viewer</Badge>}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">@{u.username}</p>
                      </div>
                      {isOwner && u.id !== me.id && <span className="text-xs text-slate-400">Subscriber management is view-only — there is no store method to remove a subscriber yet.</span>}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        )}

        {tab === 'analytics' && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Subscribers" value={channel.subscribers.length} sub={isSubscribed ? 'You are subscribed' : 'You are not subscribed'} />
            <Stat label="Broadcasts" value={channel.posts.length} sub={`${channelPolls.length} polls posted`} />
            <Stat label="Scheduled" value={myScheduled.length} sub="Announcements queued" />
            <Stat label="Reach" value={channel.subscribers.length} sub="Subscribers see every broadcast" />
          </div>
        )}

        <Modal open={scheduleOpen} onClose={() => setScheduleOpen(false)} title="Schedule an announcement">
          <Label htmlFor="bc-schedule-text">Announcement</Label>
          <Textarea id="bc-schedule-text" value={scheduleText} onChange={(e) => setScheduleText(e.target.value)} rows={3} placeholder="What should go out to subscribers?" />
          <div className="mt-3">
            <Label htmlFor="bc-schedule-at">Post at</Label>
            <Input id="bc-schedule-at" type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} />
          </div>
          <Btn className="mt-4 w-full" onClick={submitSchedule} disabled={!scheduleText.trim() || !scheduleAt}><CalendarClock size={16} /> Schedule announcement</Btn>
          <p className="mt-2 text-[11px] text-slate-500">Scheduled announcements are sent from this device at the chosen time. Keep this tab open.</p>
        </Modal>

        <Modal open={pollOpen} onClose={() => setPollOpen(false)} title="Post a broadcast with a poll">
          <Label htmlFor="bc-poll-text">Announcement text</Label>
          <Textarea id="bc-poll-text" value={pollText} onChange={(e) => setPollText(e.target.value)} rows={2} placeholder="e.g. We are choosing the next topic…" />
          <div className="mt-3">
            <Label htmlFor="bc-poll-q">Poll question</Label>
            <Input id="bc-poll-q" value={pollQ} onChange={(e) => setPollQ(e.target.value)} placeholder="e.g. What should we cover next?" />
          </div>
          <p className="mb-1.5 mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Options</p>
          <div className="space-y-2">
            {pollOpts.map((o, i) => (
              <Input key={i} value={o} onChange={(e) => setPollOpts((prev) => prev.map((x, j) => j === i ? e.target.value : x))} placeholder={`Option ${i + 1}`} aria-label={`Poll option ${i + 1}`} />
            ))}
          </div>
          <Btn variant="outline" className="mt-2" onClick={() => setPollOpts((prev) => [...prev, ''])}>Add option</Btn>
          <Btn className="mt-4 w-full" onClick={submitPoll}>Post poll</Btn>
        </Modal>
      </div>
    )
  }

  // ---------- List view ----------
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return state.broadcastChannels
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
      .sort((a, b) => b.subscribers.length - a.subscribers.length)
  }, [state.broadcastChannels, search])

  const submitCreate = () => {
    if (!newName.trim()) { pushToast({ title: 'Give your channel a name', kind: 'error' }); return }
    const id = createBroadcastChannel(newName.trim(), newDesc.trim() || 'A broadcast channel on MUSK.', newType)
    setCreateOpen(false); setNewName(''); setNewDesc(''); setNewType('public')
    navigate(`/channels/${id}`)
  }

  return (
    <div>
      <PageHeader
        title="Broadcast channels"
        subtitle="One-way announcements from creators to their subscribers."
        action={<Btn onClick={() => setCreateOpen(true)}><Plus size={16} /> Create channel</Btn>}
      />
      <div className="relative mb-5 max-w-md">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search channels…" aria-label="Search channels" />
      </div>
      {filtered.length === 0 ? (
        <Card>
          <EmptyState icon={<Radio size={26} />} title="No broadcast channels yet" body={search ? 'Try a different search.' : 'Create a channel to start broadcasting to subscribers.'} action={<Btn onClick={() => setCreateOpen(true)}><Plus size={16} /> Create channel</Btn>} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const owner = state.users.find((u) => u.id === c.ownerId)
            const isOwner = c.ownerId === me.id
            const isSubscribed = c.subscribers.includes(me.id)
            const last = c.posts[c.posts.length - 1]
            return (
              <Card key={c.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-white"><Radio size={18} /></span>
                  <Badge tone={c.type === 'public' ? 'royal' : 'slate'}>{c.type}</Badge>
                </div>
                <h2 className="mt-3 text-base font-bold">{c.name}</h2>
                <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500 dark:text-slate-400">{c.description}</p>
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  <Users size={12} className="mr-1 inline" />{c.subscribers.length} subscriber{c.subscribers.length === 1 ? '' : 's'} · {c.posts.length} broadcast{c.posts.length === 1 ? '' : 's'} · by {owner?.displayName ?? 'Someone'}
                </p>
                {last && <p className="mt-2 truncate rounded-xl bg-mist px-3 py-2 text-xs text-slate-600 dark:bg-navy-800 dark:text-slate-300">Latest: {last.text}</p>}
                <div className="mt-4 flex gap-2">
                  <Btn variant="outline" className="flex-1" onClick={() => navigate(`/channels/${c.id}`)}>Open</Btn>
                  {isOwner ? (
                    <Btn variant="outline" disabled>Your channel</Btn>
                  ) : isSubscribed ? (
                    <Btn variant="secondary" disabled>Subscribed ✓</Btn>
                  ) : (
                    <Btn className="flex-1" onClick={() => subscribeBroadcast(c.id)}><Bell size={15} /> Subscribe</Btn>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create a broadcast channel">
        <div className="space-y-4">
          <div>
            <Label htmlFor="bc-name">Name</Label>
            <Input id="bc-name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. MUSK Updates" />
          </div>
          <div>
            <Label htmlFor="bc-desc">Description</Label>
            <Textarea id="bc-desc" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} rows={3} placeholder="What will subscribers hear about?" />
          </div>
          <div>
            <Label>Visibility</Label>
            <div className="flex gap-2" role="group" aria-label="Channel visibility">
              <Btn variant={newType === 'public' ? 'primary' : 'outline'} className="flex-1" onClick={() => setNewType('public')}>Public</Btn>
              <Btn variant={newType === 'private' ? 'primary' : 'outline'} className="flex-1" onClick={() => setNewType('private')}>Private · subscribers only</Btn>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">You are the admin of the channel you create. Only you can post, schedule and delete it; subscribers are viewers.</p>
          <div className="flex justify-end gap-2">
            <Btn variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Btn>
            <Btn onClick={submitCreate}>Create channel</Btn>
          </div>
        </div>
      </Modal>
    </div>
  )
}
