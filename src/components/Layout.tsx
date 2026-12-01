import React from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Bell, Compass, Home, MessageCircle, Moon, Search, Sun } from 'lucide-react'
import { useStore } from '../lib/store'
import { useApiStatus } from '../lib/uiStore'
import { Logo, Avatar, Btn, Toasts } from './ui'
import { cx } from '../lib/utils'
import LeftSidebar from './LeftSidebar'
import RightSidebar from './RightSidebar'
import MobileNavigation from './MobileNavigation'
import CommandPalette from './CommandPalette'

/**
 * Application shell (X-style, three columns on desktop):
 * - LeftSidebar: 264px expanded on lg+, icons-only 76px on md–lg and when
 *   collapsed (state persists in settings.sidebarCollapsed).
 * - Central content: max 680px, with the demo banner + sticky top bar.
 * - RightSidebar (home variant): 300px contextual rail from lg.
 * - MobileNavigation owns the mobile header, bottom tab bar and drawer.
 * - CommandPalette registers its own Ctrl+K / Cmd+K listener.
 *
 * Composer behaviour: the Create/Post button (sidebar, mobile compose and
 * the global create menu) navigate to /home?compose=1. The Feed page opens
 * its composer whenever the `compose=1` search param is present.
 */

export default function Layout() {
  const { state, me, setTheme, pushToast, toasts, dismissToast } = useStore()
  const apiStatus = useApiStatus()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [query, setQuery] = React.useState('')

  const unread = state.notifications.filter((n) => n.userId === me?.id && !n.read).length
  const unreadMessages = state.messages.filter((m) => m.senderId !== me?.id && !m.readBy.includes(me?.id ?? '') && !m.deleted).length
  const dark = state.settings.theme === 'dark'
  const collapsed = state.settings.sidebarCollapsed

  const doSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)
    pushToast({ title: 'Search', body: `Showing results for “${query.trim()}”`, kind: 'info' })
  }

  return (
    <div className="min-h-screen bg-mist dark:bg-navy-950">
      <LeftSidebar />
      <RightSidebar
        variant="home"
        className="fixed bottom-0 right-0 top-14 z-40 hidden w-[300px] border-l border-border bg-white px-4 py-5 dark:border-navy-700 dark:bg-navy-950 lg:flex"
      />

      {/* Desktop top bar (Facebook-style): logo + search left, icon nav
          centred, theme + profile right. Mobile keeps its own header. */}
      <header className="sticky top-0 z-40 hidden h-14 border-b border-border bg-white shadow-[0_1px_2px_rgba(16,24,40,0.05)] dark:border-navy-700 dark:bg-navy-950 md:block">
        <div className="flex h-14 w-full items-center gap-4 px-4">
          <Link to="/home" aria-label="MUSK home" className="shrink-0"><Logo /></Link>
          <form onSubmit={doSearch} className="relative hidden w-60 shrink-0 lg:block" role="search">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search MUSK" aria-label="Search MUSK" className="w-full rounded-full border border-border bg-mist py-2 pl-10 pr-4 text-sm dark:border-navy-700 dark:bg-navy-800" />
          </form>
          <nav className="mx-auto flex items-center gap-1" aria-label="Primary">
            {([
              { to: '/home', icon: Home, label: 'Home', badge: 0, active: pathname === '/home' || pathname === '/' },
              { to: '/explore', icon: Compass, label: 'Explore', badge: 0, active: pathname.startsWith('/explore') },
              { to: '/notifications', icon: Bell, label: 'Notifications', badge: unread, active: pathname.startsWith('/notifications') },
              { to: '/messages', icon: MessageCircle, label: 'Messages', badge: unreadMessages, active: pathname.startsWith('/messages') || pathname.startsWith('/chat') },
            ] as const).map((item) => (
              <Link key={item.to} to={item.to} aria-label={item.label} aria-current={item.active ? 'page' : undefined} className={cx('relative rounded-xl p-2.5 transition-colors', item.active ? 'bg-lightblue text-royal dark:bg-navy-800 dark:text-white' : 'text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800')}>
                <item.icon size={22} />
                {item.badge > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-royal px-1 text-[10px] font-bold text-white">{item.badge > 99 ? '99+' : item.badge}</span>}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            {apiStatus === 'offline' && (
              <span className="hidden rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-700 sm:inline-block dark:text-amber-400" title="The Worker API could not be reached, so this page is showing demo data.">
                Offline demo data — API unreachable
              </span>
            )}
            <Btn variant="ghost" className="!px-2.5" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </Btn>
            <button onClick={() => navigate('/profile')} aria-label="Your profile" className="rounded-full"><Avatar user={me} size={34} /></button>
          </div>
        </div>
      </header>

      <div className={cx('pt-[53px] md:pt-0', 'md:pl-[76px]', collapsed ? '' : 'lg:pl-[264px]', 'lg:pr-[300px]')}>
        {/* Demo banner — only when the app is NOT live on the Worker API.
            When live it is hidden entirely: showing "Demo mode" on a live
            app misleads users into thinking nothing changed. */}
        {apiStatus !== 'live' && (
          <div className="border-b border-border bg-lightblue px-4 py-1.5 text-center text-[11px] font-medium text-navy-800 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-300">
            {apiStatus === 'offline'
              ? 'Offline demo data — the Worker API could not be reached, so this page is showing demo data.'
              : 'Demo mode — sample data, no real accounts yet. Sign in with the demo credentials on the login screen.'}
          </div>
        )}

        <main className="mx-auto w-full max-w-[680px] min-w-0 px-4 pb-24 pt-5 md:pb-10">
          <Outlet />
        </main>
      </div>

      <MobileNavigation />
      <CommandPalette />
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
