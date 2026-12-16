import { Hash, ListChecks, Undo2 } from 'lucide-react'
import type { Disc } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Button, DataTable } from '../ui'
import { DiscNumber, DiscStatusBadge, nm } from '../domain'
import { referenceFull } from '../../domain/inventory'
import { inUseRows } from '../../domain/inventoryView'
import { fdate, today } from '../../domain/labels'

/** Discos entregados a fresado: días en uso, unidades y órdenes; asignar número o registrar devolución. */
export function InUseTab({ rows, onAssign, onReturn }: { rows: Disc[]; onAssign: (d: Disc) => void; onReturn: (id: string) => void }) {
  const { s } = useApp()
  const c = s.catalogs
  const data = inUseRows(s, rows, today())
  const pend = data.filter((x) => !x.d.number).length
  const actions = (d: Disc) => (
    <span className="flex flex-wrap justify-end gap-1" role="presentation" onClick={(e) => e.stopPropagation()}>
      <Button size="sm" variant="ghost" icon={ListChecks} onClick={() => go('/discos/' + d.id)}>
        Historial
      </Button>
      <Button size="sm" variant="ghost" icon={Hash} onClick={() => onAssign(d)}>
        {d.number ? 'Corregir número' : 'Asignar número'}
      </Button>
      <Button size="sm" variant="ghost" icon={Undo2} onClick={() => onReturn(d.id)}>
        Devolución
      </Button>
    </span>
  )
  return (
    <div>
      <div className="px-4 py-2 text-xs text-ink-3">
        {rows.length} discos en utilización{pend ? ` · ${pend} registro(s) anterior(es) sin número: asígnalo para poder usarlos en verificaciones` : ''}
      </div>
      <DataTable
        rows={data}
        rowKey={(x) => x.d.id}
        onRow={(x) => go('/discos/' + x.d.id)}
        empty="No hay discos en utilización con estos filtros."
        columns={[
          { key: 'n', label: 'Número', render: ({ d }) => <DiscNumber d={d} /> },
          {
            key: 'r',
            label: 'Referencia',
            render: ({ d }) =>
              d.reference ? (
                <span className="text-sm">{referenceFull(s, d.reference)}</span>
              ) : (
                <span className="text-xs text-ink-3">
                  Sin referencia · {nm(c.colors, d.color)} {nm(c.thicknesses, d.thickness)}
                </span>
              ),
          },
          { key: 'm', label: 'Material', render: ({ d }) => nm(c.materials, d.material) },
          { key: 'b', label: 'Marca / tipo', render: ({ d }) => `${nm(c.brands, d.brand)}${d.type ? ' ' + nm(c.discTypes, d.type) : ''}` },
          { key: 'i', label: 'Entrega', render: ({ d }) => (d.deliveredAt ? fdate(d.deliveredAt) : <span className="text-ink-3">Sin fecha</span>) },
          {
            key: 'p',
            label: 'Recibe / área',
            render: ({ d }) => (
              <span className="text-sm">
                {d.deliveredTo ?? '—'}
                <span className="block text-xs text-ink-3">{nm(c.areas, d.area)}</span>
              </span>
            ),
          },
          { key: 'd', label: 'Días', align: 'right', render: ({ days }) => days ?? '—' },
          { key: 'u', label: 'Unidades', align: 'right', render: ({ u }) => <b>{u.units}</b> },
          { key: 'o', label: 'Órdenes', align: 'right', render: ({ u }) => u.orders.length },
          { key: 'a', label: '', render: ({ d }) => actions(d) },
        ]}
        mobileCard={({ d, u, days }) => (
          <div>
            <div className="flex items-center justify-between gap-2">
              <DiscNumber d={d} />
              <DiscStatusBadge s={d.status} />
            </div>
            <p className="text-sm">{d.reference ? referenceFull(s, d.reference) : `${nm(c.materials, d.material)} · ${nm(c.brands, d.brand)}`}</p>
            <p className="text-xs text-ink-3">
              Desde {fdate(d.deliveredAt)} ({days ?? '—'} días) · {d.deliveredTo ?? '—'} · {nm(c.areas, d.area)} · {u.units} u. en {u.orders.length} órdenes
            </p>
            <div className="mt-1">{actions(d)}</div>
          </div>
        )}
      />
    </div>
  )
}
