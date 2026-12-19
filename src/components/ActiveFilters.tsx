// ===== Botón «Filtros» con su contador y etiquetas de los filtros activos (discos, inventario, reportes, historial y reprocesos) =====
import { SlidersHorizontal, X } from 'lucide-react'
import { Button, cx } from './ui'

export type ActiveFilter = readonly [key: string, label: string, value: string]

/** Abre o cierra el panel de filtros; resalta y cuenta los activos. */
export function FiltersButton({ open, onToggle, count, className }: { open: boolean; onToggle: () => void; count: number; className?: string }) {
  return (
    <Button icon={SlidersHorizontal} onClick={onToggle} aria-expanded={open} className={cx('shrink-0', className, count > 0 && 'border-brand text-brand')}>
      Filtros{count > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-white">{count}</span>}
    </Button>
  )
}

/** Una etiqueta por filtro activo para quitarlo, y «Limpiar» para quitarlos todos. */
export function ActiveFilterChips({
  items,
  onRemove,
  onClear,
  className = 'border-b border-line px-3 py-2 sm:px-4',
}: {
  items: readonly ActiveFilter[]
  onRemove: (key: string) => void
  onClear: () => void
  className?: string
}) {
  if (!items.length) return null
  return (
    <div className={cx('flex flex-wrap items-center gap-1.5', className)}>
      {items.map(([key, label, value]) => (
        <button
          key={key}
          onClick={() => onRemove(key)}
          title={`Quitar filtro ${label}`}
          className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-[11px] font-semibold text-accent-600 transition hover:bg-accent/20"
        >
          {label}: {value}
          <X className="h-3 w-3" />
        </button>
      ))}
      <button onClick={onClear} className="px-2 text-[11px] font-semibold text-ink-3 hover:text-ink">
        Limpiar
      </button>
    </div>
  )
}
