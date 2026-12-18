import type { Catalogs } from '../../models/types'
import { Select } from '../ui'
import { ORIGIN_LABEL, PAY_LABEL, VERIF_LABEL } from '../../domain/labels'
import type { OrderFilters } from '../../domain/orderFilters'

const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))

/** Filtros de la lista de órdenes: estados, procedimiento, área, origen, fechas y cotización pendiente. */
export function OrderFilterPanel({ f, set, catalogs }: { f: OrderFilters; set: (p: Partial<OrderFilters>) => void; catalogs: Catalogs }) {
  return (
    <div className="grid grid-cols-2 gap-2 border-b border-line bg-canvas/40 p-3 sm:grid-cols-4 sm:p-4 lg:grid-cols-8 anim-in">
      <label>
        <span className="label">Estado de verificación</span>
        <Select value={f.status} onChange={(v) => set({ status: v })} placeholder="Todos" options={options(VERIF_LABEL)} />
      </label>
      <label>
        <span className="label">Estado de pago</span>
        <Select value={f.payment} onChange={(v) => set({ payment: v })} placeholder="Todos" options={options(PAY_LABEL)} />
      </label>
      <label>
        <span className="label">Procedimiento</span>
        <Select
          value={f.procedure}
          onChange={(v) => set({ procedure: v })}
          placeholder="Todos"
          options={catalogs.procedures.map((p) => ({ value: p.id, label: p.name }))}
        />
      </label>
      <label>
        <span className="label">Área</span>
        <Select value={f.area} onChange={(v) => set({ area: v })} placeholder="Todas" options={catalogs.areas.map((p) => ({ value: p.id, label: p.name }))} />
      </label>
      <label>
        <span className="label">Origen</span>
        <Select value={f.origin} onChange={(v) => set({ origin: v })} placeholder="Todos" options={options(ORIGIN_LABEL)} />
      </label>
      <label>
        <span className="label">Desde</span>
        <input type="date" className="input" value={f.from} onChange={(e) => set({ from: e.target.value })} />
      </label>
      <label>
        <span className="label">Hasta</span>
        <input type="date" className="input" value={f.to} onChange={(e) => set({ to: e.target.value })} />
      </label>
      <label className="flex items-end">
        <span className="flex h-10 w-full cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-medium">
          <input type="checkbox" checked={f.quote} onChange={(e) => set({ quote: e.target.checked })} className="accent-[rgb(var(--brand))]" />
          Con cotización pendiente
        </span>
      </label>
    </div>
  )
}
