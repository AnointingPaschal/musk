import { cx } from '../lib/utils'

/**
 * Unread badge: a count pill, or a plain dot when `variant="dot"`.
 * Renders nothing when the count is zero.
 */
export default function NotificationBadge({
  count,
  variant = 'count',
  max = 99,
  className,
  label,
}: {
  count: number
  variant?: 'count' | 'dot'
  max?: number
  className?: string
  label?: string
}) {
  if (count <= 0) return null
  if (variant === 'dot') {
    return (
      <span
        className={cx('h-2.5 w-2.5 rounded-full bg-royal ring-2 ring-white dark:ring-navy-950', className)}
        aria-label={label ?? `${count} unread`}
      />
    )
  }
  return (
    <span
      className={cx('inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-royal px-1 text-[10px] font-bold text-white', className)}
      aria-label={label ?? `${count} unread`}
    >
      {count > max ? `${max}+` : count}
    </span>
  )
}
