import { PackageMinus, PackagePlus } from 'lucide-react'
import { useApp } from '../../store/store'
import { Button, DataTable, Segmented } from '../ui'
import { nm } from '../domain'
import { STOCK_LABEL, type stockLevels } from '../../domain/inventory'
import { matchesStock, stockRows, type StockFilter } from '../../domain/inventoryView'
import { StockBadge } from './shared'

type Levels = ReturnType<typeof stockLevels>

/** Opciones del filtro de existencias, cada una con cuántas referencias reúne. */
export function stockFilterOptions(levels: Levels): { value: StockFilter; label: string }[] {
  const n = (f: StockFilter) => levels.filter((x) => matchesStock(x.state, f)).length
  return [
    { value: 'todas', label: `Todas (${n('todas')})` },
    { value: 'reponer', label: `Necesitan reposición (${n('reponer')})` },
    { value: 'disponible', label: `${STOCK_LABEL.disponible} (${n('disponible')})` },
    { value: 'bajo', label: `${STOCK_LABEL.bajo} (${n('bajo')})` },
    { value: 'agotado', label: `${STOCK_LABEL.agotado} (${n('agotado')})` },
  ]
}

/** Existencias: una fila por referencia, con filtro de estado y accesos a ingreso y entrega. */
export function StockTab({
  levels,
  q,
  filter,
  setFilter,
  onDeliver,
  onIntake,
}: {
  levels: Levels
  q: string
  filter: StockFilter
  setFilter: (f: StockFilter) => void
  onDeliver: (ref: string) => void
  onIntake: (ref: string) => void
}) {
  const { s } = useApp()
  const c = s.catalogs
  const rows = stockRows(s, levels, q, filter)
  const actions = (refId: string, qty: number) => (
    <span className="flex justify-end gap-1" role="presentation" onClick={(e) => e.stopPropagation()}>
      <Button size="sm" variant="ghost" icon={PackagePlus} onClick={() => onIntake(refId)}>
        Ingreso
      </Button>
      <Button size="sm" icon={PackageMinus} disabled={!qty} onClick={() => onDeliver(refId)}>
        Entregar
      </Button>
    </span>
  )
  return (
    <div>
      <div className="hidden flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:flex">
        <Segmented size="sm" value={filter} onChange={setFilter} options={stockFilterOptions(levels)} />
        <span className="text-xs text-ink-3">
          {rows.reduce((a, x) => a + x.qty, 0)} discos disponibles en {rows.length} referencias
        </span>
      </div>
      <DataTable
        rows={rows}
        rowKey={(x) => x.r.id}
        empty={q ? `Ninguna referencia coincide con «${q}».` : 'No hay referencias en este estado.'}
        columns={[
          {
            key: 'r',
            label: 'Referencia',
            render: ({ r }) => (
              <span>
                <b>{r.name}</b>
                <span className="block text-xs text-ink-3">
                  {nm(c.diameters, r.diameter)} · altura {nm(c.thicknesses, r.thickness)} · color {nm(c.colors, r.color)}
                </span>
              </span>
            ),
          },
          { key: 'm', label: 'Material', render: ({ r }) => nm(c.materials, r.material) },
          { key: 'b', label: 'Marca', render: ({ r }) => nm(c.brands, r.brand) },
          { key: 't', label: 'Tipo', render: ({ r }) => nm(c.discTypes, r.type) },
          { key: 'q', label: 'Disponibles', align: 'right', render: ({ qty }) => <b className="text-base">{qty}</b> },
          {
            key: 'min',
            label: 'Mínimo',
            align: 'right',
            render: ({ min, r }) => (
              <span className="text-ink-2" title={r.minStock === undefined ? 'Mínimo general' : 'Mínimo propio de la referencia'}>
                {min}
                {r.minStock === undefined && <span className="text-ink-3">*</span>}
              </span>
            ),
          },
          { key: 's', label: 'Estado', render: ({ qty, min }) => <StockBadge qty={qty} min={min} /> },
          { key: 'a', label: '', render: ({ r, qty }) => actions(r.id, qty) },
        ]}
        mobileCard={({ r, qty, min }) => (
          <div>
            <div className="flex items-center justify-between gap-2">
              <b>
                {r.name}{' '}
                <span className="font-normal text-ink-2">
                  · {nm(c.brands, r.brand)} {nm(c.discTypes, r.type)}
                </span>
              </b>
              <StockBadge qty={qty} min={min} />
            </div>
            <p className="text-xs text-ink-3">
              {nm(c.materials, r.material)} · {nm(c.thicknesses, r.thickness)} · {nm(c.colors, r.color)}
            </p>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-sm">
                <b className="text-lg">{qty}</b> disponibles · mínimo {min}
              </span>
              {actions(r.id, qty)}
            </div>
          </div>
        )}
      />
      <p className="px-4 py-2 text-[11px] text-ink-3">
        * Mínimo general ({s.settings.inventory.minStock}). Puedes personalizarlo por referencia en Configuración › Catálogos › Stock mínimo.
      </p>
    </div>
  )
}
