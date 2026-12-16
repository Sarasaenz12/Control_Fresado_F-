import type { Disc } from '../../models/types'
import { go, useApp } from '../../store/store'
import { DataTable } from '../ui'
import { DiscNumber, DiscStatusBadge, nm } from '../domain'
import { referenceFull } from '../../domain/inventory'
import { retiredRows } from '../../domain/inventoryView'
import { fdate } from '../../domain/labels'

/** Discos retirados: conservan historial y trabajos, no vuelven a existencias. */
export function RetiredTab({ rows }: { rows: Disc[] }) {
  const { s } = useApp()
  const c = s.catalogs
  const data = retiredRows(s, rows)
  return (
    <div>
      <div className="px-4 py-2 text-xs text-ink-3">
        {rows.length} discos retirados. Conservan su historial y sus trabajos; no vuelven a las existencias disponibles.
      </div>
      <DataTable
        rows={data}
        rowKey={(x) => x.d.id}
        onRow={(x) => go('/discos/' + x.d.id)}
        empty="No hay discos retirados con estos filtros."
        columns={[
          { key: 'n', label: 'Número', render: ({ d }) => <DiscNumber d={d} /> },
          {
            key: 'r',
            label: 'Referencia',
            render: ({ d }) =>
              d.reference ? referenceFull(s, d.reference) : `${nm(c.materials, d.material)} · ${nm(c.brands, d.brand)} ${nm(c.colors, d.color)}`,
          },
          { key: 'i', label: 'Entrega', render: ({ d }) => fdate(d.deliveredAt) },
          { key: 'f', label: 'Fin', render: ({ d }) => (d.finishedAt ? fdate(d.finishedAt) : <span className="text-ink-3">Sin fecha</span>) },
          { key: 'd', label: 'Duración', align: 'right', render: ({ days }) => (days !== null ? `${days} d` : '—') },
          { key: 'u', label: 'Unidades', align: 'right', render: ({ u }) => <b>{u.units}</b> },
          { key: 'j', label: 'Trabajos', align: 'right', render: ({ u }) => u.jobs },
          { key: 'm', label: 'Motivo', render: ({ d }) => (d.retireReason ? nm(c.retireReasons, d.retireReason) : '—') },
          { key: 'st', label: 'Estado', render: ({ d }) => <DiscStatusBadge s={d.status} /> },
        ]}
        mobileCard={({ d, u, days }) => (
          <div>
            <div className="flex items-center justify-between gap-2">
              <DiscNumber d={d} />
              <DiscStatusBadge s={d.status} />
            </div>
            <p className="text-sm">{d.reference ? referenceFull(s, d.reference) : `${nm(c.materials, d.material)} · ${nm(c.brands, d.brand)}`}</p>
            <p className="text-xs text-ink-3">
              {fdate(d.deliveredAt)} → {d.finishedAt ? fdate(d.finishedAt) : 'sin fecha'}
              {days !== null ? ` (${days} días)` : ''} · {u.units} u. · {u.jobs} trabajos
            </p>
          </div>
        )}
      />
    </div>
  )
}
