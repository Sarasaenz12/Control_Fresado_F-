import { go } from '../../store/store'
import { Badge, DataTable, Empty, Stat } from '../ui'
import { DiscIcon, DiscNumber, DiscSpecs, DiscStatusBadge, nm } from '../domain'
import { referenceFull } from '../../domain/inventory'
import { fdate } from '../../domain/labels'
import type { AppState } from '../../models/types'
import type { DiscRow } from '../../domain/discs'

/** Resultados de la lista de discos: tarjetas o tabla. */
export function DiscsResults({ s, rows, view }: { s: AppState; rows: DiscRow[]; view: 'tabla' | 'tarjetas' }) {
  const c = s.catalogs
  return (
    <>
      {view === 'tarjetas' ? (
        rows.length ? (
          <div className="grid gap-3 p-4 pt-0 sm:grid-cols-2 xl:grid-cols-4">
            {rows.map(({ d, units, jobs, last }) => (
              <a key={d.id} href={'#/discos/' + d.id} className="rounded-2xl border border-line p-4 transition hover:border-brand hover:shadow-pop">
                <div className="flex items-center gap-3">
                  <DiscIcon material={d.material} />
                  <div className="min-w-0 flex-1">
                    <DiscNumber d={d} />
                    <p className="text-xs text-ink-3">
                      {d.reference ? referenceFull(s, d.reference) : `${nm(c.materials, d.material)} · ${nm(c.brands, d.brand)}`}
                    </p>
                  </div>
                  <DiscStatusBadge s={d.status} />
                </div>
                <div className="mt-3 flex flex-wrap gap-1">
                  <Badge tone="brand">{nm(c.colors, d.color)}</Badge>
                  <Badge>{nm(c.thicknesses, d.thickness)}</Badge>
                  {d.area && <Badge tone={d.area === 'clinica' ? 'info' : 'mute'}>{nm(c.areas, d.area)}</Badge>}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Stat label="Trabajos" value={jobs} />
                  <Stat label="Unidades" value={units} />
                </div>
                <p className="mt-2 text-xs text-ink-3">Último fresado: {last ? fdate(last) : '—'}</p>
              </a>
            ))}
          </div>
        ) : (
          <Empty title="Sin discos" body="Ajusta la búsqueda o los filtros." />
        )
      ) : (
        <DataTable
          rows={rows}
          rowKey={(r) => r.d.id}
          onRow={(r) => go('/discos/' + r.d.id)}
          columns={[
            {
              key: 'id',
              label: 'Disco',
              render: ({ d }) => (
                <span className="flex items-center gap-2.5">
                  <DiscIcon material={d.material} className="h-8 w-8" />
                  <DiscNumber d={d} />
                </span>
              ),
            },
            { key: 'st', label: 'Estado', render: ({ d }) => <DiscStatusBadge s={d.status} /> },
            {
              key: 'ref',
              label: 'Referencia',
              render: ({ d }) =>
                d.reference ? <span className="text-sm">{referenceFull(s, d.reference)}</span> : <span className="text-xs text-ink-3">Sin referencia</span>,
            },
            { key: 'm', label: 'Material', render: ({ d }) => nm(c.materials, d.material) },
            { key: 'b', label: 'Marca', render: ({ d }) => nm(c.brands, d.brand) },
            { key: 'c', label: 'Color', render: ({ d }) => nm(c.colors, d.color) },
            { key: 't', label: 'Altura', render: ({ d }) => nm(c.thicknesses, d.thickness) },
            {
              key: 'a',
              label: 'Área',
              render: ({ d }) =>
                d.area ? (
                  <Badge tone={d.area === 'clinica' ? 'info' : 'mute'}>{nm(c.areas, d.area)}</Badge>
                ) : (
                  <span className="text-xs text-ink-3">Sin entregar</span>
                ),
            },
            { key: 'j', label: 'Trabajos', align: 'right', render: (r) => r.jobs },
            { key: 'u', label: 'Unidades', align: 'right', render: (r) => <b>{r.units}</b> },
            { key: 'l', label: 'Último fresado', render: (r) => <span className="text-ink-2">{r.last ? fdate(r.last) : '—'}</span> },
          ]}
          mobileCard={({ d, units, jobs, last }) => (
            <div className="flex items-center gap-3">
              <DiscIcon material={d.material} />
              <div className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <DiscNumber d={d} />
                  <DiscStatusBadge s={d.status} />
                </span>
                <DiscSpecs s={s} d={d} compact />
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{units} u.</p>
                <p className="text-[11px] text-ink-3">
                  {jobs} trabajos · {last ? fdate(last) : '—'}
                </p>
              </div>
            </div>
          )}
        />
      )}
    </>
  )
}
