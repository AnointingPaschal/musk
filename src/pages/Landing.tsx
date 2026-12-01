import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, Bot, Briefcase, Building2, CalendarDays, Check, ChevronDown, Code2, Globe,
  Hash, Lock, MessageCircle, Mic, Radio, Search, ShieldCheck,
  Sparkles, Twitter, Users, Youtube, Github, Linkedin,
} from 'lucide-react'
import { Avatar, Badge, Btn, Card, Logo } from '../components/ui'
import { useStore } from '../lib/store'
import { timeAgo } from '../lib/utils'

/* ---------- Shared public navigation ---------- */

const NAV_LINKS = [
  { label: 'Features', to: '/features' },
  { label: 'Communities', to: '/explore' },
  { label: 'For Business', to: '/business' },
  { label: 'Developers', to: '/developers' },
  { label: 'Pricing', to: '/pricing' },
]

export function PublicNav() {
  const { me } = useStore()
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur dark:border-navy-700 dark:bg-navy-950/95">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" aria-label="MUSK home"><Logo /></Link>
        <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
          {NAV_LINKS.map((l) => (
            <Link key={l.to} to={l.to} className="text-sm font-medium text-slate-600 hover:text-navy-900 dark:text-slate-300 dark:hover:text-white">{l.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {me ? (
            <Link to="/home"><Btn>Open MUSK <ArrowRight size={16} /></Btn></Link>
          ) : (
            <>
              <Link to="/login" className="hidden sm:block"><Btn variant="ghost">Sign In</Btn></Link>
              <Link to="/register"><Btn>Get Started</Btn></Link>
            </>
          )}
          <button className="rounded-lg border border-border p-2 lg:hidden dark:border-navy-700" aria-label="Toggle menu" onClick={() => setOpen((v) => !v)}>
            <ChevronDown size={18} className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-border px-4 py-3 lg:hidden dark:border-navy-700" aria-label="Mobile">          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((l) => (
              <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-mist dark:text-slate-200 dark:hover:bg-navy-800">{l.label}</Link>
            ))}
            {!me && <Link to="/login" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm font-medium text-royal">Sign In</Link>}
          </div>
        </nav>
      )}
    </header>
  )
}

/* ---------- Shared public footer ---------- */

const FOOTER_COLS: { title: string; links: { label: string; to: string }[] }[] = [
  { title: 'Product', links: [{ label: 'Features', to: '/features' }, { label: 'Pricing', to: '/pricing' }, { label: 'Explore', to: '/explore' }, { label: 'Articles', to: '/articles' }, { label: 'Events', to: '/events' }] },
  { title: 'Company', links: [{ label: 'About', to: '/about' }, { label: 'For Business', to: '/business' }, { label: 'Contact', to: '/contact' }, { label: 'Status', to: '/status' }] },
  { title: 'Developers', links: [{ label: 'Developers', to: '/developers' }, { label: 'API & Bots', to: '/developers' }, { label: 'Security', to: '/about' }] },
  { title: 'Help', links: [{ label: 'Support', to: '/support' }, { label: 'Privacy', to: '/privacy' }, { label: 'Terms', to: '/terms' }, { label: 'Contact', to: '/contact' }] },
]

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-white dark:border-navy-700 dark:bg-navy-950">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-6">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-xs text-sm text-textgrey dark:text-slate-400">A global communication network. Messaging, communities, live rooms, workspaces and AI — everything connects here.</p>
            <div className="mt-4 flex gap-2">
              <a href="https://x.com" target="_blank" rel="noreferrer" aria-label="MUSK on X" className="rounded-lg border border-border p-2 text-slate-500 hover:text-navy-900 dark:border-navy-700 dark:hover:text-white"><Twitter size={16} /></a>
              <a href="https://youtube.com" target="_blank" rel="noreferrer" aria-label="MUSK on YouTube" className="rounded-lg border border-border p-2 text-slate-500 hover:text-navy-900 dark:border-navy-700 dark:hover:text-white"><Youtube size={16} /></a>
              <a href="https://github.com" target="_blank" rel="noreferrer" aria-label="MUSK on GitHub" className="rounded-lg border border-border p-2 text-slate-500 hover:text-navy-900 dark:border-navy-700 dark:hover:text-white"><Github size={16} /></a>
              <a href="https://linkedin.com" target="_blank" rel="noreferrer" aria-label="MUSK on LinkedIn" className="rounded-lg border border-border p-2 text-slate-500 hover:text-navy-900 dark:border-navy-700 dark:hover:text-white"><Linkedin size={16} /></a>
            </div>
          </div>
          {FOOTER_COLS.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-semibold">{col.title}</h3>
              <ul className="mt-3 space-y-2">
                {col.links.map((l) => (
                  <li key={l.label}><Link to={l.to} className="text-sm text-textgrey hover:text-navy-900 dark:text-slate-400 dark:hover:text-white">{l.label}</Link></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-textgrey sm:flex-row sm:items-center sm:justify-between dark:border-navy-700 dark:text-slate-400">
          <span>© {new Date().getFullYear()} MUSK. All rights reserved.</span>
          <span className="flex gap-4"><Link to="/privacy" className="hover:text-navy-900 dark:hover:text-white">Privacy</Link><Link to="/terms" className="hover:text-navy-900 dark:hover:text-white">Terms</Link><Link to="/status" className="hover:text-navy-900 dark:hover:text-white">Status</Link></span>
        </div>
      </div>
    </footer>
  )
}

/* ---------- Landing page ---------- */

function SectionHeading({ eyebrow, title, body }: { eyebrow: string; title: string; body?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal">{eyebrow}</p>
      <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl dark:text-white">{title}</h2>
      {body && <p className="mt-3 text-base text-textgrey dark:text-slate-400">{body}</p>}
    </div>
  )
}

function FeatureCard({ icon, title, body, to }: { icon: React.ReactNode; title: string; body: string; to: string }) {
  return (
    <Card className="p-5">
      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800">{icon}</div>
      <h3 className="mt-3 text-base font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{body}</p>
      <Link to={to} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-royal">Learn more <ArrowRight size={14} /></Link>
    </Card>
  )
}

const FAQS = [
  { q: 'Is MUSK free to use?', a: 'Yes. The Free plan includes messaging, the feed, communities and one workspace. Plus and Pro add AI, unlimited workspaces, business tools and live-room hosting.' },
  { q: 'Can I use MUSK for my business?', a: 'Yes. Business profiles, catalogues, announcements, team workspaces and verification are built in. See For Business or the Business page in the app.' },
  { q: 'How do live rooms work?', a: 'Hosts start an audio or video room, invite speakers, and the audience can raise a hand to join the conversation. Rooms can be live now or scheduled in advance.' },
  { q: 'Is my data private?', a: 'Your messages and workspaces are only visible to their members. Search never surfaces private messages or workspaces to non-members, and you can export or delete your data at any time from Settings.' },
  { q: 'Can developers build on MUSK?', a: 'Yes. Register an app, create API keys and webhooks, and install bots in communities. The developer docs cover authentication, scopes and events.' },
  { q: 'Does MUSK work on mobile?', a: 'MUSK is a responsive web app that works on desktop and mobile browsers, with the same messaging, communities and live features everywhere.' },
]

function FaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0)
  return (
    <div className="mx-auto mt-8 max-w-3xl space-y-3">
      {FAQS.map((f, i) => (
        <Card key={f.q} className="overflow-hidden">
          <button type="button" className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left" onClick={() => setOpenIdx(openIdx === i ? null : i)} aria-expanded={openIdx === i}>
            <span className="text-sm font-semibold">{f.q}</span>
            <ChevronDown size={18} className={openIdx === i ? 'shrink-0 rotate-180 text-royal transition-transform' : 'shrink-0 text-textgrey transition-transform'} />
          </button>
          {openIdx === i && <p className="border-t border-border px-5 py-4 text-sm text-textgrey dark:border-navy-700 dark:text-slate-400">{f.a}</p>}
        </Card>
      ))}
    </div>
  )
}

function ProductPreview() {
  const { state } = useStore()
  const feedPosts = state.posts.slice(0, 3)
  const liveRoom = state.liveRooms.find((r) => r.live)
  const topCommunities = state.communities.slice(0, 3)
  const userById = (id: string) => state.users.find((u) => u.id === id)
  return (
    <div className="mx-auto mt-10 max-w-5xl">
      <Card className="overflow-hidden shadow-lift">
        <div className="flex items-center gap-2 border-b border-border bg-mist px-4 py-2.5 dark:border-navy-700 dark:bg-navy-800">
          <span className="h-3 w-3 rounded-full bg-rose-400" /><span className="h-3 w-3 rounded-full bg-amber-400" /><span className="h-3 w-3 rounded-full bg-success" />
          <span className="ml-2 text-xs font-medium text-textgrey dark:text-slate-400">app.musk — Home</span>
        </div>
        <div className="grid gap-0 md:grid-cols-3">
          {/* Feed mock */}
          <div className="border-b border-border p-4 md:border-b-0 md:border-r dark:border-navy-700">
            <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-textgrey dark:text-slate-400"><Hash size={14} className="text-royal" /> Feed</p>
            <div className="space-y-4">
              {feedPosts.map((p) => {
                const a = userById(p.authorId)
                return (
                  <div key={p.id} className="flex gap-2.5">
                    <Avatar user={a} size={32} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{a?.displayName} <span className="font-normal text-textgrey">· {timeAgo(p.createdAt)}</span></p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{p.text}</p>
                      <p className="mt-1 flex gap-3 text-[11px] text-textgrey"><span>♥ {p.likes.length}</span><span>💬 {p.comments.length}</span></p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          {/* Chat mock */}
          <div className="border-b border-border p-4 md:border-b-0 md:border-r dark:border-navy-700">
            <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-textgrey dark:text-slate-400"><MessageCircle size={14} className="text-royal" /> Messages</p>
            <div className="space-y-3">
              {state.conversations.slice(0, 3).map((c) => {
                const other = userById(c.memberIds.find((m) => m !== state.currentUserId) ?? '')
                const last = [...state.messages].reverse().find((m) => m.conversationId === c.id)
                return (
                  <div key={c.id} className="flex items-center gap-2.5">
                    <Avatar user={other} size={32} showOnline />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{c.name ?? other?.displayName ?? 'Group'}</p>
                      <p className="truncate text-[11px] text-textgrey">{last?.text ?? 'Say hello'}</p>
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 rounded-[10px] bg-lightblue p-3 dark:bg-navy-800">
              <p className="text-[11px] font-semibold text-navy-900 dark:text-white">Design Guild — general</p>
              <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">“Ship the boring tokens first — the critique is at 6pm.”</p>
            </div>
          </div>
          {/* Communities + live mock */}
          <div className="p-4">
            <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-textgrey dark:text-slate-400"><Users size={14} className="text-royal" /> Communities</p>
            <div className="space-y-2.5">
              {topCommunities.map((c) => (
                <div key={c.id} className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-[10px] text-xs font-bold text-white" style={{ background: c.color }}>{c.name.slice(0, 2).toUpperCase()}</span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{c.name}</p>
                    <p className="text-[11px] text-textgrey">{c.members.length} members</p>
                  </div>
                </div>
              ))}
            </div>
            {liveRoom && (
              <div className="mt-4 rounded-[10px] border border-border p-3 dark:border-navy-700">
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600"><span className="h-2 w-2 animate-pulseDot rounded-full bg-rose-500" /> LIVE NOW</p>
                <p className="mt-1 text-xs font-semibold">{liveRoom.title}</p>
                <p className="text-[11px] text-textgrey">{liveRoom.audienceIds.length + liveRoom.speakers.length} listening · {liveRoom.topic}</p>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}

export default function LandingPage() {
  const { me, state } = useStore()
  const [query, setQuery] = useState('')
  const counts = { people: state.users.length, communities: state.communities.length, posts: state.posts.length, live: state.liveRooms.filter((r) => r.live).length }
  return (
    <div className="min-h-screen bg-white dark:bg-navy-950">
      <PublicNav />

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-14 text-center sm:px-6 sm:pt-20">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-royal">A global communication network</p>
        <h1 className="mx-auto mt-4 max-w-3xl text-4xl font-extrabold leading-tight tracking-tight text-navy-900 sm:text-5xl dark:text-white">Everything connects here.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-textgrey sm:text-lg dark:text-slate-400">
          MUSK brings messaging, communities, live rooms, workspaces, AI and business tools into one calm, professional place — so your conversations, your people and your work are never scattered again.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {me ? (
            <Link to="/home"><Btn className="px-6 py-3 text-base">Open MUSK <ArrowRight size={18} /></Btn></Link>
          ) : (
            <Link to="/register"><Btn className="px-6 py-3 text-base">Join MUSK <ArrowRight size={18} /></Btn></Link>
          )}
          <Link to="/features"><Btn variant="secondary" className="px-6 py-3 text-base">Explore Features</Btn></Link>
        </div>
        <form
          className="mx-auto mt-6 flex max-w-md items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); if (query.trim()) window.location.href = `/search?q=${encodeURIComponent(query.trim())}` }}
        >
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-textgrey" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people, communities, articles…" aria-label="Search MUSK" className="w-full rounded-[10px] border border-border bg-white py-2.5 pl-9 pr-3 text-sm dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100" />
          </div>
          <Btn type="submit" variant="secondary">Search</Btn>
        </form>
        <p className="mt-5 text-xs text-textgrey dark:text-slate-400">
          {counts.people} people · {counts.communities} communities · {counts.posts} posts · {counts.live} live {counts.live === 1 ? 'room' : 'rooms'} right now
        </p>
      </section>

      {/* Product preview */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6"><ProductPreview /></section>

      {/* Product showcase */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="Product" title="One network, every way you connect" body="Stop switching apps. MUSK keeps your chats, your feed, your communities and your work in one place — designed to be fast, calm and easy to trust." />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FeatureCard icon={<MessageCircle size={20} />} title="Messaging" to="/features" body="Direct messages and group chats with replies, reactions, voice notes and files — organised, searchable and always in sync." />
          <FeatureCard icon={<Users size={20} />} title="Communities & social" to="/features" body="Public and private communities with channels, a feed, moments and articles. Build an audience or find your people." />
          <FeatureCard icon={<Radio size={20} />} title="Live rooms" to="/features" body="Audio and video rooms with speakers, raised hands and live chat. Host a talk, a class or a weekly hangout." />
          <FeatureCard icon={<Briefcase size={20} />} title="Collaboration" to="/features" body="Teams, projects, tasks and shared files. Plan work where the conversation already happens." />
          <FeatureCard icon={<Bot size={20} />} title="AI assistant" to="/features" body="Summarise long threads, draft replies and find what you need — with your own API key and your own data." />
          <FeatureCard icon={<Building2 size={20} />} title="Business" to="/business" body="Verified business profiles, catalogues, announcements and customer messaging in one place." />
        </div>
      </section>

      {/* Messaging */}
      <section className="bg-mist py-16 dark:bg-navy-900">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal">Messaging</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl dark:text-white">Conversations that stay organised</h2>
            <p className="mt-3 text-base text-textgrey dark:text-slate-400">Pin the chats that matter, mute the ones that don't, archive what is done. Search every message, share files and voice notes, and pick up exactly where you left off — on any device.</p>
            <ul className="mt-5 space-y-2.5">
              {['Direct messages and group chats', 'Replies, reactions and voice notes', 'Full-text search across conversations', 'Mute, pin and archive controls'].map((t) => (
                <li key={t} className="flex items-start gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-success" />{t}</li>
              ))}
            </ul>
            <Link to="/features" className="mt-6 inline-block"><Btn variant="secondary">See messaging features</Btn></Link>
          </div>
          <Card className="p-5">
            <div className="space-y-3">
              {state.messages.filter((m) => !m.deleted).slice(0, 4).map((m) => {
                const s = state.users.find((u) => u.id === m.senderId)
                return (
                  <div key={m.id} className="flex gap-3">
                    <Avatar user={s} size={36} />
                    <div className="rounded-xl rounded-tl-none border border-border bg-mist px-3.5 py-2.5 dark:border-navy-700 dark:bg-navy-800">
                      <p className="text-xs font-semibold">{s?.displayName} <span className="font-normal text-textgrey">{timeAgo(m.createdAt)}</span></p>
                      <p className="text-sm">{m.text}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      </section>

      {/* Communities / social */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="Communities & social" title="Find your people. Grow your audience." body="Communities are where MUSK feels alive — channels for every topic, a feed for ideas, moments for the everyday, and articles for the long form." />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.communities.slice(0, 3).map((c) => (
            <Card key={c.id} className="p-5">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ background: c.color }}>{c.name.slice(0, 2).toUpperCase()}</span>
              <h3 className="mt-3 text-base font-semibold">{c.name}</h3>
              <p className="mt-1 line-clamp-2 text-sm text-textgrey dark:text-slate-400">{c.description}</p>
              <p className="mt-3 text-xs text-textgrey">{c.members.length} members · {c.channels.length} channels · {c.category}</p>
              <Link to="/explore" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-royal">Explore <ArrowRight size={14} /></Link>
            </Card>
          ))}
        </div>
      </section>

      {/* Live */}
      <section className="bg-navy-900 py-16 text-white dark:bg-navy-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading eyebrow="Live" title="Go live with your community" body="Start an audio or video room in seconds. Speakers, raised hands, live chat and scheduled sessions — built for talks, classes and conversations that matter." />
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {state.liveRooms.slice(0, 2).map((r) => {
              const host = state.users.find((u) => u.id === r.hostId)
              return (
                <Card key={r.id} className="p-5 dark:bg-navy-900">
                  <div className="flex items-center justify-between">
                    <Badge tone={r.live ? 'rose' : 'slate'}>{r.live ? '● Live now' : 'Scheduled'}</Badge>
                    <span className="flex items-center gap-1 text-xs text-textgrey dark:text-slate-400"><Mic size={13} /> {r.kind === 'video' ? 'Video' : 'Audio'}</span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold">{r.title}</h3>
                  <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{r.topic}</p>
                  <p className="mt-3 flex items-center gap-2 text-xs text-textgrey dark:text-slate-400"><Avatar user={host} size={24} /> Hosted by {host?.displayName} · {r.audienceIds.length + r.speakers.length} in the room</p>
                  <Link to="/explore" className="mt-4 inline-block"><Btn variant="secondary">Browse live rooms</Btn></Link>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* Collaboration */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal">Collaboration</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl dark:text-white">Work where the conversation is</h2>
            <p className="mt-3 text-base text-textgrey dark:text-slate-400">Create a team, plan a project, assign tasks and share files — without leaving MUSK. Notes, deadlines and progress live next to the chat where decisions are made.</p>
            <ul className="mt-5 space-y-2.5">
              {['Teams with shared projects and tasks', 'Kanban-style status: to do, doing, done', 'Shared files and project notes', 'Broadcast channels for team updates'].map((t) => (
                <li key={t} className="flex items-start gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-success" />{t}</li>
              ))}
            </ul>
          </div>
          <Card className="p-5">
            <p className="text-sm font-semibold">This week</p>
            <div className="mt-3 space-y-2">
              {state.projects.slice(0, 3).map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-[10px] border border-border px-3.5 py-2.5 dark:border-navy-700">
                  <span className="text-sm font-medium">{p.name}</span>
                  <span className="text-xs text-textgrey">{p.tasks.filter((t) => t.status === 'done').length}/{p.tasks.length} done</span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-textgrey">Broadcast channels keep the whole team updated in one place.</p>
          </Card>
        </div>
      </section>

      {/* AI */}
      <section className="bg-mist py-16 dark:bg-navy-900">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading eyebrow="AI" title="An assistant that reads the room" body="Summarise a 200-message thread, draft a reply in your tone, or ask what was decided. MUSK AI works with your own key and your own data — never shared, never sold." />
          <div className="mx-auto mt-8 grid max-w-4xl gap-4 sm:grid-cols-3">
            {[
              { icon: <Sparkles size={20} />, t: 'Thread summaries', b: 'Catch up on long conversations in seconds.' },
              { icon: <Bot size={20} />, t: 'Draft replies', b: 'Start a reply in your voice, then make it yours.' },
              { icon: <Search size={20} />, t: 'Smart answers', b: 'Ask what was decided and get the answer with context.' },
            ].map((f) => (
              <Card key={f.t} className="p-5 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800">{f.icon}</div>
                <h3 className="mt-3 text-sm font-semibold">{f.t}</h3>
                <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{f.b}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Business */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <Card className="order-2 p-5 lg:order-1">
            <div className="space-y-3">
              {state.businesses.slice(0, 3).map((b) => (
                <div key={b.id} className="flex items-start gap-3 rounded-[10px] border border-border p-3.5 dark:border-navy-700">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-navy-900 text-white"><Building2 size={18} /></span>
                  <div>
                    <p className="text-sm font-semibold">{b.name} {b.verified && <Badge tone="green">Verified</Badge>}</p>
                    <p className="mt-0.5 line-clamp-1 text-xs text-textgrey">{b.description}</p>
                    <p className="mt-1 text-xs text-textgrey">{b.category} · {b.catalogue.length} products</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <div className="order-1 lg:order-2">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-royal">Business</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl dark:text-white">Your business, where your customers are</h2>
            <p className="mt-3 text-base text-textgrey dark:text-slate-400">A verified business profile, a product catalogue, announcements and direct customer messaging — everything a small business needs to be found and trusted on MUSK.</p>
            <ul className="mt-5 space-y-2.5">
              {['Verified profiles and badges', 'Product catalogues with prices', 'Announcements to your followers', 'Team messaging and support tickets'].map((t) => (
                <li key={t} className="flex items-start gap-2 text-sm"><Check size={16} className="mt-0.5 shrink-0 text-success" />{t}</li>
              ))}
            </ul>
            <Link to="/business" className="mt-6 inline-block"><Btn>For Business</Btn></Link>
          </div>
        </div>
      </section>

      {/* Developer ecosystem */}
      <section className="bg-mist py-16 dark:bg-navy-900">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading eyebrow="Developers" title="Build on MUSK" body="A documented API, OAuth-style apps, webhooks and community bots. Register an app in minutes and connect MUSK to the tools your team already uses." />
          <div className="mx-auto mt-8 grid max-w-4xl gap-4 sm:grid-cols-3">
            {[
              { icon: <Code2 size={20} />, t: 'API & apps', b: 'Register apps, manage scopes and rotate keys.' },
              { icon: <Globe size={20} />, t: 'Webhooks', b: 'Get notified when posts, messages and events happen.' },
              { icon: <Bot size={20} />, t: 'Bots', b: 'Install bots that welcome members and answer FAQs.' },
            ].map((f) => (
              <Card key={f.t} className="p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800">{f.icon}</div>
                <h3 className="mt-3 text-sm font-semibold">{f.t}</h3>
                <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{f.b}</p>
              </Card>
            ))}
          </div>
          <div className="mt-8 text-center"><Link to="/developers"><Btn variant="secondary">Developer docs</Btn></Link></div>
        </div>
      </section>

      {/* Security & privacy */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="Security & privacy" title="Private by default, in your control" body="Two-factor authentication, session management, blocking and reporting, and full data export and deletion. You decide who sees what — and you can take your data with you." />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: <ShieldCheck size={20} />, t: 'Two-factor auth', b: 'Add a second layer to sign-in.' },
            { icon: <Lock size={20} />, t: 'Granular privacy', b: 'Control messages, mentions and profile visibility.' },
            { icon: <Users size={20} />, t: 'Blocking & reporting', b: 'Block anyone, report abuse, and moderators act.' },
            { icon: <CalendarDays size={20} />, t: 'Your data, yours', b: 'Export everything or delete your account anytime.' },
          ].map((f) => (
            <Card key={f.t} className="p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-lightblue text-royal dark:bg-navy-800">{f.icon}</div>
              <h3 className="mt-3 text-sm font-semibold">{f.t}</h3>
              <p className="mt-1 text-sm text-textgrey dark:text-slate-400">{f.b}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Pricing summary */}
      <section className="bg-navy-900 py-16 text-white dark:bg-navy-950">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading eyebrow="Pricing" title="Simple pricing that grows with you" body="Start free. Upgrade when you need AI, unlimited workspaces or business tools." />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {state.plans.map((p) => (
              <Card key={p.id} className="p-6 dark:bg-navy-900">
                <h3 className="text-base font-semibold">{p.name}</h3>
                <p className="mt-2 text-3xl font-extrabold">${p.priceMonthly}<span className="text-sm font-normal text-textgrey dark:text-slate-400">/month</span></p>
                <ul className="mt-4 space-y-2">
                  {p.features.map((f) => <li key={f} className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300"><Check size={15} className="mt-0.5 shrink-0 text-success" />{f}</li>)}
                </ul>
                <Link to="/pricing" className="mt-5 block"><Btn variant={state.myPlanId === p.id ? 'secondary' : 'primary'} className="w-full">{state.myPlanId === p.id ? 'Current plan' : `Choose ${p.name}`}</Btn></Link>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-center text-sm text-slate-400">Prices in USD. Cancel anytime — you keep your data.</p>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="FAQ" title="Questions, answered" body="Everything people usually ask before joining MUSK." />
        <FaqAccordion />
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
        <Card className="bg-navy-900 p-8 text-center text-white sm:p-12 dark:bg-navy-900">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready to connect?</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300 sm:text-base">Join MUSK free today. Bring your friends, your community and your work — everything connects here.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {me ? <Link to="/home"><Btn className="px-6 py-3">Open MUSK <ArrowRight size={16} /></Btn></Link> : <Link to="/register"><Btn className="px-6 py-3">Get started free <ArrowRight size={16} /></Btn></Link>}
            <Link to="/explore"><Btn variant="secondary" className="px-6 py-3 dark:bg-white dark:text-navy-900">Explore first</Btn></Link>
          </div>
        </Card>
      </section>

      <PublicFooter />
    </div>
  )
}
