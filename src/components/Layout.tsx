import React from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Bell, Briefcase, Home, MessageCircle, Moon, Phone, Radio, Search, Settings, Sparkles, Sun, Users, Zap, Clock, LayoutGrid, LogOut } from 'lucide-react'
import { useStore } from '../lib/store'
import { Logo, Avatar, Btn, Toasts } from './ui'
import { cx } from '../lib/utils'

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/calls', label: 'Calls', icon: Phone, flag: 'calls' as const },
  { to: '/communities', label: 'Communities', icon: Users },
  { to: '/live', label: 'Live', icon: Radio, flag: 'liveRooms' as const },
  { to: '/moments', label: 'Moments', icon: Clock, flag: 'moments' as const },
  { to: '/workspace', label: 'Workspace', icon: LayoutGrid, flag: 'workspace' as const },
  { to: '/ai', label: 'AI Assistant', icon: Sparkles, flag: 'aiAssistant' as const },
  { to: '/business', label: 'Business', icon: Briefcase, flag: 'business' as const },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const MOBILE_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/live', label: 'Live', icon: Radio },
  { to: '/moments', label: 'Moments', icon: Clock },
  { to: '/profile', label: 'Profile', icon: Users },
]

export default function Layout() {
  const { state, me, setTheme, logout, pushToast, toasts, dismissToast } = useStore()
  const navigate = useNavigate()
  const [query, setQuery] = React.useState('')
  const unread = state.notifications.filter((n) => n.userId === me?.id && !n.read).length
  const visibleNav = NAV.filter((n) => !n.flag || state.featureFlags[n.flag])
  const dark = state.settings.theme === 'dark'

  const doSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    navigate(`/?q=${encodeURIComponent(query.trim())}`)
    pushToast({ title: 'Search', body: `Showing results for “${query.trim()}”`, kind: 'info' })
  }

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200/80 bg-white/90 backdrop-blur-xl dark:border-navy-700/60 dark:bg-navy-950/90 md:flex">
        <div className="px-5 pb-2 pt-5"><Logo /></div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main">
          {visibleNav.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors', isActive ? 'gradient-bg text-white shadow-soft' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800')}>
              <item.icon size={19} />
              {item.label}
              {item.to === '/notifications' && unread > 0 && <span className="ml-auto rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">{unread}</span>}
              {item.to === '/chat' && state.messages.some((m) => m.senderId !== me?.id && !m.readBy.includes(me?.id ?? '') && !m.deleted) && <span className="ml-auto h-2 w-2 rounded-full bg-cyanx" />}
            </NavLink>
          ))}
          {me?.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => cx('mt-2 flex items-center gap-3 rounded-xl border border-violet/30 px-3.5 py-2.5 text-sm font-semibold text-violet dark:text-cyanx', isActive ? 'bg-violet/10' : 'hover:bg-violet/5')}>
              <Zap size={19} /> Admin Portal
            </NavLink>
          )}
        </nav>
        <div className="border-t border-slate-200/80 p-3 dark:border-navy-700/60">
          <button onClick={() => navigate('/profile')} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-slate-100 dark:hover:bg-navy-800">
            <Avatar user={me} size={38} showOnline />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{me?.displayName}</span>
              <span className="block truncate text-xs text-slate-500">@{me?.username}</span>
            </span>
          </button>
          <button onClick={() => { logout(); navigate('/auth') }} className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>

      <div className="md:pl-64">
        {/* Demo banner sits above the sticky header so it scrolls away and never covers page headings */}
        <div className="border-b border-amber-200/70 bg-amber-50 px-4 py-1.5 text-center text-[11px] font-medium text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          Demo mode — sample data, no real accounts yet. Sign in with the demo credentials on the login screen.
        </div>
        {/* Top bar */}
        <header className="sticky top-0 z-30 glass border-b border-slate-200/70 dark:border-navy-700/50">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
            <div className="md:hidden"><Logo size={30} withWordmark={false} /></div>
            <form onSubmit={doSearch} className="relative hidden flex-1 sm:block" role="search">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people, posts, communities…" aria-label="Search" className="w-full rounded-full border border-slate-300 bg-white py-2 pl-10 pr-4 text-sm dark:border-navy-600 dark:bg-navy-800" />
            </form>
            <div className="ml-auto flex items-center gap-1.5">
              <Btn variant="ghost" className="!px-2.5" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
                {dark ? <Sun size={19} /> : <Moon size={19} />}
              </Btn>
              <button onClick={() => navigate('/notifications')} aria-label="Notifications" className="relative rounded-xl p-2.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-navy-800">
                <Bell size={19} />
                {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{unread}</span>}
              </button>
              <button onClick={() => navigate('/profile')} aria-label="Your profile" className="rounded-full md:hidden"><Avatar user={me} size={34} /></button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 md:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-xl dark:border-navy-700/60 dark:bg-navy-950/95 md:hidden" aria-label="Mobile">
        <div className="grid grid-cols-5">
          {MOBILE_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cx('flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium', isActive ? 'text-violet dark:text-cyanx' : 'text-slate-500 dark:text-slate-400')}>
              <item.icon size={21} />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
