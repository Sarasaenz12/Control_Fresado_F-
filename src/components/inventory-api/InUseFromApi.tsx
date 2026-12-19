// ===== Discos en utilización, leídos del servidor =====
import { Disc3, Undo2 } from 'lucide-react'
import { Button, DataTable } from '../ui'
import { QueryState } from '../QueryState'
import { matchesDisc } from '../../domain/returnDraft'
import { useDiscsQuery, type DiscApi } from '../../services/queries/discs'

/** Una fila por disco entregado a fresado, con el acceso a registrar su devolución. */
export function InUseFromApi({ q, onReturn }: { q: string; onReturn: (d: DiscApi) => void }) {
  const query = useDiscsQuery({ status: 'IN_USE' })
  return (
    <QueryState
      query={query}
      loadingLabel="Cargando discos en utilización…"
      emptyTitle="Ningún disco en utilización"
      emptyBody="Cuando entregues un disco a fresado, aparece aquí hasta su devolución."
    >
      {(all) => {
        const rows = all.filter((d) => matchesDisc(d, q)).sort((a, b) => (a.number ?? '').localeCompare(b.number ?? '', 'es', { numeric: true }))
        const ret = (d: DiscApi) => (
          <Button size="sm" icon={Undo2} onClick={() => onReturn(d)} aria-label={`Registrar devolución del disco ${d.number}`}>
            Devolución
          </Button>
        )
        return (
          <div>
            <p className="px-4 py-2 text-xs text-ink-3">{rows.length} disco(s) en utilización</p>
            <DataTable
              rows={rows}
              rowKey={(d) => d.id}
              columns={[
                { key: 'n', label: 'Disco', render: (d) => <b>{d.number}</b> },
                { key: 'r', label: 'Referencia', render: (d) => d.reference },
                { key: 'h', label: 'Código histórico', render: (d) => d.historicalCode ?? '—' },
                { key: 'a', label: '', align: 'right', render: ret },
              ]}
              mobileCard={(d) => (
                <div className="flex items-center gap-3">
                  <Disc3 className="h-5 w-5 shrink-0 text-brand" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{d.number}</p>
                    <p className="text-xs text-ink-3">{d.reference}</p>
                  </div>
                  {ret(d)}
                </div>
              )}
            />
          </div>
        )
      }}
    </QueryState>
  )
}
