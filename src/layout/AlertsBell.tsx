import { useEffect, useRef, useState } from 'react'
import { Bell } from 'lucide-react'
import { referenceFull } from '../domain/inventory'
import { go, useApp } from '../store/store'
import { cx } from '../components/ui'
import { restockAlerts } from '../domain/shell'

export function AlertsBell() {
  const { s } = useApp()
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
  const { list, out } = restockAlerts(s)
  const goTo = (path: string) => {
    setOpen(false)
    go(path)
  }
  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label={list.length ? `Avisos: ${list.length}` : 'Avisos'}
        title="Avisos"
        aria-haspopup="dialog"
        aria-expanded={open}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-2 transition hover:bg-surface hover:text-ink"
      >
        <Bell className="h-[18px] w-[18px]" />
        {list.length > 0 && (
          <span
            aria-hidden="true"
            className={cx(
              'absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ring-2 ring-canvas',
              out ? 'bg-bad' : 'bg-warn',
            )}
          >
            {list.length}
          </span>
        )}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Avisos de inventario"
          className="fixed inset-x-3 top-16 z-30 rounded-2xl border border-line bg-surface p-2 shadow-pop anim-in sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[22rem]"
        >
          <div className="px-3 py-2">
            <p className="text-sm font-semibold">Avisos de inventario</p>
            <p className="text-xs text-ink-3">{list.length ? `${out} agotada(s) · ${list.length - out} con stock bajo` : 'Todo en orden'}</p>
          </div>
          {list.length === 0 ? (
            <p className="px-3 pb-3 text-sm text-ink-2">Todas las referencias tienen existencias por encima del mínimo.</p>
          ) : (
            <div className="max-h-80 overflow-y-auto">
              {list.map(({ r, qty, min, state }) => (
                <div key={r.id} className="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-canvas">
                  <span className={cx('h-2 w-2 shrink-0 rounded-full', state === 'agotado' ? 'bg-bad' : 'bg-warn')} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{referenceFull(s, r.id)}</p>
                    <p className="text-xs text-ink-3">
                      {state === 'agotado' ? 'Agotada' : 'Stock bajo'} · {qty} disponible(s) · mínimo {min}
                    </p>
                  </div>
                  <button
                    onClick={() => goTo('/inventario?ingreso=' + r.id)}
                    className="shrink-0 rounded-lg border border-line px-2 py-1 text-xs font-semibold text-ink-2 hover:bg-surface hover:text-ink"
                  >
                    Ingreso
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="mt-1 border-t border-line pt-1">
            <button
              onClick={() => goTo('/inventario?estado=reponer')}
              className="w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-accent-600 hover:bg-canvas"
            >
              Ver todo en Inventario
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
