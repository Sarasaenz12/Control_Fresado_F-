// ===== Historial y auditoría, desde el servidor =====
// La línea de tiempo es la bitácora del backend: filtrada y paginada allá (puede tener miles de entradas).
// Solo lectura: las correcciones de fresados se hacen en la ficha de la orden y quedan aquí como una entrada más.
import { useState } from 'react'
import { Alert, Card, Field, Pager, Select } from '../ui'
import { QueryState } from '../QueryState'
import { PeriodRange } from '../FilterBar'
import { AUDIT_ACTION_LABEL, auditParams, auditRangeError, type AuditFilter } from '../../domain/historyApi'
import { useAuditQuery } from '../../services/queries/audit'
import { AuditEntry } from './AuditEntry'

const PAGE = 20
const ACTION_OPTIONS = Object.entries(AUDIT_ACTION_LABEL).map(([value, label]) => ({ value, label }))

export function HistoryFromApi() {
  const [f, setFilter] = useState<AuditFilter>({})
  const [page, setPage] = useState(0)
  const rangeError = auditRangeError(f)
  // Con el periodo invertido no se consulta: el servidor lo rechazaría igual.
  const query = useAuditQuery(auditParams({ ...f, page, pageSize: PAGE }), !rangeError)
  // Un filtro nuevo vuelve a la primera página.
  const setF = (next: AuditFilter) => {
    setFilter(next)
    setPage(0)
  }

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
        <PeriodRange value={f} onChange={(v) => setF({ ...f, from: v.from, to: v.to })} />
        <Field label="Acción" className="col-span-2 sm:w-64">
          <Select value={f.action ?? ''} onChange={(action) => setF({ ...f, action })} placeholder="Todas las acciones" options={ACTION_OPTIONS} />
        </Field>
      </div>
      {rangeError && (
        <div className="mb-4">
          <Alert tone="bad">{rangeError}</Alert>
        </div>
      )}
      <Card title="Línea de tiempo">
        {!rangeError && (
          <QueryState
            query={query}
            isEmpty={(p) => p.items.length === 0}
            loadingLabel="Cargando historial…"
            emptyTitle="Sin eventos"
            emptyBody="No hay eventos con estos filtros."
          >
            {(p) => (
              <>
                <ul className="-mx-4 -mt-4 sm:-mx-5">
                  {p.items.map((e) => (
                    <AuditEntry key={e.id} e={e} />
                  ))}
                </ul>
                <Pager page={page} total={p.total} pageSize={PAGE} onPage={setPage} className="-mx-4 mt-3 -mb-4 sm:-mx-5" />
              </>
            )}
          </QueryState>
        )}
      </Card>
    </div>
  )
}
