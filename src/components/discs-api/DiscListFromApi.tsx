// ===== Lista de discos identificados, desde el servidor =====
// Un disco por fila con su número (o código histórico), referencia y estado; cada fila abre su ficha.
import { useState } from 'react'
import { go } from '../../store/store'
import { Badge, DataTable, SearchInput, Segmented } from '../ui'
import { QueryState } from '../QueryState'
import { DISC_STATUS_API_LABEL, DISC_STATUS_API_TONE, discListCounts, discTitle, filterDiscList, type DiscListStatus } from '../../domain/discsApi'
import { useDiscsQuery, type DiscApi } from '../../services/queries/discs'

const STATUS_OPTIONS: [DiscListStatus, string][] = [
  ['ALL', 'Todos'],
  ['IN_USE', 'En uso'],
  ['AVAILABLE', 'Disponibles'],
  ['RETIRED', 'Retirados'],
]

const StatusBadge = ({ d }: { d: DiscApi }) => <Badge tone={DISC_STATUS_API_TONE[d.status]}>{DISC_STATUS_API_LABEL[d.status]}</Badge>
const open = (d: DiscApi) => go('/discos/' + d.id)

export function DiscListFromApi() {
  const query = useDiscsQuery({})
  const [f, setF] = useState<{ status: DiscListStatus; q: string }>({ status: 'ALL', q: '' })
  const counts = discListCounts(query.data ?? [])
  return (
    <div className="card">
      <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row sm:items-center sm:p-4">
        <SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="Número (#228), código histórico o referencia…" className="flex-1" />
        <Segmented
          size="sm"
          value={f.status}
          onChange={(status) => setF({ ...f, status })}
          options={STATUS_OPTIONS.map(([value, label]) => ({ value, label: `${label} ${query.data ? counts[value] : ''}`.trim() }))}
        />
      </div>
      <QueryState
        query={query}
        isEmpty={(all) => !filterDiscList(all, f).length}
        loadingLabel="Cargando discos…"
        emptyTitle={counts.ALL ? 'Ningún disco coincide' : 'Aún no hay discos numerados'}
        emptyBody={counts.ALL ? 'Prueba con otro número, referencia o estado.' : 'Un disco recibe su número en Inventario, antes de entregarlo.'}
      >
        {(all) => (
          <DataTable
            rows={filterDiscList(all, f)}
            rowKey={(d) => d.id}
            onRow={open}
            columns={[
              { key: 'n', label: 'Disco', render: (d) => <span className="font-bold text-brand">{discTitle(d)}</span> },
              { key: 'h', label: 'Código histórico', render: (d) => (d.number && d.historicalCode) || '—' },
              { key: 'r', label: 'Referencia', render: (d) => d.reference },
              { key: 's', label: 'Estado', render: (d) => <StatusBadge d={d} /> },
            ]}
            mobileCard={(d) => (
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-brand">{discTitle(d)}</span>
                  <p className="text-xs text-ink-3">{d.reference}</p>
                </div>
                <StatusBadge d={d} />
              </div>
            )}
          />
        )}
      </QueryState>
    </div>
  )
}
