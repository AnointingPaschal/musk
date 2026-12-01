import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BarChart3, Briefcase, CalendarPlus, ClipboardList, FileText, LayoutGrid, ListChecks, Mic, PenLine,
  Plus, Radio, Store, Users, UsersRound, Video,
} from 'lucide-react'
import { useStore } from '../lib/store'
import type { FeatureFlags } from '../lib/types'
import { useCloseOnOutside } from './LeftSidebar'
import { cx } from '../lib/utils'

/**
 * Universal create menu: a button that opens a popover of every creation
 * flow the current user is allowed to use. Options the user cannot use are
 * hidden (never disabled dead ends), and the footer notes when options were
 * hidden so the user knows why. Every option navigates to a real page.
 *
 * NOTE — routes not yet in src/App.tsx (flagged for the coordinator):
 * /groups and /tasks and /jobs. Until those routes exist they land on the
 * NotFound page; the paths below are the ones the shell spec calls for.
 * Create survey goes to /workspace (no dedicated survey route exists).
 */

export interface CreateOption {
  id: string
  label: string
  description: string
  icon: React.ComponentType<{ size?: number | string; className?: string }>
  to: string
  flag?: keyof FeatureFlags
  /** When false, the option is hidden from the menu. */
  allowed?: boolean
}

export function useCreateMenuOptions(): { options: CreateOption[]; hiddenCount: number } {
  const { state, me } = useStore()
  const myBusiness = state.businesses.find((b) => b.ownerId === me?.id)
  const planId = state.myPlanId
  const isProOrBusiness = planId === 'plan-pro' || planId === 'plan-business'
  const isBusinessPlan = planId === 'plan-business'

  const all: CreateOption[] = [
    { id: 'post', label: 'Create post', description: 'Share an update with your followers', icon: PenLine, to: '/home?compose=1' },
    { id: 'article', label: 'Create article', description: 'Write a long-form article', icon: FileText, to: '/articles', flag: 'articles' },
    { id: 'video', label: 'Upload video', description: 'Add a video to your media library', icon: Video, to: '/media', flag: 'media' },
    { id: 'poll', label: 'Create poll', description: 'Ask your followers a question', icon: BarChart3, to: '/home?compose=1&poll=1', flag: 'polls' },
    { id: 'community', label: 'Create community', description: 'Start a community around a topic', icon: Users, to: '/communities' },
    { id: 'group', label: 'Create group', description: 'Start a private group chat space', icon: UsersRound, to: '/groups' },
    { id: 'event', label: 'Create event', description: 'Schedule an event people can join', icon: CalendarPlus, to: '/events', flag: 'events' },
    { id: 'workspace', label: 'Create workspace', description: 'Set up a team workspace', icon: LayoutGrid, to: '/workspace', flag: 'workspace' },
    { id: 'task', label: 'Create task', description: 'Add a task to your workspace', icon: ListChecks, to: '/tasks', flag: 'workspace' },
    { id: 'business', label: 'Create business listing', description: 'List your business on MUSK', icon: Store, to: '/business', flag: 'business', allowed: !!myBusiness || isBusinessPlan },
    { id: 'job', label: 'Create job listing', description: 'Post a job opening', icon: Briefcase, to: '/jobs', flag: 'business', allowed: isProOrBusiness },
    { id: 'live', label: 'Create live session', description: 'Go live on video', icon: Radio, to: '/live', flag: 'liveRooms' },
    { id: 'audio', label: 'Create audio room', description: 'Start a live audio room', icon: Mic, to: '/live', flag: 'liveRooms' },
    { id: 'survey', label: 'Create survey', description: 'Collect answers from your team', icon: ClipboardList, to: '/workspace', flag: 'workspace' },
  ]

  const visible = all.filter((o) => (!o.flag || state.featureFlags[o.flag]) && o.allowed !== false)
  return { options: visible, hiddenCount: all.length - visible.length }
}

export default function GlobalCreateMenu({ className, buttonLabel = 'Create' }: { className?: string; buttonLabel?: string }) {
  const navigate = useNavigate()
  const { options, hiddenCount } = useCreateMenuOptions()
  const [open, setOpen] = React.useState(false)
  const ref = React.useRef<HTMLDivElement | null>(null)
  const close = React.useCallback(() => setOpen(false), [])
  useCloseOnOutside(open, close, ref)

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    const idx = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      items[(idx + 1) % items.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      items[(idx - 1 + items.length) % items.length]?.focus()
    }
  }

  return (
    <div className={cx('relative', className)} ref={ref} onKeyDown={onKeyDown}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center justify-center gap-2 rounded-full bg-navy-900 px-4 py-2.5 text-sm font-bold text-white shadow-soft transition-colors hover:bg-navy-800"
      >
        <Plus size={18} /> {buttonLabel}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-white p-1.5 shadow-lift dark:border-navy-700 dark:bg-navy-900" role="menu" aria-label="Create">
          {options.map((o) => (
            <button
              key={o.id}
              role="menuitem"
              onClick={() => {
                setOpen(false)
                navigate(o.to)
              }}
              className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-mist dark:hover:bg-navy-800"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-lightblue text-royal dark:bg-navy-800">
                <o.icon size={18} />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-navy-900 dark:text-white">{o.label}</span>
                <span className="block truncate text-xs text-textgrey">{o.description}</span>
              </span>
            </button>
          ))}
          {hiddenCount > 0 && (
            <p className="border-t border-border px-3 pb-1.5 pt-2.5 text-xs text-textgrey dark:border-navy-700">
              Some options need a Pro plan or a business profile.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
