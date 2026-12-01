import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import {
  Activity, AlertTriangle, BarChart3, Bell, Bot, Briefcase, Check, Copy, FileText, Flag,
  KeyRound, LayoutDashboard, Megaphone, ScrollText, Settings, Shield, ShieldAlert, Ticket,
  Users, Wallet, Webhook, X,
} from 'lucide-react'
import { useStore } from '../lib/store'
import type { FeatureFlags, User } from '../lib/types'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Stat, Textarea, Toggle, VerifiedBadge } from '../components/ui'

/* Design: white dominant, Navy #142B4A, Deep Navy #0B1729, Royal Blue #2864DC,
   Light Blue #EAF2FF, Soft Grey #F3F5F8, Border #E3E8EF, Text Grey #64748B,
   Success #16865B. Inter only, white cards with a 1px border. Light default;
   dark mode is deep navy (handled by the shared Card/Input/Button styles). */

type Role = User['role']
type SectionKey =
  | 'overview' | 'users' | 'content' | 'communities' | 'businesses' | 'billing'
  | 'ai' | 'integrations' | 'analytics' | 'settings' | 'roles' | 'audit-logs' | 'tickets'

/* The store only has four login roles (user / admin / moderator / support).
   In this portal "admin" is the Super Admin. Finance Admin and Analyst are
   documented in Roles & permissions as custom (non-login) roles — see
   RolesSection for the gap note. */
const NAV: { key: SectionKey; path: string; label: string; icon: React.ReactNode; roles: Role[] }[] = [
  { key: 'overview', path: '', label: 'Overview', icon: <LayoutDashboard size={16} />, roles: ['admin', 'moderator', 'support'] },
  { key: 'users', path: 'users', label: 'Users', icon: <Users size={16} />, roles: ['admin', 'support'] },
  { key: 'content', path: 'content', label: 'Content', icon: <Shield size={16} />, roles: ['admin', 'moderator'] },
  { key: 'communities', path: 'communities', label: 'Communities', icon: <Users size={16} />, roles: ['admin', 'moderator'] },
  { key: 'businesses', path: 'businesses', label: 'Businesses', icon: <Briefcase size={16} />, roles: ['admin', 'moderator'] },
  { key: 'tickets', path: 'tickets', label: 'Support tickets', icon: <Ticket size={16} />, roles: ['admin', 'support'] },
  { key: 'billing', path: 'billing', label: 'Billing', icon: <Wallet size={16} />, roles: ['admin'] },
  { key: 'ai', path: 'ai', label: 'AI', icon: <Bot size={16} />, roles: ['admin'] },
  { key: 'integrations', path: 'integrations', label: 'Integrations', icon: <Webhook size={16} />, roles: ['admin'] },
  { key: 'analytics', path: 'analytics', label: 'Analytics', icon: <BarChart3 size={16} />, roles: ['admin', 'moderator'] },
  { key: 'settings', path: 'settings', label: 'Platform settings', icon: <Settings size={16} />, roles: ['admin'] },
  { key: 'roles', path: 'roles', label: 'Roles & permissions', icon: <ShieldAlert size={16} />, roles: ['admin'] },
  { key: 'audit-logs', path: 'audit-logs', label: 'Audit logs', icon: <ScrollText size={16} />, roles: ['admin', 'moderator'] },
]

export const FLAG_LABELS: Record<keyof FeatureFlags, string> = {
  liveRooms: 'Live rooms',
  moments: 'Moments',
  aiAssistant: 'AI assistant',
  business: 'Business pages',
  workspace: 'Workspace',
  calls: 'Calls',
  polls: 'Polls',
  articles: 'Articles',
  events: 'Events',
  channels: 'Broadcast channels',
  developer: 'Developer Centre',
  bots: 'Bots',
  media: 'Media library',
  lists: 'Lists',
  bookmarks: 'Bookmarks',
}

const FEATURE_DESCRIPTIONS: Record<keyof FeatureFlags, string> = {
  liveRooms: 'Live audio and video rooms.',
  moments: '24-hour Moments stories.',
  aiAssistant: 'The AI assistant page and tools.',
  business: 'Business profiles and verification.',
  workspace: 'Teams, projects and tasks.',
  calls: 'Voice and video calling.',
  polls: 'Polls on posts.',
  articles: 'Long-form articles.',
  events: 'Events with RSVPs.',
  channels: 'Broadcast channels.',
  developer: 'The Developer Centre (/developer) and developer APIs.',
  bots: 'Bots installed in communities.',
  media: 'The media library.',
  lists: 'Account lists.',
  bookmarks: 'Bookmark collections.',
}

/* ---------------- shared helpers ---------------- */

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const blob = new Blob([rows.map((r) => r.map(esc).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function daysAgoIso(days: number) {
  return new Date(Date.now() - days * 86400000).toISOString()
}
function countIn<T extends { createdAt: string }>(items: T[], fromIso: string, toIso?: string) {
  return items.filter((i) => i.createdAt >= fromIso && (!toIso || i.createdAt < toIso)).length
}
function pctChange(now: number, before: number) {
  if (before === 0) return now > 0 ? '+100%' : '—'
  const p = Math.round(((now - before) / before) * 100)
  return `${p >= 0 ? '+' : ''}${p}%`
}
function fmtBytes(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} KB`
  return `${n} B`
}
function money(n: number) {
  return `$${n.toFixed(2)}`
}

/** Simple SVG bar chart built from real counts — no chart library, no fake data. */
function BarChart({ data, label }: { data: { label: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value))
  const w = 560
  const h = 160
  const bw = Math.max(2, Math.min(36, (w - 16) / Math.max(1, data.length) - 8))
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-textgrey">{label}</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={label}>
        {data.map((d, i) => {
          const bh = Math.max(2, (d.value / max) * (h - 44))
          const x = 8 + i * ((w - 16) / data.length) + ((w - 16) / data.length - bw) / 2
          return (
            <g key={d.label}>
              <rect x={x} y={h - 20 - bh} width={bw} height={bh} rx={3} fill="#2864DC" />
              <text x={x + bw / 2} y={h - 6} textAnchor="middle" fontSize={9} fill="#64748B">{d.label}</text>
              {d.value > 0 && <text x={x + bw / 2} y={h - 24 - bh} textAnchor="middle" fontSize={9} fill="#142B4A">{d.value}</text>}
            </g>
          )
        })}
      </svg>
      {data.every((d) => d.value === 0) && <p className="text-xs text-textgrey">No activity in this period — live store data, nothing invented.</p>}
    </div>
  )
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-2 rounded-xl border border-border bg-mist p-3 text-sm text-textgrey dark:border-navy-700 dark:bg-navy-800 dark:text-slate-300">
      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
      <div>{children}</div>
    </div>
  )
}

function NotPermitted() {
  return <EmptyState icon={<ShieldAlert size={26} />} title="Not permitted for your role" body="Your admin role does not include this section." action={<Link to="/admin"><Btn>Back to overview</Btn></Link>} />
}

function Guard({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { me } = useStore()
  if (!me || !roles.includes(me.role)) return <NotPermitted />
  return <>{children}</>
}

export default function AdminPage() {
  const { me } = useStore()
  const role = me?.role ?? 'support'
  const visibleNav = NAV.filter((n) => n.roles.includes(role))
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `flex shrink-0 items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'bg-royal text-white' : 'text-slate-300 hover:bg-white/10'}`

  return (
    <div className="min-h-screen bg-mist text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <div className="flex">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-navy-900 p-4 text-white md:flex">
          <div className="mb-1 flex items-center gap-2 px-2">
            <span className="text-xl font-extrabold tracking-tight">MUSK</span>
            <Badge tone="violet">Admin</Badge>
          </div>
          <p className="mb-4 px-2 text-xs text-slate-400">{me?.displayName} · {role === 'admin' ? 'Super Admin' : role}</p>
          <nav className="flex flex-col gap-1 overflow-y-auto">
            {visibleNav.map((n) => (
              <NavLink key={n.key} to={n.path} end={n.path === ''} className={linkCls}>{n.icon} {n.label}</NavLink>
            ))}
          </nav>
          <Link to="/" className="mt-auto px-2 pt-4 text-sm text-slate-400 hover:text-white">← Back to MUSK</Link>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 border-b border-border bg-white/95 px-4 py-3 backdrop-blur dark:border-navy-700 dark:bg-navy-950/90 md:px-6">
            <div className="flex items-center gap-2">
              <span className="text-lg font-extrabold md:hidden">MUSK <Badge tone="violet">Admin</Badge></span>
              <span className="hidden text-sm text-textgrey dark:text-slate-400 md:block">Admin portal · {me?.displayName} ({role === 'admin' ? 'Super Admin' : role})</span>
              <Link to="/" className="ml-auto text-sm font-semibold text-royal hover:underline">Back to MUSK</Link>
            </div>
            <nav className="mt-3 flex gap-1 overflow-x-auto pb-1 md:hidden">
              {visibleNav.map((n) => (
                <NavLink key={n.key} to={n.path} end={n.path === ''} className={linkCls}>{n.label}</NavLink>
              ))}
            </nav>
          </header>

          <main className="p-4 md:p-6">
            <Routes>
              <Route index element={<Overview />} />
              <Route path="users" element={<Guard roles={['admin', 'support']}><UsersSection /></Guard>} />
              <Route path="content" element={<Guard roles={['admin', 'moderator']}><ContentSection /></Guard>} />
              <Route path="communities" element={<Guard roles={['admin', 'moderator']}><CommunitiesSection /></Guard>} />
              <Route path="businesses" element={<Guard roles={['admin', 'moderator']}><BusinessesSection /></Guard>} />
              <Route path="tickets" element={<Guard roles={['admin', 'support']}><TicketsSection /></Guard>} />
              <Route path="billing" element={<Guard roles={['admin']}><BillingSection /></Guard>} />
              <Route path="ai" element={<Guard roles={['admin']}><AiSection /></Guard>} />
              <Route path="integrations" element={<Guard roles={['admin']}><IntegrationsSection /></Guard>} />
              <Route path="analytics" element={<Guard roles={['admin', 'moderator']}><AnalyticsSection /></Guard>} />
              <Route path="settings" element={<Guard roles={['admin']}><SettingsSection /></Guard>} />
              <Route path="roles" element={<Guard roles={['admin']}><RolesSection /></Guard>} />
              <Route path="audit-logs" element={<Guard roles={['admin', 'moderator']}><AuditSection /></Guard>} />
              {/* Legacy aliases — old sub-routes keep working. */}
              <Route path="moderation" element={<Guard roles={['admin', 'moderator']}><ContentSection /></Guard>} />
              <Route path="reports" element={<Guard roles={['admin', 'moderator']}><ContentSection /></Guard>} />
              <Route path="business" element={<Guard roles={['admin', 'moderator']}><BusinessesSection /></Guard>} />
              <Route path="announcements" element={<Guard roles={['admin']}><SettingsSection /></Guard>} />
              <Route path="subscriptions" element={<Guard roles={['admin']}><BillingSection /></Guard>} />
              <Route path="api-keys" element={<Guard roles={['admin']}><IntegrationsSection /></Guard>} />
              <Route path="features" element={<Guard roles={['admin']}><SettingsSection /></Guard>} />
              <Route path="notifications" element={<Guard roles={['admin']}><SettingsSection /></Guard>} />
              <Route path="audit" element={<Guard roles={['admin', 'moderator']}><AuditSection /></Guard>} />
              <Route path="health" element={<Guard roles={['admin']}><AnalyticsSection /></Guard>} />
              <Route path="setup" element={<Guard roles={['admin']}><SetupSection /></Guard>} />
              <Route path="*" element={<EmptyState icon={<ShieldAlert size={26} />} title="Section not found" body="That admin section does not exist." action={<Link to="/admin"><Btn>Back to overview</Btn></Link>} />} />
            </Routes>
          </main>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Overview ---------------- */
function Overview() {
  const { state } = useStore()
  const [range, setRange] = useState<7 | 30 | 90>(30)
  const now = Date.now()
  const from = daysAgoIso(range)
  const prevFrom = new Date(now - range * 2 * 86400000).toISOString()
  const activeSubs = state.subscribers.filter((s) => s.active)
  const revenue = activeSubs.reduce((sum, s) => sum + (state.plans.find((p) => p.id === s.planId)?.priceMonthly ?? 0), 0)
  const usersNow = countIn(state.users, from)
  const usersPrev = countIn(state.users, prevFrom, from)
  const postsNow = countIn(state.posts, from)
  const postsPrev = countIn(state.posts, prevFrom, from)
  const msgsNow = countIn(state.messages, from)
  const msgsPrev = countIn(state.messages, prevFrom, from)
  const storageBytes = state.media.reduce((s, m) => s + m.sizeBytes, 0)
  const aiMessages = state.messages.length // no per-model usage counter in the store — estimate, labelled below
  const [startedAt] = useState(() => Date.now())
  const [uptimeSec, setUptimeSec] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setUptimeSec(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(t)
  }, [startedAt])
  const days = range
  const dailyPosts = Array.from({ length: days }, (_, i) => {
    const d = new Date(now - (days - 1 - i) * 86400000)
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString()
    const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).toISOString()
    return { label: d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2), value: countIn(state.posts, dayStart, dayEnd) }
  })
  const dailyUsers = Array.from({ length: days }, (_, i) => {
    const d = new Date(now - (days - 1 - i) * 86400000)
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString()
    const dayEnd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).toISOString()
    return { label: d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2), value: countIn(state.users, dayStart, dayEnd) }
  })
  const exportReport = () => downloadCsv(`musk-overview-${range}d.csv`, [
    ['metric', 'value', 'note'],
    ['total_users', state.users.length, 'live store data'],
    ['new_users_last_' + range + 'd', usersNow, 'by createdAt'],
    ['total_posts', state.posts.length, 'live store data'],
    ['posts_last_' + range + 'd', postsNow, 'by createdAt'],
    ['total_messages', state.messages.length, 'live store data'],
    ['communities', state.communities.length, 'live store data'],
    ['businesses', state.businesses.length, 'live store data'],
    ['live_sessions', state.liveRooms.filter((r) => r.live).length, 'live rooms currently live'],
    ['open_reports', state.reports.filter((r) => r.status === 'open').length, 'live store data'],
    ['monthly_revenue_usd', revenue.toFixed(2), 'sum of active subscribers x plan price'],
    ['media_storage_bytes', storageBytes, 'sum of media file sizes in the store'],
  ])
  return (
    <div>
      <PageHeader title="Overview" subtitle="Live numbers from the store — nothing here is invented." action={
        <div className="flex gap-2">
          <select value={range} aria-label="Date range" onChange={(e) => setRange(Number(e.target.value) as 7 | 30 | 90)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
            <option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option>
          </select>
          <Btn variant="secondary" onClick={exportReport}>Export CSV</Btn>
        </div>
      } />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total users" value={state.users.length} sub={`${state.users.filter((u) => u.status === 'active').length} active · ${usersNow} new in ${range}d (${pctChange(usersNow, usersPrev)} vs previous ${range}d)`} />
        <Stat label="Posts" value={state.posts.length} sub={`${postsNow} in ${range}d (${pctChange(postsNow, postsPrev)})`} />
        <Stat label="Messages" value={state.messages.length} sub={`${msgsNow} in ${range}d (${pctChange(msgsNow, msgsPrev)})`} />
        <Stat label="Communities" value={state.communities.length} sub={`${state.broadcastChannels.length} broadcast channels`} />
        <Stat label="Businesses" value={state.businesses.length} sub={`${state.businesses.filter((b) => b.verified).length} verified`} />
        <Stat label="Live sessions" value={state.liveRooms.filter((r) => r.live).length} sub={`${state.liveRooms.length} rooms total`} />
        <Stat label="Reports awaiting review" value={state.reports.filter((r) => r.status === 'open').length} sub={`${state.verificationRequests.filter((r) => r.status === 'pending').length} verifications pending`} />
        <Stat label="Monthly revenue" value={money(revenue)} sub="Active subscribers × plan price (live store data)" />
        <Stat label="AI usage (estimated)" value={aiMessages} sub="Messages in store; no per-model token counter exists — see AI page" />
        <Stat label="Media storage" value={fmtBytes(storageBytes)} sub={`${state.media.length} files in the store`} />
        <Stat label="System health (local)" value={uptimeSec < 60 ? `${uptimeSec}s uptime` : `${Math.floor(uptimeSec / 60)}m uptime`} sub="This browser session only — no server health endpoint yet" />
        <Stat label="Open tickets" value={state.tickets.filter((t) => t.status !== 'resolved').length} sub={`${state.tickets.length} tickets total`} />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="p-4"><BarChart data={dailyPosts} label={`Posts per day — last ${days} days (live store data)`} /></Card>
        <Card className="p-4"><BarChart data={dailyUsers} label={`New users per day — last ${days} days (live store data)`} /></Card>
        <Card className="p-4">
          <h2 className="mb-3 text-base font-bold">Recent activity</h2>
          {state.auditLog.slice(0, 6).map((e) => (
            <p key={e.id} className="border-b border-border py-2 text-sm last:border-0 dark:border-navy-700"><span className="font-semibold">{e.action}</span> — {e.detail} <span className="text-xs text-textgrey">· {timeAgo(e.createdAt)}</span></p>
          ))}
          {state.auditLog.length === 0 && <p className="text-sm text-textgrey">No audit entries yet.</p>}
          <Link to="/admin/audit-logs" className="mt-3 inline-block text-sm font-semibold text-royal hover:underline">View all audit logs →</Link>
        </Card>
        <Card className="p-4">
          <h2 className="mb-3 text-base font-bold">Needs attention</h2>
          <p className="text-sm"><Link to="/admin/content" className="font-semibold text-royal hover:underline">{state.reports.filter((r) => r.status === 'open').length} open reports</Link> · <Link to="/admin/users" className="font-semibold text-royal hover:underline">{state.verificationRequests.filter((r) => r.status === 'pending').length} pending verifications</Link> · <Link to="/admin/tickets" className="font-semibold text-royal hover:underline">{state.tickets.filter((t) => t.status === 'open').length} open tickets</Link> · <Link to="/admin/billing" className="font-semibold text-royal hover:underline">{state.invoices.filter((i) => i.status === 'failed').length} failed payments</Link></p>
          <p className="mt-3 text-sm text-textgrey">Zero states are honest: a count of 0 means the store really has none, not that data failed to load.</p>
        </Card>
      </div>
    </div>
  )
}

/* ---------------- Users ---------------- */
function UsersSection() {
  const { state, adminAction, pushToast, suspendUser, activateUser, verifyUser, setUserRole, decideVerification } = useStore()
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all')
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all')
  const [selected, setSelected] = useState<User | null>(null)
  const [suspendTarget, setSuspendTarget] = useState<User | null>(null)
  const filtered = state.users.filter((u) =>
    [u.displayName, u.username, u.email].join(' ').toLowerCase().includes(q.toLowerCase()) &&
    (statusFilter === 'all' || u.status === statusFilter) &&
    (roleFilter === 'all' || u.role === roleFilter))
  const pendingVerifications = state.verificationRequests.filter((r) => r.kind === 'user' && r.status === 'pending')
  const userAudit = selected ? state.auditLog.filter((e) => e.detail.toLowerCase().includes(selected.username.toLowerCase()) || e.detail.toLowerCase().includes(selected.displayName.toLowerCase())) : []
  return (
    <div>
      <PageHeader title="Users" subtitle={`${state.users.length} accounts · ${pendingVerifications.length} verification requests pending`} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by username, email or name…" className="max-w-sm" />
        <select value={statusFilter} aria-label="Filter by status" onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          <option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option>
        </select>
        <select value={roleFilter} aria-label="Filter by role" onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          <option value="all">All roles</option><option value="user">User</option><option value="moderator">Moderator</option><option value="support">Support</option><option value="admin">Admin</option>
        </select>
      </div>
      {pendingVerifications.length > 0 && (
        <Card className="mb-4 p-4">
          <h2 className="mb-2 text-base font-bold">Verification requests</h2>
          {pendingVerifications.map((r) => {
            const u = state.users.find((x) => x.id === r.userId)
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-3 border-b border-border py-2 last:border-0 dark:border-navy-700">
                <Avatar user={u} size={32} />
                <span className="flex-1 text-sm">{u?.displayName} (@{u?.username}) · {timeAgo(r.createdAt)}</span>
                <Btn onClick={() => { adminAction('approve_verification', r.id); decideVerification(r.id, true); pushToast({ title: 'Verification approved', kind: 'success' }) }}><Check size={14} /> Approve</Btn>
                <Btn variant="danger" onClick={() => { adminAction('reject_verification', r.id); decideVerification(r.id, false); pushToast({ title: 'Verification rejected', kind: 'success' }) }}>Reject</Btn>
              </div>
            )
          })}
        </Card>
      )}
      <div className="space-y-3">
        {filtered.map((u) => (
          <Card key={u.id} className="flex flex-wrap items-center gap-3 p-4">
            <button onClick={() => setSelected(u)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Open ${u.displayName}`}>
              <Avatar user={u} size={40} showOnline />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-semibold">{u.displayName} {u.verified && <VerifiedBadge />}</span>
                <span className="block truncate text-xs text-textgrey">@{u.username} · {u.email} · {u.followers.length} followers · joined {timeAgo(u.createdAt)}</span>
              </span>
            </button>
            <Badge tone={u.status === 'active' ? 'green' : 'rose'}>{u.status}</Badge>
            <Badge tone="slate">{u.role}</Badge>
            <select value={u.role} aria-label={`Role for ${u.displayName}`} onChange={(e) => { const r = e.target.value as Role; adminAction('set_user_role', `${u.username} → ${r}`); setUserRole(u.id, r); pushToast({ title: `Role updated to ${r}`, kind: 'success' }) }} className="rounded-[10px] border border-border bg-white px-2 py-2 text-sm dark:border-navy-700 dark:bg-navy-800">
              {(['user', 'moderator', 'support', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            {!u.verified && <Btn variant="outline" onClick={() => { adminAction('verify_user', u.username); verifyUser(u.id); pushToast({ title: `${u.displayName} verified`, kind: 'success' }) }}><Check size={14} /> Verify</Btn>}
            {u.status === 'active'
              ? <Btn variant="danger" onClick={() => setSuspendTarget(u)}>Suspend</Btn>
              : <Btn onClick={() => { adminAction('activate_user', u.username); activateUser(u.id); pushToast({ title: `${u.displayName} reactivated`, kind: 'success' }) }}>Activate</Btn>}
          </Card>
        ))}
        {filtered.length === 0 && <EmptyState icon={<Users size={26} />} title="No users match" body="Try a different search or filter." />}
      </div>
      <Note><strong>Deletion requests:</strong> the store has no deletion-request queue — account deletion is user-initiated via Settings (deleteAccount) and is not tracked here. If a user asks for deletion by email, handle it manually and log it with adminAction. <strong>Restrict:</strong> there is no store method to restrict (limit) a user short of suspension; suspension is the only enforcement available — do not present a restrict button that does nothing.</Note>
      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.displayName ?? 'User'} wide>
        {selected && (
          <div>
            <p className="text-sm text-textgrey">@{selected.username} · {selected.email} · {selected.role} · {selected.status} · {selected.followers.length} followers · {selected.following.length} following · joined {timeAgo(selected.createdAt)}</p>
            <h3 className="mb-2 mt-4 font-bold">Audit history for this user</h3>
            {userAudit.length === 0 && <p className="text-sm text-textgrey">No audit entries mention this user yet. Audit entries record the acting admin and a free-text detail; entries that do not name the user will not appear here.</p>}
            {userAudit.map((e) => <p key={e.id} className="border-b border-border py-2 text-sm last:border-0 dark:border-navy-700"><span className="font-semibold">{e.action}</span> — {e.detail} <span className="text-xs text-textgrey">· {timeAgo(e.createdAt)}</span></p>)}
          </div>
        )}
      </Modal>
      <Modal open={!!suspendTarget} onClose={() => setSuspendTarget(null)} title={`Suspend ${suspendTarget?.displayName ?? ''}?`}>
        <p className="text-sm text-textgrey">This account will be suspended and unable to use MUSK until reactivated.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setSuspendTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { if (!suspendTarget) return; adminAction('suspend_user', suspendTarget.username); suspendUser(suspendTarget.id); pushToast({ title: `${suspendTarget.displayName} suspended`, kind: 'success' }); setSuspendTarget(null) }}>Suspend account</Btn>
        </div>
      </Modal>
    </div>
  )
}

/* ---------------- Content moderation ---------------- */
function ContentSection() {
  const { state, adminAction, pushToast, removePost, resolveReport, deleteArticle, publishArticle, deleteMediaFile, deleteEvent, deleteBroadcast } = useStore()
  const [tab, setTab] = useState<'posts' | 'articles' | 'media' | 'events' | 'channels' | 'appeals'>('posts')
  const [q, setQ] = useState('')
  const reported = state.posts.filter((p) => p.reported)
  const author = (id: string) => state.users.find((u) => u.id === id)
  const reportFor = (postId: string) => state.reports.find((r) => r.targetId === postId && r.status === 'open')
  const tabs: { key: typeof tab; label: string }[] = [
    { key: 'posts', label: `Posts (${state.posts.length})` },
    { key: 'articles', label: `Articles (${state.articles.length})` },
    { key: 'media', label: `Media (${state.media.length})` },
    { key: 'events', label: `Events (${state.events.length})` },
    { key: 'channels', label: `Channels (${state.broadcastChannels.length})` },
    { key: 'appeals', label: `Appeals (${state.reports.filter((r) => r.status !== 'open').length})` },
  ]
  return (
    <div>
      <PageHeader title="Content moderation" subtitle={`${reported.length} reported posts in the queue · ${state.reports.filter((r) => r.status === 'open').length} open reports`} />
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Btn key={t.key} variant={tab === t.key ? 'primary' : 'secondary'} onClick={() => setTab(t.key)}>{t.label}</Btn>
        ))}
      </div>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search content…" className="mb-4 max-w-sm" />
      {tab === 'posts' && (
        <div>
          <h2 className="mb-2 text-base font-bold">Reported queue</h2>
          <div className="mb-6 space-y-3">
            {reported.map((p) => {
              const rep = reportFor(p.id)
              return (
                <Card key={p.id} className="p-4">
                  <p className="text-sm">{p.text}</p>
                  <p className="mt-1 text-xs text-textgrey">By {author(p.authorId)?.displayName ?? 'Unknown'} · {timeAgo(p.createdAt)}{rep ? ` · Reported by ${author(rep.reporterId)?.displayName ?? 'someone'}: ${rep.reason}` : ''}</p>
                  <div className="mt-3 flex gap-2">
                    <Btn variant="danger" onClick={() => { adminAction('remove_post', p.id); removePost(p.id); pushToast({ title: 'Post removed', kind: 'success' }) }}>Remove post</Btn>
                    {rep && <Btn variant="outline" onClick={() => { adminAction('dismiss_report', rep.id); resolveReport(rep.id, 'dismissed'); pushToast({ title: 'Report dismissed', kind: 'success' }) }}>Dismiss report</Btn>}
                  </div>
                </Card>
              )
            })}
            {reported.length === 0 && <p className="text-sm text-textgrey">Queue is clear.</p>}
          </div>
          <h2 className="mb-2 text-base font-bold">All posts</h2>
          <div className="space-y-3">
            {state.posts.filter((p) => p.text.toLowerCase().includes(q.toLowerCase())).slice(0, 30).map((p) => (
              <Card key={p.id} className="flex flex-wrap items-center gap-3 p-4">
                <p className="min-w-0 flex-1 text-sm">{p.text.slice(0, 160)}{p.text.length > 160 ? '…' : ''}</p>
                {p.reported && <Badge tone="amber">Reported</Badge>}
                <Btn variant="danger" onClick={() => { adminAction('remove_post', p.id); removePost(p.id); pushToast({ title: 'Post removed', kind: 'success' }) }}>Remove</Btn>
              </Card>
            ))}
          </div>
          <Note>Restore, warnings and notes: the store has no restore-post, warn-user or moderation-note method — removal is permanent in the demo store. Appeals are the dismissed/resolved reports listed under the Appeals tab; a user appeal is recorded by resolving or dismissing the report with a detail note via adminAction.</Note>
        </div>
      )}
      {tab === 'articles' && (
        <div className="space-y-3">
          {state.articles.filter((a) => a.title.toLowerCase().includes(q.toLowerCase())).map((a) => (
            <Card key={a.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1"><p className="font-semibold">{a.title}</p><p className="text-xs text-textgrey">{author(a.authorId)?.displayName} · {a.views} views · {a.likes.length} likes · {timeAgo(a.createdAt)}</p></div>
              <Badge tone={a.status === 'published' ? 'green' : 'slate'}>{a.status}</Badge>
              {a.status !== 'published' && <Btn onClick={() => { adminAction('publish_article', a.id); publishArticle(a.id); pushToast({ title: 'Article published', kind: 'success' }) }}>Publish</Btn>}
              <Btn variant="danger" onClick={() => { adminAction('delete_article', a.title); deleteArticle(a.id); pushToast({ title: 'Article deleted', kind: 'success' }) }}>Delete</Btn>
            </Card>
          ))}
          {state.articles.length === 0 && <EmptyState icon={<FileText size={26} />} title="No articles" body="No articles in the store yet." />}
        </div>
      )}
      {tab === 'media' && (
        <div className="space-y-3">
          {state.media.filter((m) => m.name.toLowerCase().includes(q.toLowerCase())).map((m) => (
            <Card key={m.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1"><p className="font-semibold">{m.name}</p><p className="text-xs text-textgrey">{m.kind} · {fmtBytes(m.sizeBytes)} · {author(m.ownerId)?.displayName ?? 'Unknown'} · {timeAgo(m.createdAt)}</p></div>
              <Btn variant="danger" onClick={() => { adminAction('delete_media', m.name); deleteMediaFile(m.id); pushToast({ title: 'Media file deleted', kind: 'success' }) }}>Delete</Btn>
            </Card>
          ))}
          {state.media.length === 0 && <EmptyState icon={<FileText size={26} />} title="No media" body="No media files in the store yet." />}
        </div>
      )}
      {tab === 'events' && (
        <div className="space-y-3">
          {state.events.filter((e) => e.title.toLowerCase().includes(q.toLowerCase())).map((e) => (
            <Card key={e.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1"><p className="font-semibold">{e.title}</p><p className="text-xs text-textgrey">{e.rsvpIds.length} RSVPs · {e.location || 'Online'} · {timeAgo(e.createdAt)}</p></div>
              <Btn variant="danger" onClick={() => { adminAction('delete_event', e.title); deleteEvent(e.id); pushToast({ title: 'Event deleted', kind: 'success' }) }}>Delete</Btn>
            </Card>
          ))}
          {state.events.length === 0 && <EmptyState icon={<FileText size={26} />} title="No events" body="No events in the store yet." />}
        </div>
      )}
      {tab === 'channels' && (
        <div className="space-y-3">
          {state.broadcastChannels.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())).map((c) => (
            <Card key={c.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1"><p className="font-semibold">{c.name}</p><p className="text-xs text-textgrey">{c.subscribers.length} subscribers · {c.posts.length} posts · {c.type} · {timeAgo(c.createdAt)}</p></div>
              <Btn variant="danger" onClick={() => { adminAction('delete_broadcast_channel', c.name); deleteBroadcast(c.id); pushToast({ title: 'Channel deleted', kind: 'success' }) }}>Delete</Btn>
            </Card>
          ))}
          {state.broadcastChannels.length === 0 && <EmptyState icon={<Megaphone size={26} />} title="No broadcast channels" body="No broadcast channels in the store yet." />}
        </div>
      )}
      {tab === 'appeals' && (
        <div className="space-y-3">
          {state.reports.filter((r) => r.status !== 'open').map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2"><Badge tone={r.status === 'resolved' ? 'green' : 'slate'}>{r.status}</Badge><Badge tone="slate">{r.targetType}</Badge><span className="text-xs text-textgrey">{timeAgo(r.createdAt)}</span></div>
              <p className="mt-2 text-sm">{r.reason}</p>
              <p className="mt-1 text-xs text-textgrey">Reported by {author(r.reporterId)?.displayName ?? 'Unknown'}. To reopen, resolve the underlying content again from the Posts tab — the store has no separate appeals queue.</p>
            </Card>
          ))}
          {state.reports.filter((r) => r.status !== 'open').length === 0 && <EmptyState icon={<Flag size={26} />} title="No resolved reports" body="Resolved or dismissed reports will appear here as the appeals record." />}
        </div>
      )}
    </div>
  )
}

/* ---------------- Communities ---------------- */
function CommunitiesSection() {
  const { state, adminAction, pushToast } = useStore()
  const [q, setQ] = useState('')
  const [suspendedIds, setSuspendedIds] = useState<string[]>([])
  const filtered = state.communities.filter((c) => `${c.name} ${c.description} ${c.category}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div>
      <PageHeader title="Communities" subtitle={`${state.communities.length} communities · ${state.communities.reduce((s, c) => s + c.members.length, 0)} total memberships`} />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search communities…" className="mb-4 max-w-sm" />
      <Note>Suspension here is a local admin-session flag (the store has no community-suspend method — see the gap list in Settings). It is recorded in the audit log but does not persist across a demo reset and does not hide the community in the app. Do not treat it as an enforced suspension.</Note>
      <div className="mt-4 space-y-3">
        {filtered.map((c) => {
          const suspended = suspendedIds.includes(c.id)
          const reports = state.reports.filter((r) => r.targetType === 'community' && r.targetId === c.id)
          return (
            <Card key={c.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{c.name} {c.isPrivate && <Badge tone="slate">private</Badge>}</p>
                <p className="text-xs text-textgrey">{c.members.length} members · {c.channels.length} channels · {c.category} · {reports.filter((r) => r.status === 'open').length} open reports · {timeAgo(c.createdAt)}</p>
              </div>
              <Badge tone={suspended ? 'rose' : 'green'}>{suspended ? 'Suspended (local)' : 'Active'}</Badge>
              <Btn variant={suspended ? 'primary' : 'danger'} onClick={() => {
                adminAction(suspended ? 'activate_community' : 'suspend_community', c.name)
                setSuspendedIds((prev) => suspended ? prev.filter((x) => x !== c.id) : [...prev, c.id])
                pushToast({ title: suspended ? `${c.name} reactivated (local flag)` : `${c.name} suspended (local flag — see note)`, kind: 'success' })
              }}>{suspended ? 'Activate' : 'Suspend'}</Btn>
            </Card>
          )
        })}
        {filtered.length === 0 && <EmptyState icon={<Users size={26} />} title="No communities match" body="Try a different search." />}
      </div>
    </div>
  )
}

/* ---------------- Businesses ---------------- */
function BusinessesSection() {
  const { state, adminAction, pushToast, decideVerification } = useStore()
  const [q, setQ] = useState('')
  const pending = state.verificationRequests.filter((r) => r.kind === 'business' && r.status === 'pending')
  const filtered = state.businesses.filter((b) => `${b.name} ${b.category} ${b.description}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div>
      <PageHeader title="Businesses" subtitle={`${state.businesses.length} businesses · ${pending.length} verification requests pending`} />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search businesses…" className="mb-4 max-w-sm" />
      {pending.length > 0 && (
        <Card className="mb-4 p-4">
          <h2 className="mb-2 text-base font-bold">Verification requests</h2>
          {pending.map((r) => {
            const biz = state.businesses.find((b) => b.ownerId === r.userId)
            const owner = state.users.find((u) => u.id === r.userId)
            return (
              <div key={r.id} className="flex flex-wrap items-center gap-3 border-b border-border py-2 last:border-0 dark:border-navy-700">
                <span className="flex-1 text-sm"><strong>{biz?.name ?? 'Business'}</strong> · {biz?.category} · Owner: {owner?.displayName ?? 'Unknown'} · {timeAgo(r.createdAt)}</span>
                <Btn onClick={() => { adminAction('approve_verification', r.id); decideVerification(r.id, true); pushToast({ title: 'Business verification approved', kind: 'success' }) }}><Check size={14} /> Approve</Btn>
                <Btn variant="danger" onClick={() => { adminAction('reject_verification', r.id); decideVerification(r.id, false); pushToast({ title: 'Business verification rejected', kind: 'success' }) }}>Reject</Btn>
              </div>
            )
          })}
        </Card>
      )}
      <div className="space-y-3">
        {filtered.map((b) => {
          const owner = state.users.find((u) => u.id === b.ownerId)
          const reports = state.reports.filter((r) => r.targetId === b.id || r.targetId === b.ownerId)
          return (
            <Card key={b.id} className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="flex-1 font-semibold">{b.name}</p>
                <Badge tone={b.verificationStatus === 'verified' ? 'green' : b.verificationStatus === 'pending' ? 'amber' : 'slate'}>{b.verificationStatus}</Badge>
                {b.verified && <VerifiedBadge />}
              </div>
              <p className="mt-1 text-sm text-textgrey">{b.category} · {b.description} · Owner: {owner?.displayName ?? 'Unknown'} · {b.teamMemberIds.length} team members · {b.announcements.length} announcements</p>
              <p className="mt-1 text-xs text-textgrey">{reports.length} report(s) naming this business or its owner ({reports.filter((r) => r.status === 'open').length} open). Disputes and fraud reports are tracked as reports — the store report type has no 'business' targetType, so business reports arrive as user/community reports; see the gap list in Settings.</p>
            </Card>
          )
        })}
        {filtered.length === 0 && <EmptyState icon={<Briefcase size={26} />} title="No businesses match" body="Try a different search." />}
      </div>
      <Note>Approval / restriction: verification is decided above via decideVerification. There is no store method to restrict a business or mark a dispute/fraud case — those are recorded in the audit log with adminAction and tracked through the reports queue.</Note>
    </div>
  )
}

/* ---------------- Support tickets ---------------- */
const TICKET_TEMPLATES = [
  { name: 'Upload help', text: 'Thanks for reporting this. Please try a smaller file (under 10 MB) and let us know the exact error message you see — we will check the upload service on our side.' },
  { name: 'Billing check', text: 'Thanks for flagging this. We have opened a billing review and will confirm the charge and any refund within one working day.' },
  { name: 'Verification update', text: 'Your verification request is in review. We will update you here as soon as a decision is made.' },
]

function TicketsSection() {
  const { state, adminAction, pushToast, replyTicket, setTicketStatus } = useStore()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [reply, setReply] = useState('')
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'in_progress' | 'resolved'>('all')
  const selected = state.tickets.find((t) => t.id === selectedId) ?? null
  const filtered = state.tickets.filter((t) => statusFilter === 'all' || t.status === statusFilter)
  const resolvedCount = state.tickets.filter((t) => t.status === 'resolved').length
  return (
    <div>
      <PageHeader title="Support tickets" subtitle={`${state.tickets.length} tickets · ${resolvedCount} resolved (${state.tickets.length ? Math.round((resolvedCount / state.tickets.length) * 100) : 0}% resolution rate, live store data)`} />
      <div className="mb-4 flex gap-2">
        <select value={statusFilter} aria-label="Filter tickets by status" onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          <option value="all">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
        </select>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-3">
          {filtered.map((t) => {
            const u = state.users.find((x) => x.id === t.userId)
            return (
              <Card key={t.id} className={`cursor-pointer p-4 ${selectedId === t.id ? 'ring-2 ring-royal' : ''}`} onClick={() => setSelectedId(t.id)}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={t.status === 'resolved' ? 'green' : t.status === 'in_progress' ? 'amber' : 'rose'}>{t.status.replace('_', ' ')}</Badge>
                  <Badge tone={t.priority === 'high' ? 'rose' : t.priority === 'low' ? 'slate' : 'slate'}>priority: {t.priority}</Badge>
                  <span className="text-xs text-textgrey">{t.category} · {timeAgo(t.createdAt)}</span>
                </div>
                <p className="mt-2 font-semibold">{t.subject}</p>
                <p className="text-sm text-textgrey">{u?.displayName ?? 'Unknown user'} · {t.messages.length} message(s)</p>
              </Card>
            )
          })}
          {filtered.length === 0 && <EmptyState icon={<Ticket size={26} />} title="No tickets" body="No tickets match this filter." />}
        </div>
        <div>
          {!selected && <EmptyState icon={<Ticket size={26} />} title="Select a ticket" body="Pick a ticket on the left to read it and reply as staff." />}
          {selected && (
            <Card className="p-4">
              <p className="font-bold">{selected.subject}</p>
              <p className="mt-1 text-xs text-textgrey">{state.users.find((u) => u.id === selected.userId)?.displayName} · {selected.category} · priority {selected.priority} (priority is stored on the ticket; the store has no set-priority method, so it cannot be changed from here)</p>
              <div className="mt-4 space-y-3">
                {selected.messages.map((m) => (
                  <div key={m.id} className="rounded-xl bg-mist p-3 text-sm dark:bg-navy-800">
                    <p className="text-xs font-semibold text-textgrey">{state.users.find((u) => u.id === m.authorId)?.displayName ?? 'Staff'} · {timeAgo(m.createdAt)}</p>
                    <p className="mt-1">{m.text}</p>
                  </div>
                ))}
              </div>
              <Label htmlFor="ticket-reply">Reply as staff</Label>
              <Textarea id="ticket-reply" rows={3} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply…" />
              <div className="mt-2 flex flex-wrap gap-2">
                {TICKET_TEMPLATES.map((t) => <Btn key={t.name} variant="secondary" onClick={() => setReply(t.text)}>{t.name}</Btn>)}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Btn onClick={() => {
                  if (!reply.trim()) { pushToast({ title: 'Write a reply first', kind: 'error' }); return }
                  adminAction('reply_ticket', `${selected.id}: staff reply`); replyTicket(selected.id, reply.trim()); pushToast({ title: 'Reply sent', kind: 'success' }); setReply('')
                }}>Send reply</Btn>
                <select value={selected.status} aria-label="Ticket status" onChange={(e) => { const s = e.target.value as typeof selected.status; adminAction('set_ticket_status', `${selected.id} → ${s}`); setTicketStatus(selected.id, s); pushToast({ title: `Ticket ${s.replace('_', ' ')}`, kind: 'success' }) }} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
                  <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
                </select>
              </div>
              <Label htmlFor="ticket-note">Internal note (local to this browser session)</Label>
              <Textarea id="ticket-note" rows={2} value={notes[selected.id] ?? ''} onChange={(e) => setNotes((prev) => ({ ...prev, [selected.id]: e.target.value }))} placeholder="Note for other staff — not sent to the user." />
              <Btn variant="secondary" className="mt-2" onClick={() => { adminAction('ticket_internal_note', selected.id); pushToast({ title: 'Internal note saved locally', kind: 'success' }) }}>Save note</Btn>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

/* ---------------- Billing ---------------- */
function BillingSection() {
  const { state, adminAction, pushToast, adminSetPlanPrice, addInvoice } = useStore()
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [codes, setCodes] = useState<{ code: string; pct: number }[]>([])
  const [newCode, setNewCode] = useState('')
  const [newPct, setNewPct] = useState('10')
  const [refundTarget, setRefundTarget] = useState<string | null>(null)
  const activeSubs = state.subscribers.filter((s) => s.active)
  const revenue = activeSubs.reduce((sum, s) => sum + (state.plans.find((p) => p.id === s.planId)?.priceMonthly ?? 0), 0)
  const paidTotal = state.invoices.filter((i) => i.status === 'paid').reduce((s, i) => s + i.amount, 0)
  const refundedTotal = state.invoices.filter((i) => i.status === 'refunded').reduce((s, i) => s + i.amount, 0)
  const failed = state.invoices.filter((i) => i.status === 'failed')
  return (
    <div>
      <PageHeader title="Billing" subtitle={`Monthly revenue ${money(revenue)} · ${activeSubs.length} active subscribers · invoiced paid ${money(paidTotal)} · refunded ${money(refundedTotal)} (live store data)`} action={<Btn variant="secondary" onClick={() => downloadCsv('musk-billing.csv', [['invoice_id', 'user', 'plan', 'amount_usd', 'status', 'created_at'], ...state.invoices.map((i) => [i.id, state.users.find((u) => u.id === i.userId)?.email ?? i.userId, state.plans.find((p) => p.id === i.planId)?.name ?? i.planId, i.amount, i.status, i.createdAt])])}>Export invoices CSV</Btn>} />
      <Note>No card details are stored or shown anywhere in this portal. The store holds no payment-method data at all — billing here is plans, subscribers and invoices only.</Note>
      <h2 className="mb-2 mt-6 text-base font-bold">Plans & pricing</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {state.plans.map((p) => (
          <Card key={p.id} className="p-4">
            <p className="font-bold">{p.name}</p>
            <p className="mt-1 text-2xl font-extrabold">{money(p.priceMonthly)}<span className="text-sm font-normal text-textgrey">/mo</span></p>
            <ul className="mt-2 space-y-1 text-sm text-textgrey">{p.features.map((f) => <li key={f}>· {f}</li>)}</ul>
            <p className="mt-2 text-xs text-textgrey">{state.subscribers.filter((s) => s.planId === p.id && s.active).length} active subscribers</p>
            <div className="mt-3 flex gap-2">
              <Input aria-label={`New price for ${p.name}`} type="number" min={0} step={0.5} value={prices[p.id] ?? String(p.priceMonthly)} onChange={(e) => setPrices((prev) => ({ ...prev, [p.id]: e.target.value }))} className="w-28" />
              <Btn onClick={() => {
                const v = Number(prices[p.id] ?? p.priceMonthly)
                if (!Number.isFinite(v) || v < 0) { pushToast({ title: 'Enter a valid price', kind: 'error' }); return }
                adminSetPlanPrice(p.id, v); pushToast({ title: `${p.name} price set to ${money(v)}/mo`, kind: 'success' })
              }}>Save price</Btn>
            </div>
          </Card>
        ))}
      </div>
      <h2 className="mb-2 mt-6 text-base font-bold">Entitlements</h2>
      <Card className="p-4">
        {state.plans.map((p) => (
          <p key={p.id} className="border-b border-border py-2 text-sm last:border-0 dark:border-navy-700"><strong>{p.name}:</strong> {(p.entitlements ?? p.features).join(' · ') || 'No entitlements listed.'}</p>
        ))}
        <p className="mt-2 text-xs text-textgrey">Entitlements are stored on each plan in the store and are shared with the user-facing Billing page (Settings → Billing), the Pricing page and the Premium page. There is no separate per-user entitlement override in the store.</p>
      </Card>
      <h2 className="mb-2 mt-6 text-base font-bold">Invoices</h2>
      <div className="space-y-2">
        {state.invoices.map((inv) => {
          const u = state.users.find((x) => x.id === inv.userId)
          const plan = state.plans.find((p) => p.id === inv.planId)
          return (
            <Card key={inv.id} className="flex flex-wrap items-center gap-3 p-3">
              <span className="flex-1 text-sm">{u?.displayName ?? 'Unknown'} · {plan?.name ?? inv.planId} · {money(inv.amount)} · {timeAgo(inv.createdAt)}</span>
              <Badge tone={inv.status === 'paid' ? 'green' : inv.status === 'failed' ? 'rose' : 'slate'}>{inv.status}</Badge>
              {inv.status === 'paid' && <Btn variant="outline" onClick={() => setRefundTarget(inv.id)}>Refund</Btn>}
            </Card>
          )
        })}
        {state.invoices.length === 0 && <EmptyState icon={<Wallet size={26} />} title="No invoices" body="No invoices in the store yet." />}
      </div>
      <h2 className="mb-2 mt-6 text-base font-bold">Failed payments ({failed.length})</h2>
      {failed.length === 0
        ? <p className="text-sm text-textgrey">No failed payments in the store.</p>
        : failed.map((i) => <p key={i.id} className="text-sm">{state.users.find((u) => u.id === i.userId)?.displayName} · {money(i.amount)} · {timeAgo(i.createdAt)} — retry is not automated; contact the user or re-issue an invoice.</p>)}
      <h2 className="mb-2 mt-6 text-base font-bold">Discount codes (local list)</h2>
      <Card className="p-4">
        <div className="flex flex-wrap gap-2">
          <Input value={newCode} onChange={(e) => setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))} placeholder="CODE10" className="w-40" />
          <Input aria-label="Discount percent" type="number" min={1} max={100} value={newPct} onChange={(e) => setNewPct(e.target.value)} className="w-24" />
          <Btn onClick={() => {
            if (!newCode.trim()) { pushToast({ title: 'Enter a code', kind: 'error' }); return }
            setCodes((prev) => [...prev, { code: newCode.trim(), pct: Number(newPct) || 10 }]); adminAction('create_discount_code', newCode.trim()); pushToast({ title: 'Discount code added (local only)', kind: 'success' }); setNewCode('')
          }}>Add code</Btn>
        </div>
        {codes.map((c) => (
          <p key={c.code} className="mt-2 flex items-center gap-3 text-sm"><strong>{c.code}</strong> — {c.pct}% off <Btn variant="ghost" onClick={() => { setCodes((prev) => prev.filter((x) => x.code !== c.code)); adminAction('delete_discount_code', c.code) }}>Delete</Btn></p>
        ))}
        {codes.length === 0 && <p className="mt-2 text-sm text-textgrey">No discount codes yet. Codes are kept in this page only — the store has no discount-code field, so they are not applied at checkout.</p>}
      </Card>
      <Modal open={!!refundTarget} onClose={() => setRefundTarget(null)} title="Record a refund?">
        <p className="text-sm text-textgrey">Invoices have no update method in the store, so a refund is recorded as a new refund invoice entry for the same user, plan and amount, and the original stays as paid. The actual money movement must happen in the payment provider — this portal never touches card details.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setRefundTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => {
            const inv = state.invoices.find((i) => i.id === refundTarget)
            if (inv) { addInvoice(inv.userId, inv.planId, inv.amount, 'refunded'); adminAction('record_refund', `${inv.id} ${money(inv.amount)}`); pushToast({ title: 'Refund recorded as a refund invoice', kind: 'success' }) }
            setRefundTarget(null)
          }}>Record refund</Btn>
        </div>
      </Modal>
    </div>
  )
}

/* ---------------- AI admin ---------------- */
function AiSection() {
  const { state, adminAction, pushToast, setAiSettings } = useStore()
  const [spendCap, setSpendCap] = useState('50')
  const [perUserCap, setPerUserCap] = useState('1000')
  const [fallbackModel, setFallbackModel] = useState(state.ai.models[1] ?? state.ai.defaultModel)
  // No token counter exists in the store. Usage is estimated from activity:
  // every message/post is a rough proxy, labelled as such — never presented as billed usage.
  const estimatedRequests = state.messages.length + state.posts.length
  const estimatedTokens = estimatedRequests * 400
  const estimatedCost = (estimatedTokens / 1_000_000) * 3 // $3 / 1M tokens, illustrative rate only
  return (
    <div>
      <PageHeader title="AI" subtitle="OpenRouter configuration. API keys are never entered, stored or shown here — the key is server-side only in production and memory-only in the demo." />
      <Note>Secrets are never returned or shown on this page. The demo aiKey lives in memory only and this page deliberately does not read it.</Note>
      <Card className="mt-4 space-y-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="font-semibold">AI assistant enabled</p><p className="text-xs text-textgrey">When off, the AI page shows an unavailable message.</p></div>
          <Toggle checked={state.ai.enabled} onChange={(v) => { adminAction('set_ai_enabled', String(v)); setAiSettings({ enabled: v }); pushToast({ title: v ? 'AI assistant enabled' : 'AI assistant disabled', kind: 'success' }) }} label="AI assistant enabled" />
        </div>
        <div>
          <Label htmlFor="ai-default-model">Default model</Label>
          <select id="ai-default-model" value={state.ai.defaultModel} onChange={(e) => { adminAction('set_ai_default_model', e.target.value); setAiSettings({ defaultModel: e.target.value }); pushToast({ title: 'Default model updated', kind: 'success' }) }} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
            {state.ai.models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="ai-temp">Temperature: {state.ai.temperature.toFixed(2)}</Label>
          <input id="ai-temp" type="range" min={0} max={1} step={0.05} value={state.ai.temperature} onChange={(e) => { const v = Number(e.target.value); adminAction('set_ai_temperature', String(v)); setAiSettings({ temperature: v }) }} className="w-full" />
          <p className="text-xs text-textgrey">Lower is more focused, higher is more creative.</p>
        </div>
        <div>
          <Label htmlFor="ai-fallback">Fallback model (local admin note — not a store field)</Label>
          <select id="ai-fallback" value={fallbackModel} onChange={(e) => setFallbackModel(e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
            {state.ai.models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <p className="mt-1 text-xs text-textgrey">If the default model fails, the Worker should retry with this model. The store has no fallback-model field — this choice is a local note until the backend adds one.</p>
        </div>
      </Card>
      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Estimated requests" value={estimatedRequests} sub="Messages + posts (proxy only)" />
        <Stat label="Estimated tokens" value={estimatedTokens.toLocaleString()} sub="~400 tokens per request — estimate" />
        <Stat label="Estimated cost" value={money(estimatedCost)} sub="At an illustrative $3 / 1M tokens — not a bill" />
        <Stat label="Latency / cost monitoring" value="Not measured" sub="No usage log exists in the store" />
      </div>
      <Card className="mt-5 p-4">
        <h2 className="mb-3 text-base font-bold">Quotas & spending limits (local draft)</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div><Label htmlFor="ai-spend-cap">Monthly spending cap (USD)</Label><Input id="ai-spend-cap" type="number" min={0} value={spendCap} onChange={(e) => setSpendCap(e.target.value)} /></div>
          <div><Label htmlFor="ai-user-cap">Per-user daily requests</Label><Input id="ai-user-cap" type="number" min={0} value={perUserCap} onChange={(e) => setPerUserCap(e.target.value)} /></div>
        </div>
        <Btn className="mt-3" onClick={() => { adminAction('set_ai_limits_draft', `cap $${spendCap}, ${perUserCap}/user/day`); pushToast({ title: 'Limits saved as a local draft — no store field exists to enforce them', kind: 'success' }) }}>Save limits (draft)</Btn>
        <p className="mt-2 text-xs text-textgrey">Per-feature models, prompts and enforced quotas have no store fields. The AI page uses the single default model for every feature today.</p>
      </Card>
      <h2 className="mb-2 mt-6 text-base font-bold">Available models</h2>
      <div className="flex flex-wrap gap-2">
        {state.ai.models.map((m) => <Badge key={m} tone={m === state.ai.defaultModel ? 'green' : 'slate'}>{m}{m === state.ai.defaultModel ? ' · default' : ''}</Badge>)}
      </div>
    </div>
  )
}

/* ---------------- Integrations ---------------- */
function IntegrationsSection() {
  const { state, adminAction, pushToast, generateApiKey, revokeApiKey, registerDevApp, suspendDevApp, createWebhook, toggleWebhook, deleteWebhook } = useStore()
  const [keyName, setKeyName] = useState('')
  const [onceKey, setOnceKey] = useState<string | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<string | null>(null)
  const [appName, setAppName] = useState('')
  const [appDesc, setAppDesc] = useState('')
  const [appRedirect, setAppRedirect] = useState('')
  const [whUrl, setWhUrl] = useState('')
  const [whApp, setWhApp] = useState('')
  const [whEvents, setWhEvents] = useState('post.created')
  return (
    <div>
      <PageHeader title="Integrations" subtitle="API keys, developer apps and webhooks. Secrets are shown once only." />
      <h2 className="mb-2 text-base font-bold">API keys</h2>
      <Card className="flex flex-wrap gap-2 p-4">
        <Input value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="Key name, e.g. Mobile app" className="flex-1" />
        <Btn onClick={() => {
          if (!keyName.trim()) { pushToast({ title: 'Enter a name for the key', kind: 'error' }); return }
          const plain = generateApiKey(keyName.trim()); adminAction('generate_api_key', keyName.trim()); setOnceKey(plain); setKeyName(''); pushToast({ title: 'API key generated', kind: 'success' })
        }}><KeyRound size={16} /> Generate key</Btn>
      </Card>
      {onceKey && (
        <Card className="mt-4 border-amber-500/50 bg-amber-50 p-4 dark:bg-amber-950/40">
          <p className="font-semibold text-amber-800 dark:text-amber-200">Copy it now — it won&apos;t be shown again.</p>
          <p className="mt-2 break-all rounded-lg bg-navy-950 p-3 font-mono text-sm text-white">{onceKey}</p>
          <div className="mt-3 flex gap-2">
            <Btn variant="secondary" onClick={() => { navigator.clipboard?.writeText(onceKey); pushToast({ title: 'Key copied', kind: 'success' }) }}><Copy size={14} /> Copy</Btn>
            <Btn variant="ghost" onClick={() => setOnceKey(null)}>Dismiss</Btn>
          </div>
        </Card>
      )}
      <div className="mt-4 space-y-3">
        {state.apiKeys.map((k) => (
          <Card key={k.id} className="flex flex-wrap items-center gap-3 p-4">
            <KeyRound size={18} className="text-textgrey" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{k.name} <span className="font-mono text-sm text-textgrey">{k.prefix}…</span></p>
              <p className="text-xs text-textgrey">Created {timeAgo(k.createdAt)}{k.lastUsedAt ? ` · Last used ${timeAgo(k.lastUsedAt)}` : ' · Never used'}</p>
            </div>
            <Badge tone={k.revoked ? 'rose' : 'green'}>{k.revoked ? 'Revoked' : 'Active'}</Badge>
            {!k.revoked && <Btn variant="danger" onClick={() => setRevokeTarget(k.id)}>Revoke</Btn>}
          </Card>
        ))}
        {state.apiKeys.length === 0 && <EmptyState icon={<KeyRound size={26} />} title="No API keys" body="Generate your first key above." />}
      </div>

      <h2 className="mb-2 mt-8 text-base font-bold">Developer apps</h2>
      <Card className="space-y-3 p-4">
        <Input value={appName} onChange={(e) => setAppName(e.target.value)} placeholder="App name" />
        <Input value={appDesc} onChange={(e) => setAppDesc(e.target.value)} placeholder="What does this app do?" />
        <Input value={appRedirect} onChange={(e) => setAppRedirect(e.target.value)} placeholder="Redirect URI, e.g. https://example.com/auth/callback" />
        <Btn onClick={() => {
          if (!appName.trim() || !appRedirect.trim()) { pushToast({ title: 'App name and redirect URI are required', kind: 'error' }); return }
          const r = registerDevApp(appName.trim(), appDesc.trim(), [appRedirect.trim()], ['read:profile', 'read:posts']); adminAction('register_dev_app', appName.trim()); pushToast({ title: `App registered — client ID ${r.clientId}`, kind: 'success' }); setAppName(''); setAppDesc(''); setAppRedirect('')
        }}>Register app</Btn>
        <p className="text-xs text-textgrey">New apps get scopes read:profile and read:posts by default. Scopes are set at registration; the store has no scope-edit method.</p>
      </Card>
      <div className="mt-4 space-y-3">
        {state.devApps.map((a) => (
          <Card key={a.id} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{a.name}</p>
              <p className="text-xs text-textgrey font-mono">{a.clientId} · {a.scopes.join(', ')} · {a.redirectUris.join(', ')} · {timeAgo(a.createdAt)}</p>
            </div>
            <Badge tone={a.status === 'active' ? 'green' : 'rose'}>{a.status}</Badge>
            {a.status === 'active' && <Btn variant="danger" onClick={() => { adminAction('suspend_dev_app', a.name); suspendDevApp(a.id); pushToast({ title: 'App suspended', kind: 'success' }) }}>Suspend</Btn>}
          </Card>
        ))}
        {state.devApps.length === 0 && <p className="text-sm text-textgrey">No developer apps registered yet.</p>}
      </div>

      <h2 className="mb-2 mt-8 text-base font-bold">Webhooks</h2>
      <Card className="space-y-3 p-4">
        <Input value={whUrl} onChange={(e) => setWhUrl(e.target.value)} placeholder="Webhook URL, e.g. https://example.com/webhooks/musk" />
        <div className="flex flex-wrap gap-2">
          <select value={whApp} aria-label="App for webhook" onChange={(e) => setWhApp(e.target.value)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
            <option value="">No app (platform webhook)</option>
            {state.devApps.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <Input value={whEvents} onChange={(e) => setWhEvents(e.target.value)} placeholder="Events, comma separated" className="flex-1" />
        </div>
        <Btn onClick={() => {
          if (!whUrl.trim()) { pushToast({ title: 'Enter a webhook URL', kind: 'error' }); return }
          createWebhook(whApp || '', whUrl.trim(), whEvents.split(',').map((s) => s.trim()).filter(Boolean)); adminAction('create_webhook', whUrl.trim()); pushToast({ title: 'Webhook created', kind: 'success' }); setWhUrl('')
        }}>Create webhook</Btn>
      </Card>
      <div className="mt-4 space-y-3">
        {state.webhooks.map((w) => (
          <Card key={w.id} className="flex flex-wrap items-center gap-3 p-4">
            <Webhook size={18} className="text-textgrey" />
            <div className="min-w-0 flex-1">
              <p className="break-all font-semibold">{w.url}</p>
              <p className="text-xs text-textgrey">{w.events.join(', ')} · {w.deliveries.length} deliveries ({w.deliveries.filter((d) => d.status === 'delivered').length} delivered, {w.deliveries.filter((d) => d.status === 'failed').length} failed)</p>
            </div>
            <Badge tone={w.active ? 'green' : 'slate'}>{w.active ? 'Active' : 'Paused'}</Badge>
            <Btn variant="outline" onClick={() => { adminAction('toggle_webhook', w.id); toggleWebhook(w.id); pushToast({ title: w.active ? 'Webhook paused' : 'Webhook resumed', kind: 'success' }) }}>{w.active ? 'Pause' : 'Resume'}</Btn>
            <Btn variant="danger" onClick={() => { adminAction('delete_webhook', w.id); deleteWebhook(w.id); pushToast({ title: 'Webhook deleted', kind: 'success' }) }}>Delete</Btn>
          </Card>
        ))}
        {state.webhooks.length === 0 && <p className="text-sm text-textgrey">No webhooks yet.</p>}
      </div>
      <Modal open={!!revokeTarget} onClose={() => setRevokeTarget(null)} title="Revoke this API key?">
        <p className="text-sm text-textgrey">Anything using this key will stop working immediately. This cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setRevokeTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { if (!revokeTarget) return; adminAction('revoke_api_key', revokeTarget); revokeApiKey(revokeTarget); pushToast({ title: 'API key revoked', kind: 'success' }); setRevokeTarget(null) }}>Revoke key</Btn>
        </div>
      </Modal>
    </div>
  )
}

/* ---------------- Analytics (read-only) ---------------- */
function AnalyticsSection() {
  const { state } = useStore()
  const now = Date.now()
  const days = 14
  const daily = (items: { createdAt: string }[]) => Array.from({ length: days }, (_, i) => {
    const d = new Date(now - (days - 1 - i) * 86400000)
    const s = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toISOString()
    const e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).toISOString()
    return { label: d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2), value: countIn(items, s, e) }
  })
  const topCommunities = [...state.communities].sort((a, b) => b.members.length - a.members.length).slice(0, 5)
  const revenueByPlan = state.plans.map((p) => ({
    plan: p.name,
    subscribers: state.subscribers.filter((s) => s.planId === p.id && s.active).length,
    revenue: state.subscribers.filter((s) => s.planId === p.id && s.active).length * p.priceMonthly,
  }))
  return (
    <div>
      <PageHeader title="Analytics" subtitle="Read-only. Every number below is computed from live store data — no sample analytics are shown." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Users" value={state.users.length} sub={`${state.users.filter((u) => u.createdAt >= daysAgoIso(30)).length} joined in 30d`} />
        <Stat label="Posts" value={state.posts.length} sub={`${state.posts.filter((p) => p.createdAt >= daysAgoIso(30)).length} in 30d`} />
        <Stat label="Messages" value={state.messages.length} sub={`${state.messages.filter((m) => m.createdAt >= daysAgoIso(30)).length} in 30d`} />
        <Stat label="Engagement" value={state.posts.reduce((s, p) => s + p.likes.length + p.comments.length + p.reposts.length, 0)} sub="Likes + comments + reposts, all time" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="p-4"><BarChart data={daily(state.posts)} label="Posts per day — last 14 days" /></Card>
        <Card className="p-4"><BarChart data={daily(state.messages)} label="Messages per day — last 14 days" /></Card>
        <Card className="p-4"><BarChart data={daily(state.users)} label="New users per day — last 14 days" /></Card>
        <Card className="p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-textgrey">Revenue by plan (live store data)</p>
          {revenueByPlan.map((r) => (
            <p key={r.plan} className="flex justify-between border-b border-border py-2 text-sm last:border-0 dark:border-navy-700"><span>{r.plan} · {r.subscribers} subscribers</span><strong>{money(r.revenue)}/mo</strong></p>
          ))}
        </Card>
        <Card className="p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-textgrey">Largest communities</p>
          {topCommunities.map((c) => (
            <p key={c.id} className="flex justify-between border-b border-border py-2 text-sm last:border-0 dark:border-navy-700"><span>{c.name}</span><strong>{c.members.length} members</strong></p>
          ))}
          {topCommunities.length === 0 && <p className="text-sm text-textgrey">No communities yet.</p>}
        </Card>
        <Card className="p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-textgrey">Content mix (live store data)</p>
          <p className="py-1 text-sm">Articles: {state.articles.length} · Events: {state.events.length} · Moments: {state.moments.length} · Live rooms: {state.liveRooms.length} · Broadcast channels: {state.broadcastChannels.length} · Media files: {state.media.length}</p>
          <p className="py-1 text-sm">Bots: {state.bots.length} · Developer apps: {state.devApps.length} · Webhooks: {state.webhooks.length}</p>
        </Card>
      </div>
    </div>
  )
}

/* ---------------- Platform settings ---------------- */
const STORE_GAPS = [
  'Platform name / logo / tagline — no store field; kept as a local draft below.',
  'Maintenance mode and registration on/off — no store field; local draft only.',
  'Email / notification provider config — no store field; local draft only.',
  'File size limits and verification requirements — no store field; local draft only.',
  'Terms / privacy versions — no store field; local draft only.',
  'Rate limits — enforced by the Worker (100 req/min per IP), not by a store setting.',
  'Community suspension — no store method; Communities uses a local flag.',
  'User restriction short of suspension — no store method; suspension only.',
  'Report targetType "business" — the store type only allows post / user / community.',
  'Ticket priority changes, per-feature AI models, enforced AI quotas, discount codes, custom-role login — no store methods/fields.',
]

function SettingsSection() {
  const { state, adminAction, pushToast, publishAnnouncement, sendBroadcast, setFeatureFlag, setTheme, setAccent, resetDemoData } = useStore()
  const [draft, setDraft] = useState({ name: 'MUSK', tagline: 'Everything connects', maintenance: false, registrationOpen: true, maxFileMb: '10', emailFrom: 'noreply@musk.app', termsVersion: '1.0', privacyVersion: '1.0', defaultLanguage: 'en' })
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [bcTitle, setBcTitle] = useState('')
  const [bcBody, setBcBody] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const set = (k: keyof typeof draft, v: string | boolean) => setDraft((d) => ({ ...d, [k]: v }))
  return (
    <div>
      <PageHeader title="Platform settings" subtitle="What the store supports is saved for real; everything else is a clearly-labelled local draft — see the gap list at the bottom." />
      <Card className="space-y-4 p-4">
        <h2 className="text-base font-bold">Platform (local draft — no store field)</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div><Label htmlFor="set-name">Platform name</Label><Input id="set-name" value={draft.name} onChange={(e) => set('name', e.target.value)} /></div>
          <div><Label htmlFor="set-tagline">Tagline</Label><Input id="set-tagline" value={draft.tagline} onChange={(e) => set('tagline', e.target.value)} /></div>
          <div><Label htmlFor="set-email">Email sender address</Label><Input id="set-email" value={draft.emailFrom} onChange={(e) => set('emailFrom', e.target.value)} /></div>
          <div><Label htmlFor="set-file">Max file size (MB)</Label><Input id="set-file" type="number" min={1} value={draft.maxFileMb} onChange={(e) => set('maxFileMb', e.target.value)} /></div>
          <div><Label htmlFor="set-terms">Terms version</Label><Input id="set-terms" value={draft.termsVersion} onChange={(e) => set('termsVersion', e.target.value)} /></div>
          <div><Label htmlFor="set-privacy">Privacy version</Label><Input id="set-privacy" value={draft.privacyVersion} onChange={(e) => set('privacyVersion', e.target.value)} /></div>
          <div><Label htmlFor="set-lang">Default language</Label>
            <select id="set-lang" value={draft.defaultLanguage} onChange={(e) => set('defaultLanguage', e.target.value)} className="w-full rounded-[10px] border border-border bg-white px-3.5 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
              <option value="en">English</option><option value="es">Spanish</option><option value="fr">French</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm font-semibold"><Toggle checked={draft.maintenance} onChange={(v) => set('maintenance', v)} label="Maintenance mode" /> Maintenance mode (draft)</label>
          <label className="flex items-center gap-2 text-sm font-semibold"><Toggle checked={draft.registrationOpen} onChange={(v) => set('registrationOpen', v)} label="Registration open" /> Registration open (draft)</label>
        </div>
        <Btn onClick={() => { adminAction('save_platform_settings_draft', draft.name); pushToast({ title: 'Draft saved locally — these settings have no store field yet', kind: 'success' }) }}>Save platform draft</Btn>
      </Card>

      <Card className="mt-5 space-y-4 p-4">
        <h2 className="text-base font-bold">Theme (saved in the store)</h2>
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm font-semibold">Theme
            <select value={state.settings.theme} aria-label="Theme" onChange={(e) => { setTheme(e.target.value as 'dark' | 'light'); adminAction('set_theme', e.target.value) }} className="rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800">
              <option value="light">Light (default)</option><option value="dark">Dark (deep navy)</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">Accent
            <select value={state.settings.accent} aria-label="Accent" onChange={(e) => { setAccent(e.target.value as 'navy' | 'royal' | 'slate'); adminAction('set_accent', e.target.value) }} className="rounded-[10px] border border-border bg-white px-3 py-2 text-sm dark:border-navy-700 dark:bg-navy-800">
              <option value="navy">Navy</option><option value="royal">Royal blue</option><option value="slate">Slate</option>
            </select>
          </label>
        </div>
      </Card>

      <Card className="mt-5 p-4">
        <h2 className="mb-3 text-base font-bold">Feature flags — these gate the user app (Layout already checks them)</h2>
        <div className="divide-y divide-border dark:divide-navy-700">
          {(Object.keys(state.featureFlags) as (keyof FeatureFlags)[]).map((key) => (
            <div key={key} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div><p className="font-semibold">{FLAG_LABELS[key]}</p><p className="text-xs text-textgrey">{FEATURE_DESCRIPTIONS[key]}</p></div>
              <Toggle checked={state.featureFlags[key]} onChange={(v) => { adminAction('set_feature_flag', `${key}=${v}`); setFeatureFlag(key, v); pushToast({ title: `${FLAG_LABELS[key]} ${v ? 'enabled' : 'disabled'}`, kind: 'success' }) }} label={FLAG_LABELS[key]} />
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-5 p-4">
        <h2 className="mb-3 text-base font-bold">Announcements</h2>
        <Label htmlFor="ann-title">Title</Label>
        <Input id="ann-title" value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Announcement title" className="mb-3" />
        <Label htmlFor="ann-body">Body</Label>
        <Textarea id="ann-body" rows={3} value={annBody} onChange={(e) => setAnnBody(e.target.value)} placeholder="What should everyone know?" />
        <Btn className="mt-3" onClick={() => {
          if (!annTitle.trim() || !annBody.trim()) { pushToast({ title: 'Title and body are required', kind: 'error' }); return }
          adminAction('publish_announcement', annTitle.trim()); publishAnnouncement(annTitle.trim(), annBody.trim()); pushToast({ title: 'Announcement published', kind: 'success' }); setAnnTitle(''); setAnnBody('')
        }}><Megaphone size={16} /> Publish announcement</Btn>
        <div className="mt-4 space-y-2">
          {state.announcements.slice(0, 5).map((a) => <p key={a.id} className="text-sm"><strong>{a.title}</strong> — {a.body} <span className="text-xs text-textgrey">· {timeAgo(a.createdAt)}</span></p>)}
        </div>
      </Card>

      <Card className="mt-5 p-4">
        <h2 className="mb-3 text-base font-bold">Broadcast to all users</h2>
        <Label htmlFor="bc-title">Title</Label>
        <Input id="bc-title" value={bcTitle} onChange={(e) => setBcTitle(e.target.value)} placeholder="Broadcast title" className="mb-3" />
        <Label htmlFor="bc-body">Body</Label>
        <Textarea id="bc-body" rows={3} value={bcBody} onChange={(e) => setBcBody(e.target.value)} placeholder="Message for all users…" />
        <Btn className="mt-3" onClick={() => {
          if (!bcTitle.trim() || !bcBody.trim()) { pushToast({ title: 'Title and body are required', kind: 'error' }); return }
          adminAction('send_broadcast', bcTitle.trim()); sendBroadcast(bcTitle.trim(), bcBody.trim()); pushToast({ title: `Broadcast sent to ${state.users.length} users`, kind: 'success' }); setBcTitle(''); setBcBody('')
        }}><Bell size={16} /> Send broadcast</Btn>
        <p className="mt-2 text-xs text-textgrey">{state.notifications.length} notifications in the store · {state.announcements.length} announcements published.</p>
      </Card>

      <Card className="mt-5 p-4">
        <h2 className="mb-2 text-base font-bold">Store gaps — for the coordinator</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-textgrey">{STORE_GAPS.map((g) => <li key={g}>{g}</li>)}</ul>
      </Card>

      <Card className="mt-5 p-4">
        <p className="font-semibold">Reset demo data</p>
        <p className="mt-1 text-sm text-textgrey">Restores the original demo users, posts, messages and settings. This cannot be undone.</p>
        <Btn variant="danger" className="mt-3" onClick={() => setConfirmReset(true)}>Reset demo data</Btn>
      </Card>
      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset all demo data?">
        <p className="text-sm text-textgrey">Everything in the demo will be restored to its original state. Any changes you made will be lost.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { adminAction('reset_demo_data', 'demo reset'); resetDemoData(); pushToast({ title: 'Demo data reset', kind: 'success' }); setConfirmReset(false) }}>Reset demo data</Btn>
        </div>
      </Modal>
    </div>
  )
}

/* ---------------- Roles & permissions ---------------- */
const ROLE_MATRIX: { name: string; scope: string; sections: string; loginRole: string }[] = [
  { name: 'Super Admin', scope: 'Everything', sections: 'All sections', loginRole: 'admin' },
  { name: 'Platform Admin', scope: 'Everything except first-admin setup', sections: 'All sections', loginRole: 'admin' },
  { name: 'Moderator', scope: 'Content, communities, audit (read)', sections: 'Overview, Content, Communities, Audit logs', loginRole: 'moderator' },
  { name: 'Support Agent', scope: 'Users (read/suspend), tickets', sections: 'Overview, Users, Support tickets', loginRole: 'support' },
  { name: 'Finance Admin', scope: 'Billing only', sections: 'Billing', loginRole: '— custom role, no login role yet' },
  { name: 'Community Manager', scope: 'Communities and content', sections: 'Overview, Content, Communities', loginRole: 'moderator (closest match)' },
  { name: 'Developer Admin', scope: 'Integrations and developer apps', sections: 'Integrations', loginRole: 'admin (closest match)' },
  { name: 'Analyst', scope: 'Analytics read-only', sections: 'Analytics (read-only)', loginRole: '— custom role, no login role yet' },
]

function RolesSection() {
  const { state, adminAction, pushToast, setAdminRole } = useStore()
  const [customRoles, setCustomRoles] = useState<{ name: string; perms: string[] }[]>([])
  const [newRole, setNewRole] = useState('')
  const [perms, setPerms] = useState<string[]>([])
  const allPerms = ['users', 'content', 'communities', 'businesses', 'billing', 'ai', 'integrations', 'analytics', 'settings', 'audit']
  return (
    <div>
      <PageHeader title="Roles & permissions" subtitle="Assign a login role below, or create a custom role (stored in this page + audit log)." />
      <Note>Finance Admin and Analyst have no login role in the store — User.role is only 'user' | 'admin' | 'moderator' | 'support'. Until the store adds those roles, Finance/Analyst exist as documented custom roles only and cannot sign in with those permissions.</Note>
      <Card className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead><tr className="border-b border-border text-xs uppercase tracking-wide text-textgrey dark:border-navy-700"><th className="px-4 py-3">Role</th><th className="px-4 py-3">Scope</th><th className="px-4 py-3">Sections</th><th className="px-4 py-3">Login role</th></tr></thead>
          <tbody>{ROLE_MATRIX.map((r) => <tr key={r.name} className="border-b border-border last:border-0 dark:border-navy-700"><td className="px-4 py-2.5 font-semibold">{r.name}</td><td className="px-4 py-2.5">{r.scope}</td><td className="px-4 py-2.5">{r.sections}</td><td className="px-4 py-2.5 text-textgrey">{r.loginRole}</td></tr>)}</tbody>
        </table>
      </Card>
      <h2 className="mb-2 mt-6 text-base font-bold">Assign a login role</h2>
      <div className="space-y-2">
        {state.users.filter((u) => u.role !== 'user').map((u) => (
          <Card key={u.id} className="flex flex-wrap items-center gap-3 p-3">
            <Avatar user={u} size={32} /><span className="flex-1 text-sm">{u.displayName} (@{u.username})</span>
            <select value={u.role} aria-label={`Admin role for ${u.displayName}`} onChange={(e) => { const r = e.target.value as Role; adminAction('set_admin_role', `${u.username} → ${r}`); setAdminRole(u.id, r); pushToast({ title: `Role updated to ${r}`, kind: 'success' }) }} className="rounded-[10px] border border-border bg-white px-2 py-2 text-sm dark:border-navy-700 dark:bg-navy-800">
              {(['user', 'moderator', 'support', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </Card>
        ))}
        <p className="text-xs text-textgrey">Only users who already hold a staff role are listed here; any user can be promoted from the Users page.</p>
      </div>
      <h2 className="mb-2 mt-6 text-base font-bold">Custom roles (local)</h2>
      <Card className="p-4">
        <div className="flex flex-wrap gap-2"><Input value={newRole} onChange={(e) => setNewRole(e.target.value)} placeholder="New role name, e.g. Events Moderator" className="flex-1" /></div>
        <div className="mt-3 flex flex-wrap gap-2">
          {allPerms.map((p) => (
            <button key={p} type="button" onClick={() => setPerms((prev) => prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p])} className={`rounded-full border px-3 py-1 text-xs font-semibold ${perms.includes(p) ? 'border-royal bg-lightblue text-royal dark:bg-navy-800' : 'border-border text-textgrey'}`}>{p}</button>
          ))}
        </div>
        <Btn className="mt-3" onClick={() => {
          if (!newRole.trim() || perms.length === 0) { pushToast({ title: 'Name the role and pick at least one permission', kind: 'error' }); return }
          setCustomRoles((prev) => [...prev, { name: newRole.trim(), perms }]); adminAction('create_custom_role', `${newRole.trim()}: ${perms.join(', ')}`); pushToast({ title: 'Custom role created (local only)', kind: 'success' }); setNewRole(''); setPerms([])
        }}>Create custom role</Btn>
        {customRoles.map((r) => <p key={r.name} className="mt-2 text-sm"><strong>{r.name}</strong> — {r.perms.join(', ')}</p>)}
        {customRoles.length === 0 && <p className="mt-2 text-sm text-textgrey">No custom roles yet. Custom roles are not enforceable until the store adds a role system for them.</p>}
      </Card>
    </div>
  )
}

/* ---------------- Audit logs ---------------- */
function AuditSection() {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const [adminFilter, setAdminFilter] = useState('all')
  const entries = useMemo(() => [...state.auditLog].filter((e) =>
    `${e.action} ${e.detail}`.toLowerCase().includes(q.toLowerCase()) &&
    (adminFilter === 'all' || e.adminId === adminFilter)), [state.auditLog, q, adminFilter])
  return (
    <div>
      <PageHeader title="Audit logs" subtitle={`${state.auditLog.length} entries, newest first — every admin action is recorded via adminAction.`} action={<Btn variant="secondary" onClick={() => downloadCsv('musk-audit-log.csv', [['time', 'admin', 'action', 'detail'], ...entries.map((e) => [e.createdAt, state.users.find((u) => u.id === e.adminId)?.displayName ?? e.adminId, e.action, e.detail])])}>Export CSV</Btn>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by action or detail…" className="max-w-sm" />
        <select value={adminFilter} aria-label="Filter by admin" onChange={(e) => setAdminFilter(e.target.value)} className="rounded-[10px] border border-border bg-white px-3 py-2.5 text-sm dark:border-navy-700 dark:bg-navy-800">
          <option value="all">All admins</option>
          {[...new Set(state.auditLog.map((e) => e.adminId))].map((id) => <option key={id} value={id}>{state.users.find((u) => u.id === id)?.displayName ?? id}</option>)}
        </select>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead><tr className="border-b border-border text-xs uppercase tracking-wide text-textgrey dark:border-navy-700"><th className="px-4 py-3">Time</th><th className="px-4 py-3">Admin</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Detail</th></tr></thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-border last:border-0 dark:border-navy-700">
                <td className="whitespace-nowrap px-4 py-2.5 text-textgrey">{timeAgo(e.createdAt)}</td>
                <td className="px-4 py-2.5">{state.users.find((u) => u.id === e.adminId)?.displayName ?? e.adminId}</td>
                <td className="px-4 py-2.5 font-semibold">{e.action}</td>
                <td className="px-4 py-2.5 text-textgrey">{e.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {entries.length === 0 && <p className="p-4 text-sm text-textgrey">No matching entries.</p>}
      </Card>
    </div>
  )
}

/* ---------------- First-admin setup ---------------- */
function SetupSection() {
  const { adminAction, pushToast } = useStore()
  const navigate = useNavigate()
  const [token, setToken] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  if (done) {
    return (
      <div>
        <PageHeader title="First-admin setup" />
        <EmptyState icon={<Check size={26} />} title="Setup token accepted (demo)" body="In production this creates the first admin account. This demo does not create accounts from this screen." action={<Btn onClick={() => navigate('/admin')}>Go to admin overview</Btn>} />
      </div>
    )
  }
  return (
    <div>
      <PageHeader title="First-admin setup" subtitle="One-time provisioning for the first admin account." />
      <Card className="max-w-lg p-4">
        <p className="mb-4 text-sm text-textgrey">In production, a one-time setup token (from the ADMIN_SETUP_TOKEN environment value) is required to create the first admin account. No password or token is stored or shown on this page, and there is no hardcoded admin password anywhere.</p>
        <Label htmlFor="setup-token">Setup token</Label>
        <Input id="setup-token" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Enter the one-time setup token" autoComplete="off" className="mb-3" />
        <Label htmlFor="setup-email">New admin email</Label>
        <Input id="setup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@example.com" className="mb-3" />
        <Label htmlFor="setup-password">New admin password</Label>
        <Input id="setup-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Choose a strong password" autoComplete="new-password" />
        <Btn className="mt-4" onClick={() => {
          if (!token.trim()) { pushToast({ title: 'Setup token is required', kind: 'error' }); return }
          if (!email.trim() || !password.trim()) { pushToast({ title: 'Email and password are required', kind: 'error' }); return }
          adminAction('first_admin_setup', `setup requested for ${email.trim()}`); pushToast({ title: 'Setup token accepted (demo)', kind: 'success' }); setDone(true)
        }}>Create first admin</Btn>
      </Card>
    </div>
  )
}
