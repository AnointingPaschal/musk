import React from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Bell, Compass, Home, Menu, MessageCircle, Plus, Search, User, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { useApiStatus } from '../lib/uiStore'
import { Logo, Avatar } from './ui'
import { NAV_GROUPS, TOP_NAV_ITEMS, NavItemLink } from './LeftSidebar'
import { cx } from '../lib/utils'

/**
 * Mobile navigation: a slim top header (logo, search, notifications bell,
 * avatar), a bottom tab bar with a centred compose button, and a slide-out
 * drawer that renders the same grouped nav definitions as LeftSidebar
 * (imported, never copied) so the two can never drift apart.
 */

const BOTTOM_NAV = [
  { to: '/home', label: 'Home', icon: Home, end: true },
  { to: '/explore', label: 'Explore', icon: Compass },
  { to: '/messages', label: 'Messages', icon: MessageCircle, badge: 'messages' as const },
  { to: '/profile', label: 'Profile', icon: User },
]

export function MobileTopHeader({ onOpenDrawer }: { onOpenDrawer: () => void }) {
  const { state, me } = useStore()
  const apiStatus = useApiStatus()
  const navigate = useNavigate()
  const unread = state.notifications.filter((n) => n.userId === me?.id && !n.read).length
  return (
    <header className="fixed inset-x-0 top-0 z-30 flex items-center gap-1 border-b border-border bg-white px-3 py-2.5 dark:border-navy-700 dark:bg-navy-950 md:hidden">
      <button onClick={onOpenDrawer} aria-label="Open navigation menu" className="rounded-full p-2 text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800">
        <Menu size={21} />
      </button>
      <Link to="/home" aria-label="MUSK home" className="shrink-0"><Logo size={30} withWordmark={false} /></Link>
      {/* Mobile offline indicator — the desktop pill lives in the md+ header,
          so without this a phone user has no way to tell live from demo. */}
      {apiStatus === 'offline' && (
        <span className="ml-1 shrink-0 rounded-full bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-700 dark:text-amber-400" title="The Worker API could not be reached, so this page is showing demo data.">
          Offline
        </span>
      )}
      <div className="ml-auto flex items-center gap-1">
        <button onClick={() => navigate('/search')} aria-label="Search" className="rounded-full p-2 text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800">
          <Search size={20} />
        </button>
        <button onClick={() => navigate('/notifications')} aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`} className="relative rounded-full p-2 text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800">
          <Bell size={20} />
          {unread > 0 && (
            <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-royal px-1 text-[10px] font-bold text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>
        <button onClick={() => navigate('/profile')} aria-label="Your profile" className="ml-1 rounded-full">
          <Avatar user={me} size={32} />
        </button>
      </div>
    </header>
  )
}

export function MobileBottomNav() {
  const { state, me } = useStore()
  const navigate = useNavigate()
  const unreadMessages = state.messages.filter((m) => m.senderId !== me?.id && !m.readBy.includes(me?.id ?? '') && !m.deleted).length
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white dark:border-navy-700 dark:bg-navy-950 md:hidden" aria-label="Mobile">
      <div className="grid grid-cols-5">
        {BOTTOM_NAV.slice(0, 2).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} title={item.label} className={({ isActive }) => cx('flex min-w-0 flex-col items-center gap-1 py-2.5 text-[11px] font-medium', isActive ? 'text-royal' : 'text-slate-500 dark:text-slate-400')}>
            <item.icon size={21} />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
        <button
          onClick={() => navigate('/home?compose=1')}
          aria-label="Create a post"
          className="flex flex-col items-center justify-center py-1.5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-navy-900 text-white shadow-lift">
            <Plus size={22} />
          </span>
          <span className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">Post</span>
        </button>
        {BOTTOM_NAV.slice(2).map((item) => (
          <NavLink key={item.to} to={item.to} title={item.label} className={({ isActive }) => cx('relative flex min-w-0 flex-col items-center gap-1 py-2.5 text-[11px] font-medium', isActive ? 'text-royal' : 'text-slate-500 dark:text-slate-400')}>
            <span className="relative">
              <item.icon size={21} />
              {item.badge === 'messages' && unreadMessages > 0 && (
                <span className="absolute -right-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-royal px-1 text-[10px] font-bold text-white">
                  {unreadMessages > 99 ? '99+' : unreadMessages}
                </span>
              )}
            </span>
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, me } = useStore()
  const navigate = useNavigate()

  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  const unread = state.notifications.filter((n) => n.userId === me?.id && !n.read).length
  const unreadMessages = state.messages.filter((m) => m.senderId !== me?.id && !m.readBy.includes(me?.id ?? '') && !m.deleted).length
  const badgeFor = (to: string) => (to === '/notifications' ? unread : to === '/messages' ? unreadMessages : 0)
  const visible = (items: typeof TOP_NAV_ITEMS) => items.filter((i) => !i.flag || state.featureFlags[i.flag])

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
      <button aria-label="Close navigation menu" className="absolute inset-0 bg-navy-950/60" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 flex w-[300px] max-w-[85vw] flex-col bg-white shadow-lift dark:bg-navy-950">
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3 dark:border-navy-700">
          <Logo size={30} />
          <button onClick={onClose} aria-label="Close navigation menu" className="rounded-full p-2 text-slate-500 hover:bg-mist dark:hover:bg-navy-800">
            <X size={20} />
          </button>
        </div>
        <button
          onClick={() => { onClose(); navigate('/profile') }}
          className="flex shrink-0 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-mist dark:hover:bg-navy-800"
        >
          <Avatar user={me} size={40} showOnline />
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-medium">{me?.displayName}</span>
            <span className="block truncate text-sm text-textgrey">@{me?.username}</span>
          </span>
        </button>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label="Main">
          {visible(TOP_NAV_ITEMS).map((item) => (
            <span key={item.to} onClick={onClose} className="block">
              <NavItemLink item={item} collapsed={false} badgeCount={badgeFor(item.to)} forceLabels />
            </span>
          ))}
          {NAV_GROUPS.map((group) => {
            const items = visible(group.items)
            if (items.length === 0) return null
            return (
              <div key={group.id} className="pt-3">
                <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-[0.12em] text-textgrey dark:text-slate-400">{group.label}</p>
                {items.map((item) => (
                  <span key={`${group.id}:${item.to}:${item.label}`} onClick={onClose} className="block">
                    <NavItemLink item={item} collapsed={false} badgeCount={badgeFor(item.to)} forceLabels />
                  </span>
                ))}
              </div>
            )
          })}
        </nav>
        <div className="shrink-0 border-t border-border p-3 dark:border-navy-700">
          <button
            onClick={() => { onClose(); navigate('/home?compose=1') }}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-navy-900 py-3 text-[16px] font-bold text-white transition-colors hover:bg-navy-800"
          >
            <Plus size={20} /> Post
          </button>
        </div>
      </div>
    </div>
  )
}

export default function MobileNavigation() {
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  return (
    <>
      <MobileTopHeader onOpenDrawer={() => setDrawerOpen(true)} />
      <MobileBottomNav />
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
    </>
  )
}
