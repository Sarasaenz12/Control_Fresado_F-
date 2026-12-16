import { useEffect, useMemo, useRef, useState } from 'react'
import { ClipboardList, Disc3, Search, FileText } from 'lucide-react'
import { referenceFull } from '../domain/inventory'
import { go, useApp } from '../store/store'
import { focusOnMount } from '../components/focus'
import { patientName, clientName, VerifBadge } from '../components/domain'
import { orderStatus } from '../domain/rules'
import { globalSearch } from '../domain/shell'

/** Búsqueda global (Ctrl K): órdenes, discos y documentos por revisar. */
export function GlobalSearch({ autoFocus, onPick }: { autoFocus?: boolean; onPick?: () => void }) {
  const { s } = useApp()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        ref.current?.querySelector('input')?.focus()
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
  const res = useMemo(() => globalSearch(s, q), [q, s])
  const pick = (to: string) => {
    go(to)
    setQ('')
    setOpen(false)
    onPick?.()
  }
  const empty = res && !res.orders.length && !res.discs.length && !res.docs.length
  return (
    <div ref={ref} className="relative max-w-xl">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
      <input
        ref={autoFocus ? focusOnMount : undefined}
        value={q}
        onChange={(e) => {
          setQ(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Buscar orden, paciente, doctor o disco…"
        className="input h-11 rounded-2xl border-transparent bg-surface pl-10 shadow-card"
        aria-label="Búsqueda global"
      />
      <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-line px-1.5 text-[10px] text-ink-3 lg:block">
        Ctrl K
      </kbd>
      {open && res && (
        <div className="absolute left-0 right-0 top-12 z-30 max-h-[70vh] overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-pop anim-in">
          {empty && <p className="px-3 py-6 text-center text-sm text-ink-3">Sin resultados para «{q}»</p>}
          {!!res.orders.length && <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-3">Órdenes</p>}
          {res.orders.map((o) => (
            <button
              key={o.id}
              onMouseDown={() => pick('/ordenes/' + o.id)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand">
                <ClipboardList className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Orden {o.id}</span>
                <span className="block truncate text-xs text-ink-3">
                  {patientName(s, o.patient)} · {clientName(s, o.client)}
                </span>
              </span>
              <VerifBadge s={orderStatus(s, o)} />
            </button>
          ))}
          {!!res.discs.length && <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-3">Discos</p>}
          {res.discs.map((d) => (
            <button
              key={d.id}
              onMouseDown={() => pick('/discos/' + d.id)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-100 text-brand">
                <Disc3 className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{d.number ?? 'Pendiente de asignar'}</span>
                <span className="block truncate text-xs text-ink-3">{d.reference ? referenceFull(s, d.reference) : 'Sin referencia'}</span>
              </span>
            </button>
          ))}
          {!!res.docs.length && <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-3">Documentos en revisión</p>}
          {res.docs.map((d) => (
            <button
              key={d.id}
              onMouseDown={() => pick('/ordenes/revision/' + d.id)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-canvas"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-warn-bg text-warn">
                <FileText className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold">{d.fileName}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
