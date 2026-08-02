import { useEffect, useRef, useState } from 'react'

interface Props {
  open: boolean
  title: string
  /** shown under the title — the times a block occupies, say */
  subtitle?: string
  onClose: () => void
  children: React.ReactNode
  /** pinned to the bottom, above the home indicator */
  footer?: React.ReactNode
}

const CLOSE_MS = 220 // must match --sheet-out in styles.css
const DISMISS_PX = 110 // drag further than this and it goes away

/**
 * A bottom sheet, the way a native app would do it: slides up over the
 * page, dims what's behind, dismisses on backdrop tap, on Escape, or by
 * being dragged down. The page underneath is locked while it's open so
 * iOS doesn't scroll the body behind the sheet.
 *
 * Phones edit through this instead of through a row full of controls —
 * one thing at a time, with targets big enough to hit.
 */
export default function Sheet({ open, title, subtitle, onClose, children, footer }: Props) {
  // kept mounted through the closing animation
  const [mounted, setMounted] = useState(open)
  const [closing, setClosing] = useState(false)
  const [dragY, setDragY] = useState(0)
  const panelRef = useRef<HTMLDivElement>(null)
  const dragFrom = useRef<number | null>(null)
  /** How far it has been dragged, as a ref: a flick can deliver move and
   *  up in the same frame, and the state value in that render's closure
   *  would still be the one from before the move. */
  const dragged = useRef(0)

  useEffect(() => {
    if (open) {
      setMounted(true)
      setClosing(false)
      setDragY(0)
    } else if (mounted) {
      setClosing(true)
      const id = setTimeout(() => setMounted(false), CLOSE_MS)
      return () => clearTimeout(id)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // lock the page behind the sheet, and put focus somewhere useful
  useEffect(() => {
    if (!mounted) return
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    // focus the first field so a "new task" sheet is ready to type into
    const id = setTimeout(() => {
      panelRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }, 60)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
      clearTimeout(id)
    }
  }, [mounted]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!mounted) return null

  /** Drag the handle (or the header) downwards to throw the sheet away. */
  function onPointerDown(e: React.PointerEvent) {
    // let the user select text in the header without starting a drag
    if ((e.target as HTMLElement).closest('input, textarea, button')) return
    dragFrom.current = e.clientY
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: React.PointerEvent) {
    if (dragFrom.current === null) return
    const dy = Math.max(0, e.clientY - dragFrom.current)
    dragged.current = dy
    setDragY(dy)
  }

  function onPointerUp() {
    if (dragFrom.current === null) return
    dragFrom.current = null
    const dy = dragged.current
    dragged.current = 0
    if (dy > DISMISS_PX) onClose()
    else setDragY(0)
  }

  return (
    <div
      className={`sheet-wrap ${closing ? 'closing' : ''}`}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="sheet"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: 'none' } : undefined}
      >
        <div
          className="sheet-grip-zone"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span className="sheet-grip" aria-hidden />
          <div className="sheet-head">
            <div className="sheet-titles">
              <b>{title}</b>
              {subtitle && <span>{subtitle}</span>}
            </div>
            <button className="sheet-x" onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>
        </div>

        <div className="sheet-body">{children}</div>

        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  )
}

/** A labelled group inside a sheet. */
export function SheetField({ label, hint, children }: {
  label: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div className="sh-field">
      <span className="sh-label">{label}</span>
      {children}
      {hint && <span className="sh-hint">{hint}</span>}
    </div>
  )
}

/** A full-width tappable row — the native way to offer an action. */
export function SheetAction({ icon, label, onClick, disabled, danger }: {
  icon: string
  label: string
  onClick: () => void
  disabled?: boolean
  danger?: boolean
}) {
  return (
    <button
      className={`sh-action ${danger ? 'danger' : ''}`}
      onClick={onClick}
      disabled={disabled}
    >
      <span className="sh-action-icon" aria-hidden>{icon}</span>
      {label}
    </button>
  )
}
