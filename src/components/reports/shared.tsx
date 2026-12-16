import { PackagePlus } from 'lucide-react'
import { useApp } from '../../store/store'
import { Button, DataTable } from '../ui'
import { stockLevels } from '../../domain/inventory'
import { StockBadge } from '../inventory'
import { go } from '../../store/store'
import { nm } from '../domain'

export const xlsDone = (toast: ReturnType<typeof useApp>['toast'], _n?: number) =>
  toast({ tone: 'ok', title: 'Excel generado', body: 'Existencias por referencia, discos entregados y resumen del reporte.' })

/** Tabla de existencias por referencia con mínimo y estado. */
export function LevelsTable({ rows, empty }: { rows: ReturnType<typeof stockLevels>; empty: string }) {
  const { s } = useApp()
  const c = s.catalogs
  return (
    <DataTable
      rows={rows}
      rowKey={(x) => x.r.id}
      pageSize={12}
      empty={empty}
      columns={[
        {
          key: 'r',
          label: 'Referencia',
          render: ({ r }) => (
            <span>
              <b>{r.name}</b>
              <span className="block text-xs text-ink-3">
                {nm(c.brands, r.brand)} {nm(c.discTypes, r.type)}
              </span>
            </span>
          ),
        },
        { key: 'm', label: 'Material', render: ({ r }) => nm(c.materials, r.material) },
        { key: 'q', label: 'Disponibles', align: 'right', render: ({ qty }) => <b>{qty}</b> },
        { key: 'n', label: 'Mínimo', align: 'right', render: ({ min }) => min },
        { key: 's', label: 'Estado', render: ({ qty, min }) => <StockBadge qty={qty} min={min} /> },
        {
          key: 'a',
          label: '',
          render: ({ r, state }) =>
            state !== 'disponible' ? (
              <Button size="sm" variant="ghost" icon={PackagePlus} onClick={() => go('/inventario?ingreso=' + r.id)}>
                Registrar ingreso
              </Button>
            ) : null,
        },
      ]}
      mobileCard={({ r, qty, min }) => (
        <div className="flex items-center justify-between gap-2">
          <span>
            <b>{r.name}</b>
            <span className="block text-xs text-ink-3">
              {nm(c.brands, r.brand)} {nm(c.discTypes, r.type)} · {nm(c.materials, r.material)}
            </span>
          </span>
          <span className="text-right text-sm">
            <b>{qty}</b> / mín. {min}
            <span className="block">
              <StockBadge qty={qty} min={min} />
            </span>
          </span>
        </div>
      )}
    />
  )
}
