import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { Activity, Bell, Check, Copy, Flag, KeyRound, LayoutDashboard, Megaphone, ScrollText, Settings, Shield, ShieldAlert, Users, Wallet, X } from 'lucide-react'
import { useStore } from '../lib/store'
import type { FeatureFlags, User } from '../lib/types'
import { timeAgo } from '../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, Input, Label, Modal, PageHeader, Stat, Textarea, Toggle, VerifiedBadge } from '../components/ui'

type Role = User['role']
type SectionKey = 'overview' | 'users' | 'moderation' | 'reports' | 'business' | 'announcements' | 'subscriptions' | 'ai' | 'api-keys' | 'features' | 'notifications' | 'audit' | 'health' | 'setup'

const NAV: { key: SectionKey; path: string; label: string; icon: React.ReactNode; roles: Role[] }[] = [
  { key: 'overview', path: '', label: 'Overview', icon: <LayoutDashboard size={16} />, roles: ['admin', 'moderator', 'support'] },
  { key: 'users', path: 'users', label: 'Users', icon: <Users size={16} />, roles: ['admin', 'moderator'] },
  { key: 'moderation', path: 'moderation', label: 'Moderation', icon: <Shield size={16} />, roles: ['admin', 'moderator'] },
  { key: 'reports', path: 'reports', label: 'Reports', icon: <Flag size={16} />, roles: ['admin', 'moderator', 'support'] },
  { key: 'business', path: 'business', label: 'Business', icon: <Wallet size={16} />, roles: ['admin', 'moderator', 'support'] },
  { key: 'announcements', path: 'announcements', label: 'Announcements', icon: <Megaphone size={16} />, roles: ['admin', 'moderator', 'support'] },
  { key: 'subscriptions', path: 'subscriptions', label: 'Subscriptions', icon: <Wallet size={16} />, roles: ['admin'] },
  { key: 'ai', path: 'ai', label: 'AI Config', icon: <Settings size={16} />, roles: ['admin'] },
  { key: 'api-keys', path: 'api-keys', label: 'API Keys', icon: <KeyRound size={16} />, roles: ['admin'] },
  { key: 'features', path: 'features', label: 'Features', icon: <Settings size={16} />, roles: ['admin'] },
  { key: 'notifications', path: 'notifications', label: 'Notifications', icon: <Bell size={16} />, roles: ['admin', 'moderator', 'support'] },
  { key: 'audit', path: 'audit', label: 'Audit Log', icon: <ScrollText size={16} />, roles: ['admin'] },
  { key: 'health', path: 'health', label: 'System Health', icon: <Activity size={16} />, roles: ['admin'] },
]

const FEATURE_DESCRIPTIONS: Record<keyof FeatureFlags, string> = {
  liveRooms: 'Live audio and video rooms.',
  moments: '24-hour Moments stories.',
  aiAssistant: 'The AI assistant page and tools.',
  business: 'Business profiles and verification.',
  workspace: 'Teams, projects and tasks.',
  calls: 'Voice and video calling.',
  polls: 'Polls on posts.',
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
  const { state, me } = useStore()
  const role = me?.role ?? 'support'
  const visibleNav = NAV.filter((n) => n.roles.includes(role))
  const linkCls = ({ isActive }: { isActive: boolean }) =>
    `flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'bg-violet text-white' : 'text-slate-300 hover:bg-white/10'}`

  return (
    <div className="min-h-screen rounded-2xl bg-navy-950 text-slate-100">
      <div className="flex">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/10 p-4 md:flex">
          <div className="mb-1 flex items-center gap-2 px-2">
            <span className="font-display text-xl font-extrabold">MUSK</span>
            <Badge tone="violet">Admin</Badge>
          </div>
          <p className="mb-4 px-2 text-xs text-slate-400">{me?.displayName} · {role}</p>
          <nav className="flex flex-col gap-1 overflow-y-auto">
            {visibleNav.map((n) => (
              <NavLink key={n.key} to={n.path} end={n.path === ''} className={linkCls}>{n.icon} {n.label}</NavLink>
            ))}
            {role === 'admin' && <NavLink to="setup" className={linkCls}><Settings size={16} /> Setup</NavLink>}
          </nav>
          <Link to="/" className="mt-auto px-2 pt-4 text-sm text-slate-400 hover:text-white">← Back to MUSK</Link>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Top bar + mobile nav */}
          <header className="sticky top-0 z-10 border-b border-white/10 bg-navy-950/90 px-4 py-3 backdrop-blur md:px-6">
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-extrabold md:hidden">MUSK <Badge tone="violet">Admin</Badge></span>
              <span className="hidden text-sm text-slate-400 md:block">Admin portal · {me?.displayName} ({role})</span>
              <Link to="/" className="ml-auto text-sm font-semibold text-cyanx hover:underline">Back to MUSK</Link>
            </div>
            <nav className="mt-3 flex gap-1 overflow-x-auto pb-1 md:hidden">
              {visibleNav.map((n) => (
                <NavLink key={n.key} to={n.path} end={n.path === ''} className={linkCls}>{n.label}</NavLink>
              ))}
              {role === 'admin' && <NavLink to="setup" className={linkCls}>Setup</NavLink>}
            </nav>
          </header>

          <main className="p-4 md:p-6 [&_h1]:text-white [&_p]:text-slate-300">
            <Routes>
              <Route index element={<Overview />} />
              <Route path="users" element={<Guard roles={['admin', 'moderator']}><UsersSection /></Guard>} />
              <Route path="moderation" element={<Guard roles={['admin', 'moderator']}><ModerationSection /></Guard>} />
              <Route path="reports" element={<ReportsSection />} />
              <Route path="business" element={<BusinessSection />} />
              <Route path="announcements" element={<AnnouncementsSection />} />
              <Route path="subscriptions" element={<Guard roles={['admin']}><SubscriptionsSection /></Guard>} />
              <Route path="ai" element={<Guard roles={['admin']}><AiConfigSection /></Guard>} />
              <Route path="api-keys" element={<Guard roles={['admin']}><ApiKeysSection /></Guard>} />
              <Route path="features" element={<Guard roles={['admin']}><FeaturesSection /></Guard>} />
              <Route path="notifications" element={<NotificationsSection />} />
              <Route path="audit" element={<Guard roles={['admin']}><AuditSection /></Guard>} />
              <Route path="health" element={<Guard roles={['admin']}><HealthSection /></Guard>} />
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
  const activeSubs = state.subscribers.filter((s) => s.active)
  const revenue = activeSubs.reduce((sum, s) => sum + (state.plans.find((p) => p.id === s.planId)?.priceMonthly ?? 0), 0)
  const liveRooms = state.liveRooms.filter((r) => r.live).length
  return (
    <div>
      <PageHeader title="Overview" subtitle="Live numbers from the store." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 [&>div]:!bg-white/5 [&>div]:!border-white/10">
        <Stat label="Total users" value={state.users.length} sub={`${state.users.filter((u) => u.status === 'active').length} active`} />
        <Stat label="Posts" value={state.posts.length} />
        <Stat label="Messages" value={state.messages.length} />
        <Stat label="Communities" value={state.communities.length} />
        <Stat label="Live rooms" value={liveRooms} sub={`${state.liveRooms.length} total`} />
        <Stat label="Open reports" value={state.reports.filter((r) => r.status === 'open').length} />
        <Stat label="Subscribers" value={activeSubs.length} />
        <Stat label="Monthly revenue" value={`$${revenue.toFixed(2)}`} sub="Computed from live store data" />
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Card className="!bg-white/5 !border-white/10 p-4">
          <h2 className="mb-3 font-display text-base font-bold text-white">Recent audit log</h2>
          {state.auditLog.slice(-5).reverse().map((e) => (
            <p key={e.id} className="border-b border-white/5 py-2 text-sm last:border-0"><span className="font-semibold text-white">{e.action}</span> — {e.detail} <span className="text-xs text-slate-400">· {timeAgo(e.createdAt)}</span></p>
          ))}
          {state.auditLog.length === 0 && <p className="text-sm text-slate-400">No audit entries yet.</p>}
        </Card>
        <Card className="!bg-white/5 !border-white/10 p-4">
          <h2 className="mb-3 font-display text-base font-bold text-white">Recent reports</h2>
          {state.reports.slice(-5).reverse().map((r) => (
            <p key={r.id} className="border-b border-white/5 py-2 text-sm last:border-0">{r.reason} <Badge tone={r.status === 'open' ? 'amber' : 'green'}>{r.status}</Badge> <span className="text-xs text-slate-400">· {timeAgo(r.createdAt)}</span></p>
          ))}
          {state.reports.length === 0 && <p className="text-sm text-slate-400">No reports yet.</p>}
        </Card>
      </div>
    </div>
  )
}

/* ---------------- Users ---------------- */
function UsersSection() {
  const { state, adminAction, pushToast, suspendUser, activateUser, verifyUser, setUserRole } = useStore()
  const [q, setQ] = useState('')
  const [suspendTarget, setSuspendTarget] = useState<User | null>(null)
  const filtered = state.users.filter((u) => [u.displayName, u.username, u.email].join(' ').toLowerCase().includes(q.toLowerCase()))
  return (
    <div>
      <PageHeader title="Users" subtitle={`${state.users.length} accounts`} />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by username, email or name…" className="!bg-white/5 !border-white/10 !text-white mb-4" />
      <div className="space-y-3">
        {filtered.map((u) => (
          <Card key={u.id} className="!bg-white/5 !border-white/10 flex flex-wrap items-center gap-3 p-4">
            <Avatar user={u} size={40} showOnline />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 font-semibold text-white">{u.displayName} {u.verified && <VerifiedBadge />}</p>
              <p className="truncate text-xs text-slate-400">@{u.username} · {u.email} · {u.followers.length} followers</p>
            </div>
            <Badge tone={u.status === 'active' ? 'green' : 'rose'}>{u.status}</Badge>
            <Badge tone="slate">{u.role}</Badge>
            <select value={u.role} aria-label={`Role for ${u.displayName}`} onChange={(e) => { const r = e.target.value as Role; adminAction('set_user_role', `${u.username} → ${r}`); setUserRole(u.id, r); pushToast({ title: `Role updated to ${r}`, kind: 'success' }) }} className="rounded-xl border border-white/10 bg-navy-800 px-2 py-2 text-sm text-white">
              {(['user', 'moderator', 'support', 'admin'] as Role[]).map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            {!u.verified && <Btn variant="outline" className="!border-white/20 !text-white" onClick={() => { adminAction('verify_user', u.username); verifyUser(u.id); pushToast({ title: `${u.displayName} verified`, kind: 'success' }) }}><Check size={14} /> Verify</Btn>}
            {u.status === 'active'
              ? <Btn variant="danger" onClick={() => setSuspendTarget(u)}>Suspend</Btn>
              : <Btn onClick={() => { adminAction('activate_user', u.username); activateUser(u.id); pushToast({ title: `${u.displayName} reactivated`, kind: 'success' }) }}>Activate</Btn>}
          </Card>
        ))}
        {filtered.length === 0 && <EmptyState icon={<Users size={26} />} title="No users match" body="Try a different search." />}
      </div>
      <Modal open={!!suspendTarget} onClose={() => setSuspendTarget(null)} title={`Suspend ${suspendTarget?.displayName ?? ''}?`}>
        <p className="text-sm text-slate-500 dark:text-slate-400">This account will be suspended and unable to use MUSK until reactivated.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setSuspendTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { if (!suspendTarget) return; adminAction('suspend_user', suspendTarget.username); suspendUser(suspendTarget.id); pushToast({ title: `${suspendTarget.displayName} suspended`, kind: 'success' }); setSuspendTarget(null) }}>Suspend account</Btn>
        </div>
      </Modal>
    </div>
  )
}

/* ---------------- Moderation ---------------- */
function ModerationSection() {
  const { state, adminAction, pushToast, removePost, resolveReport } = useStore()
  const [q, setQ] = useState('')
  const reported = state.posts.filter((p) => p.reported)
  const all = state.posts.filter((p) => p.text.toLowerCase().includes(q.toLowerCase()))
  const reportFor = (postId: string) => state.reports.find((r) => r.targetId === postId && r.status === 'open')
  const author = (id: string) => state.users.find((u) => u.id === id)
  return (
    <div>
      <PageHeader title="Moderation" subtitle={`${reported.length} reported posts in the queue`} />
      <h2 className="mb-2 font-display text-base font-bold text-white">Reported queue</h2>
      <div className="mb-6 space-y-3">
        {reported.map((p) => {
          const rep = reportFor(p.id)
          return (
            <Card key={p.id} className="!bg-white/5 !border-white/10 p-4">
              <p className="text-sm text-white">{p.text}</p>
              <p className="mt-1 text-xs text-slate-400">By {author(p.authorId)?.displayName ?? 'Unknown'} · {timeAgo(p.createdAt)}{rep ? ` · Reported by ${author(rep.reporterId)?.displayName ?? 'someone'}: ${rep.reason}` : ''}</p>
              <div className="mt-3 flex gap-2">
                <Btn variant="danger" onClick={() => { adminAction('remove_post', p.id); removePost(p.id); pushToast({ title: 'Post removed', kind: 'success' }) }}>Remove post</Btn>
                {rep && <Btn variant="outline" className="!border-white/20 !text-white" onClick={() => { adminAction('dismiss_report', rep.id); resolveReport(rep.id, 'dismissed'); pushToast({ title: 'Report dismissed', kind: 'success' }) }}>Dismiss report</Btn>}
              </div>
            </Card>
          )
        })}
        {reported.length === 0 && <p className="text-sm text-slate-400">Queue is clear.</p>}
      </div>
      <h2 className="mb-2 font-display text-base font-bold text-white">All posts</h2>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search posts…" className="!bg-white/5 !border-white/10 !text-white mb-3" />
      <div className="space-y-3">
        {all.slice(0, 30).map((p) => (
          <Card key={p.id} className="!bg-white/5 !border-white/10 flex flex-wrap items-center gap-3 p-4">
            <p className="min-w-0 flex-1 text-sm text-white">{p.text.slice(0, 160)}{p.text.length > 160 ? '…' : ''}</p>
            {p.reported && <Badge tone="amber">Reported</Badge>}
            <Btn variant="danger" onClick={() => { adminAction('remove_post', p.id); removePost(p.id); pushToast({ title: 'Post removed', kind: 'success' }) }}>Remove</Btn>
          </Card>
        ))}
      </div>
    </div>
  )
}

/* ---------------- Reports ---------------- */
function ReportsSection() {
  const { state, adminAction, pushToast, resolveReport } = useStore()
  const targetLabel = (r: (typeof state.reports)[number]) => {
    if (r.targetType === 'post') return state.posts.find((p) => p.id === r.targetId)?.text.slice(0, 120) ?? 'Deleted post'
    if (r.targetType === 'user') return `@${state.users.find((u) => u.id === r.targetId)?.username ?? 'unknown user'}`
    return state.communities.find((c) => c.id === r.targetId)?.name ?? 'Unknown community'
  }
  return (
    <div>
      <PageHeader title="Reports" subtitle={`${state.reports.filter((r) => r.status === 'open').length} open`} />
      <div className="space-y-3">
        {state.reports.map((r) => (
          <Card key={r.id} className="!bg-white/5 !border-white/10 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={r.status === 'open' ? 'amber' : r.status === 'resolved' ? 'green' : 'slate'}>{r.status}</Badge>
              <Badge tone="slate">{r.targetType}</Badge>
              <span className="text-xs text-slate-400">{timeAgo(r.createdAt)}</span>
            </div>
            <p className="mt-2 text-sm text-white">{targetLabel(r)}</p>
            <p className="mt-1 text-sm text-slate-400">Reason: {r.reason} · Reported by {state.users.find((u) => u.id === r.reporterId)?.displayName ?? 'Unknown'}</p>
            {r.status === 'open' && (
              <div className="mt-3 flex gap-2">
                <Btn onClick={() => { adminAction('resolve_report', `${r.id} resolved`); resolveReport(r.id, 'resolved'); pushToast({ title: 'Report resolved', kind: 'success' }) }}><Check size={14} /> Resolve</Btn>
                <Btn variant="outline" className="!border-white/20 !text-white" onClick={() => { adminAction('dismiss_report', r.id); resolveReport(r.id, 'dismissed'); pushToast({ title: 'Report dismissed', kind: 'success' }) }}><X size={14} /> Dismiss</Btn>
              </div>
            )}
          </Card>
        ))}
        {state.reports.length === 0 && <EmptyState icon={<Flag size={26} />} title="No reports" body="Nothing has been reported." />}
      </div>
    </div>
  )
}

/* ---------------- Business ---------------- */
function BusinessSection() {
  const { state, adminAction, pushToast, decideVerification } = useStore()
  const pending = state.verificationRequests.filter((r) => r.kind === 'business' && r.status === 'pending')
  return (
    <div>
      <PageHeader title="Business verification" subtitle={`${pending.length} pending requests`} />
      <div className="space-y-3">
        {pending.map((r) => {
          const biz = state.businesses.find((b) => b.ownerId === r.userId)
          const owner = state.users.find((u) => u.id === r.userId)
          return (
            <Card key={r.id} className="!bg-white/5 !border-white/10 p-4">
              <p className="font-semibold text-white">{biz?.name ?? 'Business'} <Badge tone="amber">pending</Badge></p>
              <p className="mt-1 text-sm text-slate-400">{biz?.category} · {biz?.description} · Owner: {owner?.displayName ?? 'Unknown'} ({timeAgo(r.createdAt)})</p>
              <div className="mt-3 flex gap-2">
                <Btn onClick={() => { adminAction('approve_verification', r.id); decideVerification(r.id, true); pushToast({ title: 'Business verification approved', kind: 'success' }) }}><Check size={14} /> Approve</Btn>
                <Btn variant="danger" onClick={() => { adminAction('reject_verification', r.id); decideVerification(r.id, false); pushToast({ title: 'Business verification rejected', kind: 'success' }) }}>Reject</Btn>
              </div>
            </Card>
          )
        })}
        {pending.length === 0 && <EmptyState icon={<Wallet size={26} />} title="No pending business verifications" body="New business verification requests will appear here." />}
      </div>
      <h2 className="mb-2 mt-6 font-display text-base font-bold text-white">Businesses awaiting verification</h2>
      <div className="space-y-2">
        {state.businesses.filter((b) => b.verificationStatus === 'pending').map((b) => (
          <p key={b.id} className="text-sm text-slate-300">{b.name} · {b.category} · status: {b.verificationStatus}</p>
        ))}
        {state.businesses.filter((b) => b.verificationStatus === 'pending').length === 0 && <p className="text-sm text-slate-400">None.</p>}
      </div>
    </div>
  )
}

/* ---------------- Announcements ---------------- */
function AnnouncementsSection() {
  const { state, adminAction, pushToast, publishAnnouncement } = useStore()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  return (
    <div>
      <PageHeader title="Announcements" subtitle="Published announcements appear in users' notifications." />
      <Card className="!bg-white/5 !border-white/10 p-4">
        <Label htmlFor="ann-title">Title</Label>
        <Input id="ann-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement title" className="!bg-white/5 !border-white/10 !text-white mb-3" />
        <Label htmlFor="ann-body">Body</Label>
        <Textarea id="ann-body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What should everyone know?" className="!bg-white/5 !border-white/10 !text-white" />
        <Btn className="mt-3" onClick={() => {
          if (!title.trim() || !body.trim()) { pushToast({ title: 'Title and body are required', kind: 'error' }); return }
          adminAction('publish_announcement', title.trim()); publishAnnouncement(title.trim(), body.trim()); pushToast({ title: 'Announcement published', kind: 'success' }); setTitle(''); setBody('')
        }}><Megaphone size={16} /> Publish announcement</Btn>
      </Card>
      <div className="mt-5 space-y-3">
        {state.announcements.map((a) => (
          <Card key={a.id} className="!bg-white/5 !border-white/10 p-4">
            <p className="font-semibold text-white">{a.title}</p>
            <p className="mt-1 text-sm text-slate-300">{a.body}</p>
            <p className="mt-1 text-xs text-slate-400">{timeAgo(a.createdAt)}</p>
          </Card>
        ))}
        {state.announcements.length === 0 && <p className="text-sm text-slate-400">No announcements yet.</p>}
      </div>
    </div>
  )
}

/* ---------------- Subscriptions ---------------- */
function SubscriptionsSection() {
  const { state } = useStore()
  const revenue = state.subscribers.filter((s) => s.active).reduce((sum, s) => sum + (state.plans.find((p) => p.id === s.planId)?.priceMonthly ?? 0), 0)
  return (
    <div>
      <PageHeader title="Subscriptions" subtitle="Plans are read-only here — prices are managed in platform configuration." />
      <Stat label="Monthly revenue" value={`$${revenue.toFixed(2)}`} sub="Computed from live store data" />
      <h2 className="mb-2 mt-6 font-display text-base font-bold text-white">Plans</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {state.plans.map((p) => (
          <Card key={p.id} className="!bg-white/5 !border-white/10 p-4">
            <p className="font-display font-bold text-white">{p.name}</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-white">${p.priceMonthly.toFixed(2)}<span className="text-sm font-normal text-slate-400">/mo</span></p>
            <ul className="mt-2 space-y-1 text-sm text-slate-300">{p.features.map((f) => <li key={f}>· {f}</li>)}</ul>
          </Card>
        ))}
      </div>
      <h2 className="mb-2 mt-6 font-display text-base font-bold text-white">Subscribers</h2>
      <div className="space-y-2">
        {state.subscribers.map((s) => {
          const u = state.users.find((x) => x.id === s.userId)
          const plan = state.plans.find((p) => p.id === s.planId)
          return (
            <Card key={s.id} className="!bg-white/5 !border-white/10 flex flex-wrap items-center gap-3 p-3">
              <Avatar user={u} size={32} />
              <span className="flex-1 text-sm text-white">{u?.displayName ?? 'Unknown'} · {plan?.name ?? 'Unknown plan'}</span>
              <span className="text-xs text-slate-400">since {timeAgo(s.since)}</span>
              <Badge tone={s.active ? 'green' : 'slate'}>{s.active ? 'active' : 'inactive'}</Badge>
            </Card>
          )
        })}
        {state.subscribers.length === 0 && <p className="text-sm text-slate-400">No subscribers yet.</p>}
      </div>
    </div>
  )
}

/* ---------------- AI Config ---------------- */
function AiConfigSection() {
  const { state, adminAction, pushToast, setAiSettings } = useStore()
  return (
    <div>
      <PageHeader title="AI Config" subtitle="Models, defaults and behaviour for the assistant." />
      <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">API keys are never entered or displayed here — they are configured securely outside this portal.</p>
      <Card className="!bg-white/5 !border-white/10 space-y-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <div><p className="font-semibold text-white">AI assistant enabled</p><p className="text-xs text-slate-400">When off, the AI page shows an unavailable message.</p></div>
          <Toggle checked={state.ai.enabled} onChange={(v) => { adminAction('set_ai_enabled', String(v)); setAiSettings({ enabled: v }); pushToast({ title: v ? 'AI assistant enabled' : 'AI assistant disabled', kind: 'success' }) }} label="AI assistant enabled" />
        </div>
        <div>
          <Label htmlFor="ai-default-model">Default model</Label>
          <select id="ai-default-model" value={state.ai.defaultModel} onChange={(e) => { adminAction('set_ai_default_model', e.target.value); setAiSettings({ defaultModel: e.target.value }); pushToast({ title: 'Default model updated', kind: 'success' }) }} className="w-full rounded-xl border border-white/10 bg-navy-800 px-3.5 py-2.5 text-sm text-white">
            {state.ai.models.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="ai-temp">Temperature: {state.ai.temperature.toFixed(2)}</Label>
          <input id="ai-temp" type="range" min={0} max={1} step={0.05} value={state.ai.temperature} onChange={(e) => { const v = Number(e.target.value); adminAction('set_ai_temperature', String(v)); setAiSettings({ temperature: v }) }} className="w-full accent-violet" />
          <p className="text-xs text-slate-400">Lower is more focused, higher is more creative.</p>
        </div>
      </Card>
      <h2 className="mb-2 mt-6 font-display text-base font-bold text-white">Available models</h2>
      <div className="flex flex-wrap gap-2">
        {state.ai.models.map((m) => <Badge key={m} tone={m === state.ai.defaultModel ? 'green' : 'slate'}>{m}{m === state.ai.defaultModel ? ' · default' : ''}</Badge>)}
      </div>
    </div>
  )
}

/* ---------------- API Keys ---------------- */
function ApiKeysSection() {
  const { state, adminAction, pushToast, generateApiKey, revokeApiKey } = useStore()
  const [name, setName] = useState('')
  const [onceKey, setOnceKey] = useState<string | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<string | null>(null)
  return (
    <div>
      <PageHeader title="API Keys" subtitle="Keys are shown once, at creation. Never share a key." />
      <Card className="!bg-white/5 !border-white/10 flex flex-wrap gap-2 p-4">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name, e.g. Mobile app" className="!bg-white/5 !border-white/10 !text-white flex-1" />
        <Btn onClick={() => {
          if (!name.trim()) { pushToast({ title: 'Enter a name for the key', kind: 'error' }); return }
          const plain = generateApiKey(name.trim()); adminAction('generate_api_key', name.trim()); setOnceKey(plain); setName(''); pushToast({ title: 'API key generated', kind: 'success' })
        }}><KeyRound size={16} /> Generate key</Btn>
      </Card>
      {onceKey && (
        <Card className="!border-amber-500/40 !bg-amber-500/10 mt-4 p-4">
          <p className="font-semibold text-amber-200">Copy it now — it won&apos;t be shown again.</p>
          <p className="mt-2 break-all rounded-lg bg-navy-950 p-3 font-mono text-sm text-white">{onceKey}</p>
          <div className="mt-3 flex gap-2">
            <Btn variant="secondary" onClick={() => { navigator.clipboard?.writeText(onceKey); pushToast({ title: 'Key copied', kind: 'success' }) }}><Copy size={14} /> Copy</Btn>
            <Btn variant="ghost" className="!text-white" onClick={() => setOnceKey(null)}>Dismiss</Btn>
          </div>
        </Card>
      )}
      <div className="mt-5 space-y-3">
        {state.apiKeys.map((k) => (
          <Card key={k.id} className="!bg-white/5 !border-white/10 flex flex-wrap items-center gap-3 p-4">
            <KeyRound size={18} className="text-slate-400" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-white">{k.name} <span className="font-mono text-sm text-slate-400">{k.prefix}…</span></p>
              <p className="text-xs text-slate-400">Created {timeAgo(k.createdAt)}{k.lastUsedAt ? ` · Last used ${timeAgo(k.lastUsedAt)}` : ' · Never used'}</p>
            </div>
            <Badge tone={k.revoked ? 'rose' : 'green'}>{k.revoked ? 'Revoked' : 'Active'}</Badge>
            {!k.revoked && <Btn variant="danger" onClick={() => setRevokeTarget(k.id)}>Revoke</Btn>}
          </Card>
        ))}
        {state.apiKeys.length === 0 && <EmptyState icon={<KeyRound size={26} />} title="No API keys" body="Generate your first key above." />}
      </div>
      <Modal open={!!revokeTarget} onClose={() => setRevokeTarget(null)} title="Revoke this API key?">
        <p className="text-sm text-slate-500 dark:text-slate-400">Anything using this key will stop working immediately. This cannot be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setRevokeTarget(null)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { if (!revokeTarget) return; adminAction('revoke_api_key', revokeTarget); revokeApiKey(revokeTarget); pushToast({ title: 'API key revoked', kind: 'success' }); setRevokeTarget(null) }}>Revoke key</Btn>
        </div>
      </Modal>
    </div>
  )
}

/* ---------------- Features ---------------- */
function FeaturesSection() {
  const { state, adminAction, pushToast, setFeatureFlag, resetDemoData } = useStore()
  const [confirmReset, setConfirmReset] = useState(false)
  return (
    <div>
      <PageHeader title="Features & platform" subtitle="Toggle features for everyone, or reset the demo." />
      <Card className="!bg-white/5 !border-white/10 divide-y divide-white/5 p-4">
        {(Object.keys(state.featureFlags) as (keyof FeatureFlags)[]).map((key) => (
          <div key={key} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
            <div>
              <p className="font-semibold capitalize text-white">{key.replace(/([A-Z])/g, ' $1')}</p>
              <p className="text-xs text-slate-400">{FEATURE_DESCRIPTIONS[key]}</p>
            </div>
            <Toggle checked={state.featureFlags[key]} onChange={(v) => { adminAction('set_feature_flag', `${key}=${v}`); setFeatureFlag(key, v); pushToast({ title: `${key} ${v ? 'enabled' : 'disabled'}`, kind: 'success' }) }} label={key} />
          </div>
        ))}
      </Card>
      <Card className="!bg-white/5 !border-white/10 mt-5 p-4">
        <p className="font-semibold text-white">Reset demo data</p>
        <p className="mt-1 text-sm text-slate-400">Restores the original demo users, posts, messages and settings. This cannot be undone.</p>
        <Btn variant="danger" className="mt-3" onClick={() => setConfirmReset(true)}>Reset demo data</Btn>
      </Card>
      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Reset all demo data?">
        <p className="text-sm text-slate-500 dark:text-slate-400">Everything in the demo will be restored to its original state. Any changes you made will be lost.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Btn variant="ghost" onClick={() => setConfirmReset(false)}>Cancel</Btn>
          <Btn variant="danger" onClick={() => { adminAction('reset_demo_data', 'demo reset'); resetDemoData(); pushToast({ title: 'Demo data reset', kind: 'success' }); setConfirmReset(false) }}>Reset demo data</Btn>
        </div>
      </Modal>
    </div>
  )
}

/* ---------------- Notifications ---------------- */
function NotificationsSection() {
  const { state, adminAction, pushToast, sendBroadcast } = useStore()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  return (
    <div>
      <PageHeader title="Notifications" subtitle="Broadcast a message to every user." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3 [&>div]:!bg-white/5 [&>div]:!border-white/10">
        <Stat label="Notifications sent" value={state.notifications.length} />
        <Stat label="Announcements" value={state.announcements.length} />
        <Stat label="Recipients" value={state.users.length} sub="All users receive broadcasts" />
      </div>
      <Card className="!bg-white/5 !border-white/10 p-4">
        <Label htmlFor="bc-title">Title</Label>
        <Input id="bc-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Broadcast title" className="!bg-white/5 !border-white/10 !text-white mb-3" />
        <Label htmlFor="bc-body">Body</Label>
        <Textarea id="bc-body" rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message for all users…" className="!bg-white/5 !border-white/10 !text-white" />
        <Btn className="mt-3" onClick={() => {
          if (!title.trim() || !body.trim()) { pushToast({ title: 'Title and body are required', kind: 'error' }); return }
          adminAction('send_broadcast', title.trim()); sendBroadcast(title.trim(), body.trim()); pushToast({ title: `Broadcast sent to ${state.users.length} users`, kind: 'success' }); setTitle(''); setBody('')
        }}><Bell size={16} /> Send broadcast</Btn>
      </Card>
    </div>
  )
}

/* ---------------- Audit ---------------- */
function AuditSection() {
  const { state } = useStore()
  const [q, setQ] = useState('')
  const entries = useMemo(() => [...state.auditLog].reverse().filter((e) => `${e.action} ${e.detail}`.toLowerCase().includes(q.toLowerCase())), [state.auditLog, q])
  return (
    <div>
      <PageHeader title="Audit Log" subtitle={`${state.auditLog.length} entries, newest first`} />
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by action or detail…" className="!bg-white/5 !border-white/10 !text-white mb-4" />
      <Card className="!bg-white/5 !border-white/10 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead><tr className="border-b border-white/10 text-xs uppercase tracking-wide text-slate-400"><th className="px-4 py-3">Time</th><th className="px-4 py-3">Admin</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Detail</th></tr></thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-white/5 last:border-0">
                <td className="px-4 py-2.5 whitespace-nowrap text-slate-400">{timeAgo(e.createdAt)}</td>
                <td className="px-4 py-2.5 text-white">{state.users.find((u) => u.id === e.adminId)?.displayName ?? e.adminId}</td>
                <td className="px-4 py-2.5 font-semibold text-white">{e.action}</td>
                <td className="px-4 py-2.5 text-slate-300">{e.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {entries.length === 0 && <p className="p-4 text-sm text-slate-400">No matching entries.</p>}
      </Card>
    </div>
  )
}

/* ---------------- Health ---------------- */
function HealthSection() {
  const { state } = useStore()
  const [startedAt] = useState(() => Date.now())
  const [uptimeSec, setUptimeSec] = useState(0)
  const [latency, setLatency] = useState<number | null>(null)
  const [storeKb, setStoreKb] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setUptimeSec(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(t)
  }, [startedAt])
  const measure = () => {
    const t0 = performance.now()
    const size = JSON.stringify(state).length
    const t1 = performance.now()
    setLatency(t1 - t0)
    setStoreKb(size / 1024)
  }
  useEffect(() => { measure() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const uptime = `${Math.floor(uptimeSec / 60)}m ${uptimeSec % 60}s`
  return (
    <div>
      <PageHeader title="System Health" subtitle="Local measurements from this browser session." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 [&>div]:!bg-white/5 [&>div]:!border-white/10">
        <Stat label="Store size (local)" value={`${storeKb.toFixed(1)} KB`} sub="JSON size of the local store" />
        <Stat label="Session uptime (local)" value={uptime} sub="Session uptime (this browser session)" />
        <Stat label="Local store read latency" value={latency === null ? '—' : `${latency.toFixed(2)} ms`} sub="Measured locally with performance.now" />
        <Stat label="Users / Posts / Messages" value={`${state.users.length} / ${state.posts.length} / ${state.messages.length}`} sub="Live counts" />
      </div>
      <Card className="!bg-white/5 !border-white/10 mt-5 p-4">
        <p className="font-semibold text-white">Build info</p>
        <p className="mt-1 text-sm text-slate-300">App version: MUSK 1.0.0 · Environment: Demo build</p>
        <p className="mt-1 text-sm text-slate-300">Communities: {state.communities.length} · Live rooms: {state.liveRooms.length} · Reports open: {state.reports.filter((r) => r.status === 'open').length} · API keys: {state.apiKeys.length}</p>
        <Btn variant="outline" className="!border-white/20 !text-white mt-3" onClick={measure}>Re-measure latency</Btn>
      </Card>
    </div>
  )
}

/* ---------------- Setup ---------------- */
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
      <Card className="!bg-white/5 !border-white/10 max-w-lg p-4">
        <p className="mb-4 text-sm text-slate-300">In production, a one-time setup token (from the ADMIN_SETUP_TOKEN environment value) is required to create the first admin account. No password or token is stored or shown on this page.</p>
        <Label htmlFor="setup-token">Setup token</Label>
        <Input id="setup-token" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Enter the one-time setup token" autoComplete="off" className="!bg-white/5 !border-white/10 !text-white mb-3" />
        <Label htmlFor="setup-email">New admin email</Label>
        <Input id="setup-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@example.com" className="!bg-white/5 !border-white/10 !text-white mb-3" />
        <Label htmlFor="setup-password">New admin password</Label>
        <Input id="setup-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Choose a strong password" autoComplete="new-password" className="!bg-white/5 !border-white/10 !text-white" />
        <Btn className="mt-4" onClick={() => {
          if (!token.trim()) { pushToast({ title: 'Setup token is required', kind: 'error' }); return }
          if (!email.trim() || !password.trim()) { pushToast({ title: 'Email and password are required', kind: 'error' }); return }
          adminAction('first_admin_setup', `setup requested for ${email.trim()}`); pushToast({ title: 'Setup token accepted (demo)', kind: 'success' }); setDone(true)
        }}>Create first admin</Btn>
      </Card>
    </div>
  )
}
