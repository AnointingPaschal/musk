import React from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { Bell, Moon, Search, Sun } from 'lucide-react'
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
  const [query, setQuery] = React.useState('')

  const unread = state.notifications.filter((n) => n.userId === me?.id && !n.read).length
  const dark = state.settings.theme === 'dark'
  const collapsed = state.settings.sidebarCollapsed

  const doSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)
    pushToast({ title: 'Search', body: `Showing results for “${query.trim()}”`, kind: 'info' })
  }

  return (
    <div className="min-h-screen">
      <LeftSidebar />
      <RightSidebar
        variant="home"
        className="fixed inset-y-0 right-0 z-40 hidden w-[300px] border-l border-border bg-white px-4 py-5 dark:border-navy-700 dark:bg-navy-950 lg:flex"
      />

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
        {/* Top bar — desktop only; MobileNavigation owns the mobile header */}
        <header className="sticky top-0 z-30 hidden border-b border-border bg-white dark:border-navy-700 dark:bg-navy-950 md:block">
          <div className="mx-auto flex w-full max-w-[680px] items-center gap-3 px-4 py-3">
            <div className="md:hidden"><Logo size={30} withWordmark={false} /></div>
            <form onSubmit={doSearch} className="relative hidden min-w-0 flex-1 sm:block" role="search">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people, posts, communities…" aria-label="Search" className="w-full rounded-full border border-border bg-mist py-2 pl-10 pr-4 text-sm dark:border-navy-700 dark:bg-navy-800" />
            </form>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              {/* Honest offline indicator: only when a Worker URL is
                  configured but unreachable. In demo mode (no Worker URL)
                  this never shows — demo data is the expected default. */}
              {apiStatus === 'offline' && (
                <span className="hidden rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-700 sm:inline-block dark:text-amber-400" title="The Worker API could not be reached, so this page is showing demo data.">
                  Offline demo data — API unreachable
                </span>
              )}
              <Btn variant="ghost" className="!px-2.5" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
                {dark ? <Sun size={19} /> : <Moon size={19} />}
              </Btn>
              <button onClick={() => navigate('/notifications')} aria-label="Notifications" className="relative rounded-[10px] p-2.5 text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800">
                <Bell size={19} />
                {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-royal px-1 text-[10px] font-bold text-white">{unread}</span>}
              </button>
              <button onClick={() => navigate('/profile')} aria-label="Your profile" className="rounded-full md:hidden"><Avatar user={me} size={34} /></button>
            </div>
          </div>
        </header>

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
