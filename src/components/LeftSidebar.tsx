import React from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRight, Bell, Bookmark, Briefcase, Calendar, CalendarPlus, ChevronDown, Code, Compass,
  FileText, Folder, GraduationCap, Home, LayoutDashboard, LayoutGrid, LifeBuoy, List, ListChecks, LogOut,
  MessageCircle, Mic, MoreHorizontal, PanelLeftClose, PanelLeftOpen, PenLine, Phone, Play, Plus, Radio,
  Settings, Sparkles, StickyNote, Store, TrendingUp, User, UserSearch, Users, UsersRound, Video,
} from 'lucide-react'
import { useStore } from '../lib/store'
import type { FeatureFlags } from '../lib/types'
import { Logo, Avatar, VerifiedBadge } from './ui'
import { cx } from '../lib/utils'

/**
 * Application-shell left sidebar (X-style): 264px expanded on lg+, icons-only
 * 76px when collapsed or below lg. Grouped, collapsible nav sections; the
 * collapsed state of each group persists in localStorage under
 * 'musk-sidebar-groups'. The nav group definitions are exported so
 * MobileNavigation can render the same groups in its drawer without drifting.
 *
 * NOTE — routes not yet in src/App.tsx (flagged for the coordinator):
 * /trending, /people, /groups, /audio, /tasks, /calendar, /notes, /files,
 * /marketplace, /jobs. Until those routes exist they land on the NotFound
 * page; the paths below are the ones the shell spec calls for.
 */

export interface NavItemDef {
  to: string
  label: string
  icon: React.ComponentType<{ size?: number | string; className?: string }>
  end?: boolean
  flag?: keyof FeatureFlags
  badge?: 'notifications' | 'messages'
}

export interface NavGroupDef {
  id: string
  label: string
  items: NavItemDef[]
}

export const TOP_NAV_ITEMS: NavItemDef[] = [
  { to: '/home', label: 'Home', icon: Home, end: true },
  { to: '/ai', label: 'AI Assistant', icon: Sparkles, flag: 'aiAssistant' },
  { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { to: '/lists', label: 'Lists', icon: List },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export const NAV_GROUPS: NavGroupDef[] = [
  {
    id: 'discover',
    label: 'Discover',
    items: [
      { to: '/explore', label: 'Explore', icon: Compass },
      { to: '/trending', label: 'Trending', icon: TrendingUp },
      { to: '/people', label: 'People', icon: UserSearch },
      { to: '/communities', label: 'Communities', icon: Users },
      { to: '/groups', label: 'Groups', icon: UsersRound },
      { to: '/watch', label: 'Watch', icon: Play },
    ],
  },
  {
    id: 'communicate',
    label: 'Communicate',
    items: [
      { to: '/messages', label: 'Messages', icon: MessageCircle, badge: 'messages' },
      { to: '/calls', label: 'Calls', icon: Phone, flag: 'calls' },
      { to: '/live', label: 'MUSK Live', icon: Radio, flag: 'liveRooms' },
      { to: '/audio', label: 'Audio', icon: Mic, flag: 'liveRooms' },
      { to: '/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
    ],
  },
  {
    id: 'create',
    label: 'Create',
    items: [
      { to: '/home?compose=1', label: 'Create Post', icon: PenLine },
      { to: '/articles', label: 'Write Article', icon: FileText, flag: 'articles' },
      { to: '/media', label: 'Upload Video', icon: Video, flag: 'media' },
      { to: '/events', label: 'Create Event', icon: CalendarPlus, flag: 'events' },
      { to: '/communities', label: 'Create Community', icon: Users },
    ],
  },
  {
    id: 'productivity',
    label: 'Productivity',
    items: [
      { to: '/workspace', label: 'Workspace', icon: LayoutGrid, flag: 'workspace' },
      { to: '/tasks', label: 'Tasks', icon: ListChecks, flag: 'workspace' },
      { to: '/calendar', label: 'Calendar', icon: Calendar, flag: 'workspace' },
      { to: '/notes', label: 'Notes', icon: StickyNote, flag: 'workspace' },
      { to: '/files', label: 'Files', icon: Folder, flag: 'workspace' },
      { to: '/learning', label: 'Learning', icon: GraduationCap, flag: 'workspace' },
    ],
  },
  {
    id: 'business',
    label: 'Business',
    items: [
      { to: '/business', label: 'Business Dashboard', icon: LayoutDashboard, flag: 'business' },
      { to: '/marketplace', label: 'Marketplace', icon: Store, flag: 'business' },
      { to: '/jobs', label: 'Jobs', icon: Briefcase, flag: 'business' },
      { to: '/developer', label: 'Developer Centre', icon: Code, flag: 'developer' },
    ],
  },
]

const GROUPS_STORAGE_KEY = 'musk-sidebar-groups'

function loadGroupState(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(GROUPS_STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Record<string, boolean>
  } catch {
    /* corrupted storage — fall through to all expanded */
  }
  return {}
}

/** Close a popover on outside click or Escape. The toggle button must live inside `ref`. */
export function useCloseOnOutside(open: boolean, onClose: () => void, ref: React.RefObject<HTMLElement | null>) {
  React.useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose, ref])
}

export const POPOVER_ITEM =
  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-slate-700 transition-colors hover:bg-mist dark:text-slate-200 dark:hover:bg-navy-800'

export function NavItemLink({ item, collapsed, badgeCount, forceLabels = false }: { item: NavItemDef; collapsed: boolean; badgeCount: number; forceLabels?: boolean }) {
  const labelCls = forceLabels ? '' : collapsed ? 'hidden' : 'hidden lg:inline'
  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={item.label}
      className={({ isActive }) =>
        cx(
          'relative flex items-center gap-3 rounded-full px-2.5 py-2 text-[15px] font-normal transition-colors',
          forceLabels ? 'justify-start' : collapsed ? 'justify-center' : 'justify-center lg:justify-start',
          isActive
            ? 'bg-lightblue font-medium text-navy-900 dark:bg-navy-800 dark:text-white'
            : 'text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-full bg-royal" aria-hidden="true" />}
          <item.icon size={20} className={cx('shrink-0', isActive ? 'text-royal' : undefined)} />
          <span className={cx('min-w-0 truncate', labelCls)}>{item.label}</span>
          {badgeCount > 0 &&
            (collapsed && !forceLabels ? (
              <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-royal ring-2 ring-white dark:ring-navy-950" aria-label={`${badgeCount} unread`} />
            ) : (
              <span className={cx('ml-auto rounded-full bg-navy-900 px-2 py-0.5 text-[11px] font-bold text-white dark:bg-royal', forceLabels ? 'inline-block' : 'hidden lg:inline-block')}>
                {badgeCount > 99 ? '99+' : badgeCount}
              </span>
            ))}
        </>
      )}
    </NavLink>
  )
}

export default function LeftSidebar() {
  const { state, me, setSidebarCollapsed, logout } = useStore()
  const navigate = useNavigate()
  const [profileMenuOpen, setProfileMenuOpen] = React.useState(false)
  const [groupCollapsed, setGroupCollapsed] = React.useState<Record<string, boolean>>(loadGroupState)
  const profileRef = React.useRef<HTMLDivElement | null>(null)
  const closeProfileMenu = React.useCallback(() => setProfileMenuOpen(false), [])
  useCloseOnOutside(profileMenuOpen, closeProfileMenu, profileRef)

  const collapsed = state.settings.sidebarCollapsed
  const unread = state.notifications.filter((n) => n.userId === me?.id && !n.read).length
  const unreadMessages = state.messages.filter((m) => m.senderId !== me?.id && !m.readBy.includes(me?.id ?? '') && !m.deleted).length
  const badgeFor = (item: NavItemDef) => (item.badge === 'notifications' ? unread : item.badge === 'messages' ? unreadMessages : 0)
  const visible = (items: NavItemDef[]) => items.filter((i) => !i.flag || state.featureFlags[i.flag])

  const toggleGroup = (id: string) => {
    setGroupCollapsed((prev) => {
      const next = { ...prev, [id]: !prev[id] }
      try {
        localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(next))
      } catch {
        /* storage unavailable — in-memory state still works */
      }
      return next
    })
  }

  const openComposer = () => navigate('/home?compose=1')
  const doLogout = () => { logout(); navigate('/auth') }
  const switchAccount = () => { logout(); navigate('/login') }
  const labelCls = collapsed ? 'hidden' : 'hidden lg:inline'

  return (
    <aside className={cx('fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-white dark:border-navy-700 dark:bg-navy-950 md:flex', collapsed ? 'w-[76px]' : 'w-[76px] lg:w-[264px]')} aria-label="Primary">
      <div className={cx('flex shrink-0 pt-3', collapsed ? 'flex-col items-center gap-2 px-2' : 'flex-row items-center justify-center px-3 lg:justify-between lg:px-5')}>
        <span className={collapsed ? 'hidden' : 'hidden lg:block'}><Logo /></span>
        <span className={collapsed ? 'block' : 'block lg:hidden'}><Logo size={36} withWordmark={false} /></span>
        <button
          onClick={() => setSidebarCollapsed(!collapsed)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cx('rounded-full p-2 text-slate-500 transition-colors hover:bg-mist hover:text-navy-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white', collapsed ? 'flex' : 'hidden lg:flex')}
        >
          {collapsed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
        </button>
      </div>

      {/* The nav is the only flex child allowed to shrink: min-h-0 lets it
          scroll internally instead of pushing the Post button and profile
          card out of (or over) the nav at short viewport heights. */}
      <nav className="mt-2 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2 lg:px-3" aria-label="Main">
        {visible(TOP_NAV_ITEMS).map((item) => (
          <NavItemLink key={item.to} item={item} collapsed={collapsed} badgeCount={badgeFor(item)} />
        ))}
        {NAV_GROUPS.map((group) => {
          const items = visible(group.items)
          if (items.length === 0) return null
          const isCollapsed = !!groupCollapsed[group.id]
          if (collapsed) {
            return (
              <div key={group.id} className="pt-2">
                {items.map((item) => (
                  <NavItemLink key={`${group.id}:${item.to}:${item.label}`} item={item} collapsed badgeCount={badgeFor(item)} />
                ))}
              </div>
            )
          }
          return (
            <div key={group.id} className="pt-2">
              <button
                onClick={() => toggleGroup(group.id)}
                aria-expanded={!isCollapsed}
                className="hidden w-full items-center justify-between rounded-lg px-3 py-1.5 text-left text-[11px] font-medium uppercase tracking-[0.12em] text-textgrey transition-colors hover:bg-mist hover:text-navy-900 lg:flex dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white"
              >
                {group.label}
                <ChevronDown size={15} className={cx('transition-transform', isCollapsed && '-rotate-90')} />
              </button>
              {!isCollapsed && items.map((item) => (
                <NavItemLink key={`${group.id}:${item.to}:${item.label}`} item={item} collapsed={false} badgeCount={badgeFor(item)} />
              ))}
            </div>
          )
        })}
      </nav>

      {/* Large full-width Post button under the nav — in normal flow at the
          bottom of the flex column (never fixed/absolute), so it can never
          overlap a nav item. */}
      <div className="shrink-0 px-3 pb-2">
        {collapsed ? (
          <button onClick={openComposer} title="Post" aria-label="Post" className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-navy-900 text-white shadow-lift transition-colors hover:bg-navy-800">
            <Plus size={24} />
          </button>
        ) : (
          <>
            <button onClick={openComposer} className="hidden w-full items-center justify-center gap-2 rounded-full bg-navy-900 py-2.5 text-[19px] font-bold text-white shadow-lift transition-colors hover:bg-navy-800 lg:flex">
              <Plus size={22} /> Post
            </button>
            <button onClick={openComposer} title="Post" aria-label="Post" className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-navy-900 text-white shadow-lift transition-colors hover:bg-navy-800 lg:hidden">
              <Plus size={24} />
            </button>
          </>
        )}
      </div>

      {/* Profile card at the very bottom — in normal flow, never overlapping the nav. */}
      <div className="shrink-0 border-t border-border p-2 dark:border-navy-700 lg:p-2">
        <div className="relative" ref={profileRef}>
          {profileMenuOpen && (
            <div className="absolute bottom-full left-0 z-50 mb-2 w-64 rounded-2xl border border-border bg-white p-1.5 shadow-lift dark:border-navy-700 dark:bg-navy-900" role="menu">
              <Link role="menuitem" to="/profile" onClick={() => setProfileMenuOpen(false)} className={POPOVER_ITEM}>
                <User size={20} className="shrink-0" /> View profile
              </Link>
              {/* Settings has no dedicated profile section; overview covers account details. */}
              <Link role="menuitem" to="/settings" onClick={() => setProfileMenuOpen(false)} className={POPOVER_ITEM}>
                <PenLine size={20} className="shrink-0" /> Edit profile
              </Link>
              <Link role="menuitem" to="/settings" onClick={() => setProfileMenuOpen(false)} className={POPOVER_ITEM}>
                <Settings size={20} className="shrink-0" /> Account settings
              </Link>
              <button role="menuitem" onClick={() => { setProfileMenuOpen(false); switchAccount() }} className={POPOVER_ITEM}>
                <ArrowLeftRight size={20} className="shrink-0" /> Switch account
              </button>
              <Link role="menuitem" to="/settings/billing" onClick={() => setProfileMenuOpen(false)} className={POPOVER_ITEM}>
                <LayoutDashboard size={20} className="shrink-0" /> Manage subscription
              </Link>
              <Link role="menuitem" to="/help" onClick={() => setProfileMenuOpen(false)} className={POPOVER_ITEM}>
                <LifeBuoy size={20} className="shrink-0" /> Help centre
              </Link>
              <button role="menuitem" onClick={() => { setProfileMenuOpen(false); doLogout() }} className={cx(POPOVER_ITEM, 'text-rose-600 dark:text-rose-400')}>
                <LogOut size={20} className="shrink-0" /> Log out
              </button>
            </div>
          )}
          <div className={cx('flex items-center gap-1', collapsed ? 'flex-col' : 'flex-col lg:flex-row')}>
            <button onClick={() => navigate('/profile')} title={me?.displayName ?? 'Profile'} className="flex min-w-0 flex-1 items-center gap-3 rounded-full px-2 py-2 text-left transition-colors hover:bg-mist dark:hover:bg-navy-800">
              <Avatar user={me} size={40} showOnline />
              <span className={cx('min-w-0 flex-1', labelCls)}>
                <span className="flex items-center gap-1 truncate text-[15px] font-medium leading-tight">
                  {me?.displayName}
                  {me?.verified && <VerifiedBadge size={14} />}
                </span>
                <span className="block truncate text-sm leading-tight text-textgrey">@{me?.username}</span>
              </span>
            </button>
            <button
              onClick={() => setProfileMenuOpen((v) => !v)}
              aria-expanded={profileMenuOpen}
              aria-haspopup="menu"
              aria-label="Account options"
              title="Account options"
              className={cx('shrink-0 rounded-full p-2 text-slate-500 transition-colors hover:bg-mist hover:text-navy-900 dark:text-slate-400 dark:hover:bg-navy-800 dark:hover:text-white', collapsed ? 'flex' : 'hidden lg:flex')}
            >
              <MoreHorizontal size={20} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  )
}
