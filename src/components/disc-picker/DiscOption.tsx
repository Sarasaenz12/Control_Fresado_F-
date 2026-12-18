import type { Disc } from '../../models/types'
import { useApp } from '../../store/store'
import { cx } from '../ui'
import { DiscStatusBadge, matColor, nm } from '../domain'
import { PENDING_NUMBER, referenceFull } from '../../domain/inventory'

/** Opción de la lista: número (o pendiente), referencia o características, y estado o material sugerido. */
export function DiscOption({ d, material, onPick }: { d: Disc; material?: string; onPick: () => void }) {
  const { s } = useApp()
  return (
    <button role="option" type="button" onMouseDown={onPick} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-canvas">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: matColor(d.material) }} />
      <span className={cx('text-sm font-semibold', !d.number && 'italic text-warn')}>{d.number ?? PENDING_NUMBER}</span>
      <span className="min-w-0 flex-1 truncate text-xs text-ink-3">
        {d.reference
          ? referenceFull(s, d.reference)
          : `${nm(s.catalogs.materials, d.material)} · ${nm(s.catalogs.brands, d.brand)} · ${nm(s.catalogs.colors, d.color)} · ${nm(s.catalogs.thicknesses, d.thickness)}`}
      </span>
      {d.status !== 'en_uso' ? (
        <DiscStatusBadge s={d.status} />
      ) : material && d.material === material ? (
        <span className="text-[10px] font-semibold text-ok">Material sugerido</span>
      ) : null}
    </button>
  )
}
