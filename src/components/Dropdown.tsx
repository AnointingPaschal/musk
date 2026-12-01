import React from 'react'
import { ChevronDown } from 'lucide-react'
import { cx } from '../lib/utils'

/**
 * Generic accessible dropdown: a trigger plus a menu that closes on outside
 * click or Escape, with ArrowUp/ArrowDown navigation between menu items and
 * focus returning to the trigger on close. Menu items should be buttons (or
 * links) with role="menuitem".
 */
export default function Dropdown({
  trigger,
  children,
  align = 'right',
  label,
  className,
}: {
  trigger: React.ReactNode
  children: React.ReactNode
  align?: 'left' | 'right'
  label?: string
  className?: string
}) {
  const [open, setOpen] = React.useState(false)
  const ref = React.useRef<HTMLDivElement | null>(null)
  const triggerRef = React.useRef<HTMLButtonElement | null>(null)

  React.useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open ])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return
    const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    if (items.length === 0) return
    const idx = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      items[(idx + 1) % items.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      items[(idx - 1 + items.length) % items.length]?.focus()
    } else if (e.key === 'Home') {
      e.preventDefault()
      items[0]?.focus()
    } else if (e.key === 'End') {
      e.preventDefault()
      items[items.length - 1]?.focus()
    }
  }

  return (
    <div className={cx('relative inline-block', className)} ref={ref} onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={label}
        className="inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-sm font-semibold text-navy-900 transition-colors hover:bg-mist dark:text-white dark:hover:bg-navy-800"
      >
        {trigger}
        <ChevronDown size={15} className={cx('shrink-0 text-slate-500 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div
          role="menu"
          className={cx(
            'absolute z-50 mt-2 w-56 rounded-2xl border border-border bg-white p-1.5 shadow-lift dark:border-navy-700 dark:bg-navy-900',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {children}
        </div>
      )}
    </div>
  )
}
