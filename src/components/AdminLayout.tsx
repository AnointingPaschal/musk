import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  Activity, AppWindow, ArrowLeft, ArrowLeftRight, BarChart3, Bell, Bot, Briefcase,
  ChevronDown, ChevronRight, ClipboardList, Cpu, CreditCard, FileText, Flag, Gauge,
  Globe, HardDrive, Hash, Image, KeyRound, LayoutDashboard, Layers, Lock, LogOut,
  Mail, Menu, MessageSquare, Moon, Newspaper, Palette, PanelLeftClose, PanelLeftOpen,
  Plug, Radio, Receipt, RotateCcw, ScrollText, Search, Settings, Shield, ShieldCheck,
  ShoppingBag, Sun, Terminal, Ticket, Undo2, UserCheck, Users, UsersRound, Video,
  Wallet, Webhook, X,
  type LucideIcon,
} from 'lucide-react'
import { useStore } from '../lib/store'
import type { User } from '../lib/types'
import { Avatar, Badge } from './ui'

/* Enterprise admin shell (NOT the social feed sidebar): white background,
   thin borders, navy/royal accents, Inter. Used by the admin portal only.
   Group collapse state persists in localStorage under 'musk-admin-groups';
   the icons-only sidebar state persists under 'musk-admin-collapsed'. */

export type AdminRole = User['role']

export interface AdminNavItem {
  label: string
  path: string
  icon: LucideIcon
  /** Login roles allowed to open this item. Matches the Guard usage in Admin.tsx. */
  roles: AdminRole[]
}

export interface AdminNavGroup {
  id: string
  label: string
  items: AdminNavItem[]
}

const ALL: AdminRole[] = ['admin', 'moderator', 'support']
const ADMIN_ONLY: AdminRole[] = ['admin']
const ADMIN_MOD: AdminRole[] = ['admin', 'moderator']
const ADMIN_SUPPORT: AdminRole[] = ['admin', 'support']

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { label: 'Dashboard', path: '/admin', icon: LayoutDashboard, roles: ALL },
      { label: 'Analytics', path: '/admin/analytics', icon: BarChart3, roles: ADMIN_MOD },
      { label: 'System Health', path: '/admin/health', icon: Activity, roles: ADMIN_ONLY },
    ],
  },
  {
    id: 'people',
    label: 'People',
    items: [
      { label: 'Users', path: '/admin/users', icon: Users, roles: ADMIN_SUPPORT },
      { label: 'Profiles', path: '/admin/users', icon: UserCheck, roles: ADMIN_SUPPORT },
      { label: 'Verification', path: '/admin/verification', icon: ShieldCheck, roles: ADMIN_SUPPORT },
      { label: 'Roles and Permissions', path: '/admin/roles', icon: Shield, roles: ADMIN_ONLY },
    ],
  },
  {
    id: 'content',
    label: 'Content',
    items: [
      { label: 'Posts', path: '/admin/content', icon: FileText, roles: ADMIN_MOD },
      { label: 'Comments', path: '/admin/content', icon: MessageSquare, roles: ADMIN_MOD },
      { label: 'Media', path: '/admin/content', icon: Image, roles: ADMIN_MOD },
      { label: 'Articles', path: '/admin/content', icon: Newspaper, roles: ADMIN_MOD },
      { label: 'Videos', path: '/admin/content', icon: Video, roles: ADMIN_MOD },
      { label: 'Reports', path: '/admin/reports', icon: Flag, roles: ADMIN_MOD },
      { label: 'Appeals', path: '/admin/reports', icon: Undo2, roles: ADMIN_MOD },
    ],
  },
  {
    id: 'communities',
    label: 'Communities',
    items: [
      { label: 'Communities', path: '/admin/communities', icon: UsersRound, roles: ADMIN_MOD },
      { label: 'Groups', path: '/admin/communities', icon: Users, roles: ADMIN_MOD },
      { label: 'Channels', path: '/admin/communities', icon: Hash, roles: ADMIN_MOD },
      { label: 'Live Sessions', path: '/admin/live', icon: Radio, roles: ADMIN_MOD },
    ],
  },
  {
    id: 'business',
    label: 'Business',
    items: [
      { label: 'Business Accounts', path: '/admin/businesses', icon: Briefcase, roles: ADMIN_MOD },
      { label: 'Marketplace', path: '/admin/businesses', icon: ShoppingBag, roles: ADMIN_MOD },
      { label: 'Jobs', path: '/admin/businesses', icon: ClipboardList, roles: ADMIN_MOD },
      { label: 'Workspaces', path: '/admin/businesses', icon: Layers, roles: ADMIN_MOD },
    ],
  },
  {
    id: 'platform',
    label: 'Platform',
    items: [
      { label: 'AI Configuration', path: '/admin/ai', icon: Bot, roles: ADMIN_ONLY },
      { label: 'AI Models', path: '/admin/ai', icon: Cpu, roles: ADMIN_ONLY },
      { label: 'AI Usage', path: '/admin/ai', icon: Gauge, roles: ADMIN_ONLY },
      { label: 'Developer Applications', path: '/admin/integrations', icon: AppWindow, roles: ADMIN_ONLY },
      { label: 'API Management', path: '/admin/integrations', icon: KeyRound, roles: ADMIN_ONLY },
      { label: 'Webhooks', path: '/admin/integrations', icon: Webhook, roles: ADMIN_ONLY },
      { label: 'Bots', path: '/admin/integrations', icon: Bot, roles: ADMIN_ONLY },
      { label: 'Integrations', path: '/admin/integrations', icon: Plug, roles: ADMIN_ONLY },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    items: [
      { label: 'Plans', path: '/admin/billing', icon: CreditCard, roles: ADMIN_ONLY },
      { label: 'Subscriptions', path: '/admin/billing', icon: Receipt, roles: ADMIN_ONLY },
      { label: 'Payments', path: '/admin/billing', icon: Wallet, roles: ADMIN_ONLY },
      { label: 'Transactions', path: '/admin/billing', icon: ArrowLeftRight, roles: ADMIN_ONLY },
      { label: 'Refunds', path: '/admin/billing', icon: RotateCcw, roles: ADMIN_ONLY },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    items: [
      { label: 'Support Tickets', path: '/admin/tickets', icon: Ticket, roles: ADMIN_SUPPORT },
      { label: 'Notifications', path: '/admin/notifications', icon: Bell, roles: ADMIN_ONLY },
      { label: 'Email Configuration', path: '/admin/settings', icon: Mail, roles: ADMIN_ONLY },
      { label: 'Storage', path: '/admin/settings', icon: HardDrive, roles: ADMIN_ONLY },
      { label: 'System Logs', path: '/admin/audit-logs', icon: Terminal, roles: ADMIN_MOD },
      { label: 'Audit Logs', path: '/admin/audit-logs', icon: ScrollText, roles: ADMIN_MOD },
    ],
  },
  {
    id: 'configuration',
    label: 'Configuration',
    items: [
      { label: 'Branding', path: '/admin/settings', icon: Palette, roles: ADMIN_ONLY },
      { label: 'Website Management', path: '/admin/settings', icon: Globe, roles: ADMIN_ONLY },
      { label: 'Feature Flags', path: '/admin/settings', icon: Flag, roles: ADMIN_ONLY },
      { label: 'Security', path: '/admin/settings', icon: Shield, roles: ADMIN_ONLY },
      { label: 'General Settings', path: '/admin/settings', icon: Settings, roles: ADMIN_ONLY },
    ],
  },
]

const GROUPS_KEY = 'musk-admin-groups'
const COLLAPSED_KEY = 'musk-admin-collapsed'

function loadCollapsedGroups(): string[] {
  try {
    const raw = localStorage.getItem(GROUPS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed)) return parsed.filter((x): x is string => typeof x === 'string')
    }
  } catch {
    /* corrupted storage — start expanded */
  }
  return []
}

function loadSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1'
  } catch {
    return false
  }
}

function roleLabel(role: AdminRole): string {
  if (role === 'admin') return 'Super Admin'
  if (role === 'moderator') return 'Moderator'
  if (role === 'support') return 'Support'
  return 'User'
}

export default function AdminLayout({ children, title }: { children: React.ReactNode; title?: string }) {
  const { me, logout, state, setTheme } = useStore()
  const navigate = useNavigate()
  const role: AdminRole = me?.role ?? 'support'
  const [query, setQuery] = useState('')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>(loadCollapsedGroups)
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(loadSidebarCollapsed)

  useEffect(() => {
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(collapsedGroups))
    } catch {
      /* storage unavailable — collapse state is best-effort */
    }
  }, [collapsedGroups])

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSED_KEY, sidebarCollapsed ? '1' : '0')
    } catch {
      /* storage unavailable — collapse state is best-effort */
    }
  }, [sidebarCollapsed])

  const searching = query.trim().length > 0
  const q = query.trim().toLowerCase()

  const visibleGroups = useMemo(
    () =>
      ADMIN_NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((item) => item.roles.includes(role) && (!searching || item.label.toLowerCase().includes(q))),
      })).filter((g) => g.items.length > 0),
    [role, searching, q],
  )

  const toggleGroup = (id: string) =>
    setCollapsedGroups((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))

  const isDark = state.settings.theme === 'dark'
  const financeHidden = role !== 'admin'

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-3 pb-3 pt-4">
        <span className="text-xl font-extrabold tracking-tight text-navy-900 dark:text-white">MUSK</span>
        <Badge tone="royal">Admin</Badge>
        {!sidebarCollapsed && (
          <button
            type="button"
            onClick={() => setSidebarCollapsed(true)}
            aria-label="Collapse sidebar"
            className="ml-auto hidden rounded-lg p-1.5 text-textgrey hover:bg-mist dark:hover:bg-navy-800 md:block"
          >
            <PanelLeftClose size={16} />
          </button>
        )}
      </div>

      <div className="px-3 pb-3">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-textgrey" />
          {sidebarCollapsed ? (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              aria-label="Expand sidebar"
              className="hidden w-full items-center justify-center rounded-[10px] border border-border bg-white py-2.5 text-textgrey hover:bg-mist dark:border-navy-700 dark:bg-navy-800 md:flex"
            >
              <PanelLeftOpen size={15} />
            </button>
          ) : (
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search admin…"
              aria-label="Search admin navigation"
              className="w-full rounded-[10px] border border-border bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-100"
            />
          )}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-3" aria-label="Admin navigation">
        {visibleGroups.map((group) => {
          const collapsed = !searching && collapsedGroups.includes(group.id)
          return (
            <div key={group.id} className="mb-1">
              {sidebarCollapsed ? (
                <div className="mb-1 border-t border-border pt-2 first:border-t-0 first:pt-0 dark:border-navy-700" aria-label={group.label}>
                  {group.items.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={`${group.id}-${item.label}`}
                        to={item.path}
                        end={item.path === '/admin'}
                        title={item.label}
                        aria-label={item.label}
                        onClick={() => setDrawerOpen(false)}
                        className={({ isActive }) =>
                          `mb-0.5 flex items-center justify-center rounded-[10px] px-2 py-2.5 text-sm font-semibold transition-colors ${isActive ? 'bg-royal text-white' : 'text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800'}`
                        }
                      >
                        <Icon size={17} />
                      </NavLink>
                    )
                  })}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={!collapsed}
                    className="flex w-full items-center gap-1 rounded-lg px-2 py-2 text-left text-[11px] font-bold uppercase tracking-wider text-textgrey hover:text-navy-900 dark:hover:text-white"
                  >
                    {collapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                    <span className="flex-1">{group.label}</span>
                  </button>
                  {!collapsed &&
                    group.items.map((item) => {
                      const Icon = item.icon
                      return (
                        <NavLink
                          key={`${group.id}-${item.label}`}
                          to={item.path}
                          end={item.path === '/admin'}
                          onClick={() => setDrawerOpen(false)}
                          className={({ isActive }) =>
                            `mb-0.5 flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-semibold transition-colors ${isActive ? 'bg-royal text-white' : 'text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800'}`
                          }
                        >
                          <Icon size={16} className="shrink-0" />
                          {item.label}
                        </NavLink>
                      )
                    })}
                </>
              )}
            </div>
          )
        })}
        {visibleGroups.length === 0 && (
          <p className="px-2 py-4 text-sm text-textgrey">No admin sections match “{query.trim()}”.</p>
        )}
        {financeHidden && !sidebarCollapsed && (
          <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-border bg-mist px-3 py-2.5 text-xs text-textgrey dark:border-navy-700 dark:bg-navy-800 dark:text-slate-400">
            <Lock size={13} className="mt-0.5 shrink-0" />
            <span>
              <strong className="text-slate-700 dark:text-slate-200">Finance is locked.</strong> Plans, subscriptions,
              payments and refunds are restricted to Super Admins.
            </span>
          </div>
        )}
        {financeHidden && sidebarCollapsed && (
          <div className="mt-3 flex justify-center" title="Finance is restricted to Super Admins">
            <Lock size={15} className="text-textgrey" />
          </div>
        )}
      </nav>

      <div className="border-t border-border p-3 dark:border-navy-700">
        {sidebarCollapsed ? (
          <div className="flex flex-col items-center gap-2">
            <Avatar user={me} size={32} />
            <button
              type="button"
              onClick={() => { logout(); navigate('/') }}
              aria-label="Log out"
              title="Log out"
              className="rounded-lg p-2 text-textgrey hover:bg-mist dark:hover:bg-navy-800"
            >
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2.5">
            <Avatar user={me} size={36} showOnline />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{me?.displayName ?? 'Admin'}</p>
              <p className="truncate text-xs text-textgrey">{roleLabel(role)}</p>
            </div>
            <Link to="/settings" aria-label="Account settings" title="Account settings" className="rounded-lg p-2 text-textgrey hover:bg-mist dark:hover:bg-navy-800">
              <Settings size={16} />
            </Link>
            <button
              type="button"
              onClick={() => { logout(); navigate('/') }}
              aria-label="Log out"
              title="Log out"
              className="rounded-lg p-2 text-textgrey hover:bg-mist dark:hover:bg-navy-800"
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-mist text-slate-900 dark:bg-navy-950 dark:text-slate-100">
      <div className="flex">
        {/* Desktop sidebar */}
        <aside
          className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border bg-white dark:border-navy-700 dark:bg-navy-900 md:flex ${sidebarCollapsed ? 'w-[68px]' : 'w-[260px]'}`}
        >
          {navContent}
        </aside>

        {/* Mobile slide-over drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Admin navigation">
            <button aria-label="Close navigation" className="absolute inset-0 bg-navy-950/60" onClick={() => setDrawerOpen(false)} />
            <aside className="absolute left-0 top-0 h-full w-[280px] border-r border-border bg-white dark:border-navy-700 dark:bg-navy-900">
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="absolute right-2 top-4 z-10 rounded-lg p-2 text-textgrey hover:bg-mist dark:hover:bg-navy-800"
              >
                <X size={18} />
              </button>
              {navContent}
            </aside>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-10 border-b border-border bg-white/95 px-4 py-3 backdrop-blur dark:border-navy-700 dark:bg-navy-950/90 md:px-6">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open admin menu"
                className="rounded-lg p-2 text-textgrey hover:bg-mist dark:hover:bg-navy-800 md:hidden"
              >
                <Menu size={18} />
              </button>
              <h1 className="text-base font-bold tracking-tight md:text-lg">{title ?? 'Admin'}</h1>
              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setTheme(isDark ? 'light' : 'dark')}
                  aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                  title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="rounded-lg p-2 text-textgrey hover:bg-mist dark:hover:bg-navy-800"
                >
                  {isDark ? <Sun size={17} /> : <Moon size={17} />}
                </button>
                <Link to="/home" className="flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-sm font-semibold text-royal hover:bg-lightblue dark:hover:bg-navy-800">
                  <ArrowLeft size={15} /> <span className="hidden sm:inline">Back to app</span>
                </Link>
              </div>
            </div>
          </header>

          <main className="p-4 md:p-6">{children}</main>
        </div>
      </div>
    </div>
  )
}
