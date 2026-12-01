import React from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Bell, Bookmark, Briefcase, Compass, Home, LayoutGrid, List, MessageCircle, Moon, Plus, Radio, Search, Settings, Sparkles, Sun, User, Users, Clock, LogOut, ShieldCheck, TrendingUp } from 'lucide-react'
import { useStore } from '../lib/store'
import { navLabel, type NavLabelKey } from '../lib/i18n'
import { Logo, Avatar, Btn, Card, Toasts, VerifiedBadge } from './ui'
import { cx } from '../lib/utils'

/**
 * Composer behaviour: the Create button (and the mobile floating compose
 * button) navigate to /home?compose=1. The Feed page opens its composer
 * whenever the `compose=1` search param is present.
 */

const NAV = [
  { to: '/home', label: 'Home', key: 'home' as NavLabelKey, icon: Home, end: true },
  { to: '/explore', label: 'Explore', key: 'explore' as NavLabelKey, icon: Compass },
  { to: '/notifications', label: 'Notifications', key: 'notifications' as NavLabelKey, icon: Bell },
  { to: '/messages', label: 'Messages', key: 'messages' as NavLabelKey, icon: MessageCircle },
  { to: '/communities', label: 'Communities', key: 'communities' as NavLabelKey, icon: Users },
  { to: '/live', label: 'Live', key: 'live' as NavLabelKey, icon: Radio, flag: 'liveRooms' as const },
  { to: '/bookmarks', label: 'Bookmarks', key: 'bookmarks' as NavLabelKey, icon: Bookmark },
  { to: '/lists', label: 'Lists', key: 'lists' as NavLabelKey, icon: List },
  { to: '/moments', label: 'Moments', key: 'moments' as NavLabelKey, icon: Clock, flag: 'moments' as const },
  { to: '/workspace', label: 'Workspace', key: 'workspace' as NavLabelKey, icon: LayoutGrid, flag: 'workspace' as const },
  { to: '/business', label: 'Business', key: 'business' as NavLabelKey, icon: Briefcase, flag: 'business' as const },
  { to: '/ai', label: 'AI Assistant', key: 'ai' as NavLabelKey, icon: Sparkles, flag: 'aiAssistant' as const },
  { to: '/profile', label: 'Profile', key: 'profile' as NavLabelKey, icon: User },
  { to: '/settings', label: 'Settings', key: 'settings' as NavLabelKey, icon: Settings },
]

const MOBILE_NAV = [
  { to: '/home', label: 'Home', key: 'home' as NavLabelKey, icon: Home, end: true },
  { to: '/explore', label: 'Explore', key: 'explore' as NavLabelKey, icon: Compass },
  { to: '/messages', label: 'Messages', key: 'messages' as NavLabelKey, icon: MessageCircle },
  { to: '/live', label: 'Live', key: 'live' as NavLabelKey, icon: Radio },
  { to: '/profile', label: 'Profile', key: 'profile' as NavLabelKey, icon: User },
]

export default function Layout() {
  const { state, me, setTheme, logout, pushToast, toasts, dismissToast, follow, unfollow } = useStore()
  const navigate = useNavigate()
  const [query, setQuery] = React.useState('')
  const unread = state.notifications.filter((n) => n.userId === me?.id && !n.read).length
  const unreadMessages = state.messages.filter((m) => m.senderId !== me?.id && !m.readBy.includes(me?.id ?? '') && !m.deleted).length
  const visibleNav = NAV.filter((n) => !n.flag || state.featureFlags[n.flag])
  const dark = state.settings.theme === 'dark'
  const isStaff = me?.role === 'admin' || me?.role === 'moderator' || me?.role === 'support'

  const doSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)
    pushToast({ title: 'Search', body: `Showing results for “${query.trim()}”`, kind: 'info' })
  }

  // Right rail data, straight from the store.
  const trending = React.useMemo(() => {
    const counts = new Map<string, number>()
    for (const p of state.posts) {
      for (const m of p.text.match(/#[\w-]+/g) ?? []) counts.set(m, (counts.get(m) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
  }, [state.posts])
  const whoToFollow = React.useMemo(
    () =>
      state.users
        .filter((u) => u.id !== me?.id && u.status === 'active' && !(me?.following ?? []).includes(u.id))
        .sort((a, b) => b.followers.length - a.followers.length)
        .slice(0, 3),
    [state.users, me],
  )
  const liveRooms = state.liveRooms.filter((r) => r.live).slice(0, 3)
  const userById = (id: string) => state.users.find((u) => u.id === id)

  return (
    <div className="min-h-screen">
      {/* Left sidebar — 250px, desktop only */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[250px] flex-col border-r border-border bg-white dark:border-navy-700 dark:bg-navy-950 md:flex">
        <div className="px-5 pb-2 pt-5"><Logo /></div>
        <div className="px-4 pt-3">
          <Btn className="w-full" onClick={() => navigate('/home?compose=1')}>
            <Plus size={18} /> Create
          </Btn>
        </div>
        <nav className="mt-3 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label="Main">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={navLabel(state.language, item.key)}
              className={({ isActive }) => cx(
                'relative flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-lightblue font-semibold text-navy-900 dark:bg-navy-800 dark:text-white'
                  : 'text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800',
              )}
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-royal" aria-hidden="true" />}
                  <item.icon size={19} className={isActive ? 'text-royal' : undefined} />
                  {navLabel(state.language, item.key)}
                  {item.to === '/notifications' && unread > 0 && (
                    <span className="ml-auto rounded-full bg-royal px-2 py-0.5 text-[11px] font-bold text-white">{unread}</span>
                  )}
                  {item.to === '/messages' && unreadMessages > 0 && (
                    <span className="ml-auto rounded-full bg-royal px-2 py-0.5 text-[11px] font-bold text-white">{unreadMessages}</span>
                  )}
                </>
              )}
            </NavLink>
          ))}
          {isStaff && (
            <NavLink to="/admin" title="Admin Portal" className={({ isActive }) => cx('mt-2 flex items-center gap-3 rounded-[10px] border border-border px-3 py-2.5 text-sm font-semibold text-navy-900 dark:border-navy-700 dark:text-white', isActive ? 'bg-lightblue dark:bg-navy-800' : 'hover:bg-mist dark:hover:bg-navy-800')}>
              <ShieldCheck size={19} className="text-royal" /> Admin Portal
            </NavLink>
          )}
        </nav>
        <div className="border-t border-border p-3 dark:border-navy-700">
          <button onClick={() => navigate('/profile')} className="flex w-full items-center gap-3 rounded-[10px] px-2 py-2 text-left hover:bg-mist dark:hover:bg-navy-800">
            <Avatar user={me} size={38} showOnline />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{me?.displayName}</span>
              <span className="block truncate text-xs text-textgrey">@{me?.username}</span>
            </span>
          </button>
          <button onClick={() => { logout(); navigate('/auth') }} className="mt-1 flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40">
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>

      {/* Right sidebar — 300px, wide screens only */}
      <aside className="fixed inset-y-0 right-0 z-40 hidden w-[300px] flex-col gap-4 overflow-y-auto border-l border-border bg-white px-4 py-5 dark:border-navy-700 dark:bg-navy-950 xl:flex" aria-label="Discover">
        <Card className="p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold"><TrendingUp size={16} className="text-royal" /> Trending</h2>
          {trending.length === 0 ? (
            <p className="mt-3 text-sm text-textgrey">No trending topics yet.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {trending.map(([tag, count]) => (
                <li key={tag}>
                  <Link to={`/search?q=${encodeURIComponent(tag)}`} className="block rounded-lg px-1 py-0.5 hover:bg-mist dark:hover:bg-navy-800">
                    <span className="block text-sm font-semibold text-navy-900 dark:text-white">{tag}</span>
                    <span className="block text-xs text-textgrey">{count} {count === 1 ? 'post' : 'posts'}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Users size={16} className="text-royal" /> Who to follow</h2>
          {whoToFollow.length === 0 ? (
            <p className="mt-3 text-sm text-textgrey">You follow everyone here.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {whoToFollow.map((u) => {
                const following = (me?.following ?? []).includes(u.id)
                return (
                  <li key={u.id} className="flex items-center gap-2.5">
                    <Link to={`/profile/${u.username}`} className="shrink-0"><Avatar user={u} size={36} /></Link>
                    <Link to={`/profile/${u.username}`} className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 truncate text-sm font-semibold">{u.displayName}{u.verified && <VerifiedBadge size={13} />}</span>
                      <span className="block truncate text-xs text-textgrey">@{u.username} · {u.followers.length} followers</span>
                    </Link>
                    <Btn variant={following ? 'secondary' : 'primary'} className="!px-3 !py-1.5 !text-xs" onClick={() => (following ? unfollow(u.id) : follow(u.id))}>
                      {following ? 'Following' : 'Follow'}
                    </Btn>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
        <Card className="p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold"><Radio size={16} className="text-royal" /> Live rooms</h2>
          {liveRooms.length === 0 ? (
            <p className="mt-3 text-sm text-textgrey">No rooms are live right now.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {liveRooms.map((r) => {
                const host = userById(r.hostId)
                return (
                  <li key={r.id}>
                    <Link to="/live" className="block rounded-lg px-1 py-0.5 hover:bg-mist dark:hover:bg-navy-800">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-navy-900 dark:text-white">
                        <span className="h-2 w-2 shrink-0 animate-pulseDot rounded-full bg-success" aria-hidden="true" />
                        {r.title}
                      </span>
                      <span className="block text-xs text-textgrey">{host?.displayName ?? 'Unknown host'} · {r.audienceIds.length + r.speakers.length} listening</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          <Link to="/live" className="mt-3 inline-block text-sm font-semibold text-royal hover:underline">Browse all live rooms →</Link>
        </Card>
      </aside>

      <div className="md:pl-[250px] xl:pr-[300px]">
        {/* Demo banner — slim strip ABOVE the sticky header so it scrolls away and never covers headings */}
        <div className="border-b border-border bg-lightblue px-4 py-1.5 text-center text-[11px] font-medium text-navy-800 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-300">
          Demo mode — sample data, no real accounts yet. Sign in with the demo credentials on the login screen.
        </div>
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-border bg-white dark:border-navy-700 dark:bg-navy-950">
          <div className="mx-auto flex w-full max-w-[680px] items-center gap-3 px-4 py-3">
            <div className="md:hidden"><Logo size={30} withWordmark={false} /></div>
            <form onSubmit={doSearch} className="relative hidden flex-1 sm:block" role="search">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people, posts, communities…" aria-label="Search" className="w-full rounded-full border border-border bg-mist py-2 pl-10 pr-4 text-sm dark:border-navy-700 dark:bg-navy-800" />
            </form>
            <div className="ml-auto flex items-center gap-1.5">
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

        <main className="mx-auto w-full max-w-[680px] px-4 pb-24 pt-5 md:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Floating compose button — mobile only */}
      <button
        onClick={() => navigate('/home?compose=1')}
        aria-label="Create a post"
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-navy-900 text-white shadow-lift transition-colors hover:bg-navy-800 md:hidden"
      >
        <Plus size={24} />
      </button>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white dark:border-navy-700 dark:bg-navy-950 md:hidden" aria-label="Mobile">
        <div className="grid grid-cols-5">
          {MOBILE_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} title={navLabel(state.language, item.key)} className={({ isActive }) => cx('flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium', isActive ? 'text-royal' : 'text-slate-500 dark:text-slate-400')}>
              <item.icon size={21} />
              {navLabel(state.language, item.key)}
            </NavLink>
          ))}
        </div>
      </nav>
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
