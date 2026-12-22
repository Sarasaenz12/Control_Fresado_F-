import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Bell } from 'lucide-react'
import { cx } from '../components/ui'

/** Campana con su panel: se cierra con Esc o al hacer clic fuera. */
export function BellPopover({ count, urgent, label, children }: { count: number; urgent: boolean; label: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label={count ? `Avisos: ${count}` : 'Avisos'}
        title="Avisos"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-2 transition hover:bg-surface hover:text-ink"
      >
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && (
          <span
            aria-hidden="true"
            className={cx(
              'absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ring-2 ring-canvas',
              urgent ? 'bg-bad' : 'bg-warn',
            )}
          >
            {count}
          </span>
        )}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={label}
          className="fixed inset-x-3 top-16 z-30 rounded-2xl border border-line bg-surface p-2 shadow-pop anim-in sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[22rem]"
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
