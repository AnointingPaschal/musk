import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell, Bookmark, Briefcase, Calendar, Clock, Code, Compass, FileText, HelpCircle, Home, LayoutGrid, LifeBuoy,
  List, MessageCircle, Mic, Plus, Radio, Search, Settings, ShieldCheck, Sparkles, User, Users, Wallet,
} from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar } from './ui'
import { cx } from '../lib/utils'

/**
 * Global command palette (Ctrl+K / Cmd+K). Self-contained: mount
 * `<CommandPalette />` once in the app shell and it registers its own global
 * keydown listener. Other components can open it by dispatching the
 * 'musk:open-command-palette' window event, or by using the exported
 * `openCommandPalette()` helper / `CommandPaletteButton`.
 *
 * Search covers verified routes, people, posts and communities, plus quick
 * actions. Results are fuzzy substring matches (prefix matches rank first).
 */

export const OPEN_COMMAND_PALETTE_EVENT = 'musk:open-command-palette'

export function openCommandPalette() {
  window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT))
}

export function CommandPaletteButton({ className }: { className?: string }) {
  return (
    <button
      onClick={openCommandPalette}
      aria-label="Open command palette"
      className={cx('inline-flex items-center gap-2 rounded-full border border-border bg-mist px-3 py-2 text-sm text-slate-500 transition-colors hover:bg-lightblue dark:border-navy-700 dark:bg-navy-800 dark:text-slate-300', className)}
    >
      <Search size={16} /> Search
      <kbd className="rounded border border-border bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 dark:border-navy-700 dark:bg-navy-900">Ctrl K</kbd>
    </button>
  )
}

interface PaletteResult {
  id: string
  kind: 'Page' | 'Person' | 'Post' | 'Community' | 'Action'
  label: string
  detail?: string
  icon: React.ComponentType<{ size?: number | string; className?: string }>
  run: () => void
}

function scoreMatch(haystack: string, query: string): number {
  const h = haystack.toLowerCase()
  const q = query.toLowerCase()
  const idx = h.indexOf(q)
  if (idx < 0) return -1
  // Prefix matches rank first, then earlier matches, then shorter labels.
  return (idx === 0 ? 1000 : 100 - idx) - h.length * 0.01
}

export function useCommandPalette() {
  const [open, setOpen] = React.useState(false)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    const onOpenEvent = () => setOpen(true)
    document.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_COMMAND_PALETTE_EVENT, onOpenEvent)
    }
  }, [])
  return { open, setOpen, openPalette: () => setOpen(true), closePalette: () => setOpen(false) }
}

export default function CommandPalette() {
  const { open, setOpen } = useCommandPalette()
  const { state, me } = useStore()
  const navigate = useNavigate()
  const [query, setQuery] = React.useState('')
  const [activeIndex, setActiveIndex] = React.useState(0)
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const lastFocusRef = React.useRef<HTMLElement | null>(null)
  const isStaff = me?.role === 'admin' || me?.role === 'moderator' || me?.role === 'support'

  const go = React.useCallback(
    (to: string) => {
      setOpen(false)
      navigate(to)
    },
    [navigate, setOpen],
  )

  const results = React.useMemo<PaletteResult[]>(() => {
    const q = query.trim()
    const pages: PaletteResult[] = [
      { id: 'page-home', kind: 'Page', label: 'Home', icon: Home, run: () => go('/home') },
      { id: 'page-explore', kind: 'Page', label: 'Explore', icon: Compass, run: () => go('/explore') },
      { id: 'page-search', kind: 'Page', label: 'Search', icon: Search, run: () => go('/search') },
      { id: 'page-notifications', kind: 'Page', label: 'Notifications', icon: Bell, run: () => go('/notifications') },
      { id: 'page-messages', kind: 'Page', label: 'Messages', icon: MessageCircle, run: () => go('/messages') },
      { id: 'page-calls', kind: 'Page', label: 'Calls', icon: Mic, run: () => go('/calls') },
      { id: 'page-communities', kind: 'Page', label: 'Communities', icon: Users, run: () => go('/communities') },
      { id: 'page-live', kind: 'Page', label: 'MUSK Live', icon: Radio, run: () => go('/live') },
      { id: 'page-moments', kind: 'Page', label: 'Moments', icon: Clock, run: () => go('/moments') },
      { id: 'page-articles', kind: 'Page', label: 'Articles', icon: FileText, run: () => go('/articles') },
      { id: 'page-events', kind: 'Page', label: 'Events', icon: Calendar, run: () => go('/events') },
      { id: 'page-bookmarks', kind: 'Page', label: 'Bookmarks', icon: Bookmark, run: () => go('/bookmarks') },
      { id: 'page-lists', kind: 'Page', label: 'Lists', icon: List, run: () => go('/lists') },
      { id: 'page-media', kind: 'Page', label: 'Media', icon: FileText, run: () => go('/media') },
      { id: 'page-workspace', kind: 'Page', label: 'Workspace', icon: LayoutGrid, run: () => go('/workspace') },
      { id: 'page-ai', kind: 'Page', label: 'AI Assistant', icon: Sparkles, run: () => go('/ai') },
      { id: 'page-profile', kind: 'Page', label: 'My profile', icon: User, run: () => go('/profile') },
      { id: 'page-settings', kind: 'Page', label: 'Settings', icon: Settings, run: () => go('/settings') },
      { id: 'page-billing', kind: 'Page', label: 'Billing settings', icon: Wallet, run: () => go('/settings/billing') },
      { id: 'page-premium', kind: 'Page', label: 'Premium plans', icon: Sparkles, run: () => go('/premium') },
      { id: 'page-business', kind: 'Page', label: 'Business', icon: Briefcase, run: () => go('/business') },
      { id: 'page-developers', kind: 'Page', label: 'Developer Centre', icon: Code, run: () => go('/developers') },
      { id: 'page-help', kind: 'Page', label: 'Help centre', icon: HelpCircle, run: () => go('/help') },
      { id: 'page-support', kind: 'Page', label: 'Support', icon: LifeBuoy, run: () => go('/support') },
      { id: 'page-about', kind: 'Page', label: 'About MUSK', icon: HelpCircle, run: () => go('/about') },
      { id: 'page-pricing', kind: 'Page', label: 'Pricing', icon: Wallet, run: () => go('/pricing') },
      ...(isStaff ? [{ id: 'page-admin', kind: 'Page' as const, label: 'Admin Portal', icon: ShieldCheck, run: () => go('/admin') }] : []),
    ]
    const actions: PaletteResult[] = [
      { id: 'action-post', kind: 'Action', label: 'Create post', icon: Plus, run: () => go('/home?compose=1') },
      { id: 'action-messages', kind: 'Action', label: 'Open messages', icon: MessageCircle, run: () => go('/messages') },
      { id: 'action-community', kind: 'Action', label: 'Create community', icon: Users, run: () => go('/communities') },
      { id: 'action-settings', kind: 'Action', label: 'Open settings', icon: Settings, run: () => go('/settings') },
      { id: 'action-workspace', kind: 'Action', label: 'Open workspace', icon: LayoutGrid, run: () => go('/workspace') },
      { id: 'action-event', kind: 'Action', label: 'Create event', icon: Calendar, run: () => go('/events') },
      { id: 'action-ai', kind: 'Action', label: 'Start AI conversation', icon: Sparkles, run: () => go('/ai') },
    ]
    const people: PaletteResult[] = state.users
      .filter((u) => u.status === 'active')
      .map((u) => ({
        id: `user-${u.id}`,
        kind: 'Person' as const,
        label: u.displayName,
        detail: `@${u.username}`,
        icon: User,
        run: () => go(`/profile/${u.username}`),
      }))
    const posts: PaletteResult[] = state.posts.map((p) => {
      const author = state.users.find((u) => u.id === p.authorId)
      return {
        id: `post-${p.id}`,
        kind: 'Post' as const,
        label: p.text.length > 80 ? `${p.text.slice(0, 80)}…` : p.text,
        detail: author ? `by ${author.displayName}` : undefined,
        icon: FileText,
        // No post-detail route exists yet; the feed is where the post lives.
        run: () => go('/home'),
      }
    })
    const communities: PaletteResult[] = state.communities.map((c) => ({
      id: `community-${c.id}`,
      kind: 'Community' as const,
      label: c.name,
      detail: `${c.members.length} members`,
      icon: Users,
      run: () => go(`/communities/${c.id}`),
    }))

    if (!q) return [...actions, ...pages].slice(0, 10)
    const scored = (items: PaletteResult[], keys: (r: PaletteResult) => string[]) =>
      items
        .map((r) => ({ r, s: Math.max(...keys(r).map((k) => scoreMatch(k, q))) }))
        .filter((x) => x.s >= 0)
        .sort((a, b) => b.s - a.s)
        .map((x) => x.r)
    return [
      ...scored(actions, (r) => [r.label]),
      ...scored(pages, (r) => [r.label]),
      ...scored(people, (r) => [r.label, r.detail ?? '']),
      ...scored(posts, (r) => [r.label]),
      ...scored(communities, (r) => [r.label]),
    ].slice(0, 12)
  }, [query, state.users, state.posts, state.communities, go, isStaff])

  React.useEffect(() => {
    setActiveIndex(0)
  }, [query])

  React.useEffect(() => {
    if (open) {
      lastFocusRef.current = document.activeElement as HTMLElement | null
      inputRef.current?.focus()
    } else if (lastFocusRef.current) {
      lastFocusRef.current.focus()
      lastFocusRef.current = null
    }
  }, [open ])

  if (!open) return null

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => (results.length === 0 ? 0 : (i + 1) % results.length))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      results[activeIndex]?.run()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setOpen(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Command palette">
      <button aria-label="Close command palette" className="absolute inset-0 bg-navy-950/60" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-white shadow-lift dark:border-navy-700 dark:bg-navy-900">
        <div className="flex items-center gap-3 border-b border-border px-4 py-3 dark:border-navy-700">
          <Search size={18} className="shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search pages, people, posts, communities…"
            aria-label="Search"
            aria-expanded={results.length > 0}
            aria-controls="command-palette-listbox"
            aria-activedescendant={results.length > 0 ? results[activeIndex]?.id : undefined}
            role="combobox"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-400"
          />
          <kbd className="rounded border border-border bg-mist px-1.5 py-0.5 text-[11px] font-semibold text-slate-500 dark:border-navy-700 dark:bg-navy-800">ESC</kbd>
        </div>
        {results.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-textgrey">No results for “{query}”.</p>
        ) : (
          <ul id="command-palette-listbox" role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-1.5">
            {results.map((r, i) => {
              const Icon = r.icon
              const person = r.kind === 'Person' ? state.users.find((u) => `user-${u.id}` === r.id) : undefined
              return (
                <li
                  key={r.id}
                  id={r.id}
                  role="option"
                  aria-selected={i === activeIndex}
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => r.run()}
                  className={cx('flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5', i === activeIndex ? 'bg-lightblue dark:bg-navy-800' : '')}
                >
                  {person ? <Avatar user={person} size={28} /> : <Icon size={18} className="shrink-0 text-slate-500 dark:text-slate-400" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{r.label}</span>
                    {r.detail && <span className="block truncate text-xs text-textgrey">{r.detail}</span>}
                  </span>
                  <span className="shrink-0 rounded-full bg-mist px-2 py-0.5 text-[11px] font-semibold text-textgrey dark:bg-navy-800">{r.kind}</span>
                </li>
              )
            })}
          </ul>
        )}
        <p className="border-t border-border px-4 py-2 text-[11px] text-textgrey dark:border-navy-700">
          ↑↓ to navigate · Enter to open · Esc to close
        </p>
      </div>
    </div>
  )
}
