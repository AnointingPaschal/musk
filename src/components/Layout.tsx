import React from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { ArrowLeftRight, Bell, Bookmark, Briefcase, Clock, Code, Compass, Home, Image, LayoutGrid, LifeBuoy, List, LogOut, MessageCircle, Moon, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Plus, Radio, Search, Settings, ShieldCheck, Sparkles, Sun, TrendingUp, User, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { navLabel, type NavLabelKey } from '../lib/i18n'
import { getTrendingHashtags } from '../lib/trending'
import { Logo, Avatar, Btn, Card, Toasts, VerifiedBadge } from './ui'
import { cx } from '../lib/utils'

/**
 * Composer behaviour: the Create/Post button (and the mobile floating compose
 * button) navigate to /home?compose=1. The Feed page opens its composer
 * whenever the `compose=1` search param is present.
 *
 * Sidebar: X-style, ~250px wide on lg+, icons-only (76px) on md–lg and
 * whenever the user collapses it. The collapsed state persists in
 * settings.sidebarCollapsed. The right rail appears from lg.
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

/** Close a popover on outside click or Escape. The toggle button must live inside `ref`. */
function useCloseOnOutside(open: boolean, onClose: () => void, ref: React.RefObject<HTMLElement | null>) {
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

const POPOVER_ITEM = 'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[15px] font-medium text-slate-700 transition-colors hover:bg-mist dark:text-slate-200 dark:hover:bg-navy-800'

export default function Layout() {
  const { state, me, setTheme, setSidebarCollapsed, logout, pushToast, toasts, dismissToast, follow, unfollow } = useStore()
  const navigate = useNavigate()
  const [query, setQuery] = React.useState('')
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = React.useState(false)
  const moreRef = React.useRef<HTMLDivElement | null>(null)
  const profileRef = React.useRef<HTMLDivElement | null>(null)
  const closeMore = React.useCallback(() => setMoreOpen(false), [])
  const closeProfileMenu = React.useCallback(() => setProfileMenuOpen(false), [])
  useCloseOnOutside(moreOpen, closeMore, moreRef)
  useCloseOnOutside(profileMenuOpen, closeProfileMenu, profileRef)

  const unread = state.notifications.filter((n) => n.userId === me?.id && !n.read).length
  const unreadMessages = state.messages.filter((m) => m.senderId !== me?.id && !m.readBy.includes(me?.id ?? '') && !m.deleted).length
  const visibleNav = NAV.filter((n) => !n.flag || state.featureFlags[n.flag])
  const dark = state.settings.theme === 'dark'
  const collapsed = state.settings.sidebarCollapsed
  const isStaff = me?.role === 'admin' || me?.role === 'moderator' || me?.role === 'support'

  const doSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return
    navigate(`/search?q=${encodeURIComponent(query.trim())}`)
    pushToast({ title: 'Search', body: `Showing results for “${query.trim()}”`, kind: 'info' })
  }

  const openComposer = () => navigate('/home?compose=1')
  const doLogout = () => { logout(); navigate('/auth') }
  const switchAccount = () => { logout(); navigate('/login') }

  // Right rail data, straight from the store. Trending uses the one shared
  // derivation (src/lib/trending.ts) — hashtag counts, with a keyword
  // fallback from the most-liked posts when no hashtags exist yet.
  const trending = React.useMemo(() => getTrendingHashtags(state.posts), [state.posts])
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

  // Icons-only below lg (tablet) and whenever the user collapses the sidebar.
  const iconOnly = (extra?: string) => cx(collapsed ? 'justify-center' : 'justify-center lg:justify-start', extra)
  const labelCls = collapsed ? 'hidden' : 'hidden lg:inline'
  const badgeFor = (to: string) => {
    const count = to === '/notifications' ? unread : to === '/messages' ? unreadMessages : 0
    if (count === 0) return null
    if (collapsed) {
      return <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-royal ring-2 ring-white dark:ring-navy-950" aria-label={`${count} unread`} />
    }
    return (
      <span className="ml-auto hidden rounded-full bg-navy-900 px-2 py-0.5 text-[11px] font-bold text-white lg:inline-block dark:bg-royal">
        {count > 99 ? '99+' : count}
      </span>
    )
  }

  const MORE_ITEMS: { label: string; icon: React.ComponentType<{ size?: number | string; className?: string }>; to?: string; action?: 'theme' | 'logout' }[] = [
    { label: 'Lists', icon: List, to: '/lists' },
    { label: 'Bookmarks', icon: Bookmark, to: '/bookmarks' },
    { label: 'Moments', icon: Clock, to: '/moments' },
    { label: 'Media centre', icon: Image, to: '/media' },
    { label: 'Developer centre', icon: Code, to: '/developer' },
    { label: 'Help centre', icon: LifeBuoy, to: '/support' },
    { label: 'Settings', icon: Settings, to: '/settings' },
    { label: dark ? 'Light theme' : 'Dark theme', icon: dark ? Sun : Moon, action: 'theme' },
    { label: 'Log out', icon: LogOut, action: 'logout' },
  ]

  return (
    <div className="min-h-screen">
      {/* Left sidebar — X-style: 250px on lg+, icons-only 76px on md–lg and when collapsed */}
      <aside className={cx('fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-border bg-white dark:border-navy-700 dark:bg-navy-950 md:flex', collapsed ? 'w-[76px]' : 'w-[76px] lg:w-[264px]')}>
        <div className={cx('flex pt-4', collapsed ? 'flex-col items-center gap-2 px-2' : 'flex-row items-center justify-center px-3 lg:justify-between lg:px-5')}>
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

        <nav className="mt-2 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2 lg:px-3" aria-label="Main">
          {visibleNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              title={navLabel(state.language, item.key)}
              className={({ isActive }) => cx(
                'relative flex items-center gap-3 rounded-full px-2.5 py-2.5 text-[19px] font-medium transition-colors',
                iconOnly(),
                isActive
                  ? 'font-bold text-navy-900 dark:text-white'
                  : 'text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800',
              )}
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-full bg-royal" aria-hidden="true" />}
                  <item.icon size={24} className={cx('shrink-0', isActive ? 'text-royal' : undefined)} />
                  <span className={cx('min-w-0 truncate', labelCls)}>{navLabel(state.language, item.key)}</span>
                  {badgeFor(item.to)}
                </>
              )}
            </NavLink>
          ))}
          {isStaff && (
            <NavLink
              to="/admin"
              title="Admin Portal"
              className={({ isActive }) => cx(
                'mt-2 flex items-center gap-3 rounded-full border border-border px-2.5 py-2.5 text-[19px] font-semibold text-navy-900 dark:border-navy-700 dark:text-white',
                iconOnly(),
                isActive ? 'bg-lightblue dark:bg-navy-800' : 'hover:bg-mist dark:hover:bg-navy-800',
              )}
            >
              <ShieldCheck size={24} className="shrink-0 text-royal" />
              <span className={cx('min-w-0 truncate', labelCls)}>Admin Portal</span>
            </NavLink>
          )}
        </nav>

        {/* Large full-width Post button under the nav */}
        <div className="px-3 pb-2">
          {collapsed ? (
            <button onClick={openComposer} title="Post" aria-label="Post" className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-navy-900 text-white shadow-lift transition-colors hover:bg-navy-800">
              <Plus size={24} />
            </button>
          ) : (
            <>
              <button onClick={openComposer} className="hidden w-full items-center justify-center gap-2 rounded-full bg-navy-900 py-3 text-[19px] font-bold text-white shadow-lift transition-colors hover:bg-navy-800 lg:flex">
                <Plus size={22} /> Post
              </button>
              <button onClick={openComposer} title="Post" aria-label="Post" className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-navy-900 text-white shadow-lift transition-colors hover:bg-navy-800 lg:hidden">
                <Plus size={24} />
              </button>
            </>
          )}
        </div>

        <div className="border-t border-border p-2 dark:border-navy-700 lg:p-3">
          {/* More menu at the bottom of the nav */}
          <div className="relative" ref={moreRef}>
            {moreOpen && (
              <div className="absolute bottom-full left-0 z-50 mb-2 w-64 rounded-2xl border border-border bg-white p-1.5 shadow-lift dark:border-navy-700 dark:bg-navy-900" role="menu">
                {MORE_ITEMS.map((item) => (
                  <button
                    key={item.label}
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false)
                      if (item.action === 'theme') setTheme(dark ? 'light' : 'dark')
                      else if (item.action === 'logout') doLogout()
                      else if (item.to) navigate(item.to)
                    }}
                    className={cx(POPOVER_ITEM, item.action === 'logout' && 'text-rose-600 dark:text-rose-400')}
                  >
                    <item.icon size={20} className="shrink-0" /> {item.label}
                  </button>
                ))}
              </div>
            )}
            <button
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              title="More"
              className={cx('flex w-full items-center gap-4 rounded-full px-3 py-3 text-xl font-medium text-slate-600 transition-colors hover:bg-mist dark:text-slate-300 dark:hover:bg-navy-800', iconOnly())}
            >
              <MoreHorizontal size={24} className="shrink-0" />
              <span className={cx('min-w-0 truncate', labelCls)}>More</span>
            </button>
          </div>

          {/* Profile card at the very bottom */}
          <div className="relative mt-1" ref={profileRef}>
            {profileMenuOpen && (
              <div className="absolute bottom-full left-0 z-50 mb-2 w-64 rounded-2xl border border-border bg-white p-1.5 shadow-lift dark:border-navy-700 dark:bg-navy-900" role="menu">
                <button role="menuitem" onClick={() => { setProfileMenuOpen(false); switchAccount() }} className={POPOVER_ITEM}>
                  <ArrowLeftRight size={20} className="shrink-0" /> Switch account
                </button>
                <button role="menuitem" onClick={() => { setProfileMenuOpen(false); doLogout() }} className={cx(POPOVER_ITEM, 'text-rose-600 dark:text-rose-400')}>
                  <LogOut size={20} className="shrink-0" /> Log out
                </button>
              </div>
            )}
            <div className={cx('flex items-center gap-1', collapsed ? 'flex-col' : 'flex-col lg:flex-row')}>
              <button onClick={() => navigate('/profile')} title={me?.displayName ?? 'Profile'} className="flex min-w-0 flex-1 items-center gap-3 rounded-full px-2 py-2 text-left transition-colors hover:bg-mist dark:hover:bg-navy-800">
                <Avatar user={me} size={40} showOnline />
                <span className={cx('min-w-0 flex-1', labelCls)}>
                  <span className="block truncate text-[15px] font-bold leading-tight">{me?.displayName}</span>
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

      {/* Right sidebar — 300px, from lg */}
      <aside className="fixed inset-y-0 right-0 z-40 hidden w-[300px] flex-col gap-4 overflow-y-auto border-l border-border bg-white px-4 py-5 dark:border-navy-700 dark:bg-navy-950 lg:flex" aria-label="Discover">
        <Card className="p-4">
          <h2 className="flex items-center gap-2 text-sm font-bold"><TrendingUp size={16} className="text-royal" /> Trending</h2>
          {trending.length === 0 ? (
            <p className="mt-3 text-sm text-textgrey">No trending topics yet.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {trending.map(({ tag, count }) => (
                <li key={tag}>
                  <Link to={`/search?q=${encodeURIComponent(tag)}`} className="block rounded-lg px-1 py-0.5 hover:bg-mist dark:hover:bg-navy-800">
                    <span className="block truncate text-sm font-semibold text-navy-900 dark:text-white">{tag}</span>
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
                        <span className="min-w-0 truncate">{r.title}</span>
                      </span>
                      <span className="block truncate text-xs text-textgrey">{host?.displayName ?? 'Unknown host'} · {r.audienceIds.length + r.speakers.length} listening</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          <Link to="/live" className="mt-3 inline-block text-sm font-semibold text-royal hover:underline">Browse all live rooms →</Link>
        </Card>
      </aside>

      <div className={cx('md:pl-[76px]', collapsed ? '' : 'lg:pl-[250px]', 'lg:pr-[300px]')}>
        {/* Demo banner — slim strip ABOVE the sticky header so it scrolls away and never covers headings */}
        <div className="border-b border-border bg-lightblue px-4 py-1.5 text-center text-[11px] font-medium text-navy-800 dark:border-navy-700 dark:bg-navy-800 dark:text-slate-300">
          Demo mode — sample data, no real accounts yet. Sign in with the demo credentials on the login screen.
        </div>
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-border bg-white dark:border-navy-700 dark:bg-navy-950">
          <div className="mx-auto flex w-full max-w-[680px] items-center gap-3 px-4 py-3">
            <div className="md:hidden"><Logo size={30} withWordmark={false} /></div>
            <form onSubmit={doSearch} className="relative hidden min-w-0 flex-1 sm:block" role="search">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people, posts, communities…" aria-label="Search" className="w-full rounded-full border border-border bg-mist py-2 pl-10 pr-4 text-sm dark:border-navy-700 dark:bg-navy-800" />
            </form>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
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

      {/* Floating compose button — mobile only */}
      <button
        onClick={openComposer}
        aria-label="Create a post"
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-navy-900 text-white shadow-lift transition-colors hover:bg-navy-800 md:hidden"
      >
        <Plus size={24} />
      </button>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white dark:border-navy-700 dark:bg-navy-950 md:hidden" aria-label="Mobile">
        <div className="grid grid-cols-5">
          {MOBILE_NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} title={navLabel(state.language, item.key)} className={({ isActive }) => cx('flex min-w-0 flex-col items-center gap-1 py-2.5 text-[11px] font-medium', isActive ? 'text-royal' : 'text-slate-500 dark:text-slate-400')}>
              <item.icon size={21} />
              <span className="truncate">{navLabel(state.language, item.key)}</span>
            </NavLink>
          ))}
        </div>
      </nav>
      <Toasts toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}
