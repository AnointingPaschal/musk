import { Btn, Modal } from './ui'
import { cx } from '../lib/utils'

/**
 * Confirm dialog built on the shared Modal. `danger` styles the confirm
 * button red for destructive actions; otherwise it is the navy primary.
 */
export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  body?: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {body && <p className={cx('text-sm leading-relaxed', danger ? 'text-rose-700 dark:text-rose-300' : 'text-slate-600 dark:text-slate-300')}>{body}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <Btn variant="secondary" onClick={onClose}>
          {cancelLabel}
        </Btn>
        <Btn
          variant={danger ? 'danger' : 'primary'}
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </Btn>
      </div>
    </Modal>
  )
}
