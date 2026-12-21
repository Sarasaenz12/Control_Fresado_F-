// ===== Historial y auditoría, desde el servidor =====
// La línea de tiempo es la bitácora del backend: filtrada y paginada allá (puede tener miles de entradas).
// Solo lectura: las correcciones de fresados se hacen en la ficha de la orden y quedan aquí como una entrada más.
import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Alert, Badge, Card, Field, PageHeader, Pager, Select } from '../ui'
import { QueryState } from '../QueryState'
import { PeriodRange } from '../FilterBar'
import { fdatetime } from '../../domain/labels'
import { AUDIT_ACTION_LABEL, auditActor, auditChanges, auditParams, auditRangeError, entityLabel, type AuditFilter } from '../../domain/historyApi'
import { useAuditQuery, type AuditEntryApi } from '../../services/queries/audit'

const PAGE = 20
const ACTION_OPTIONS = Object.entries(AUDIT_ACTION_LABEL).map(([value, label]) => ({ value, label }))

const show = (v: unknown) => (v === null || v === '' ? '—' : String(v))

function Entry({ e }: { e: AuditEntryApi }) {
  const changes = auditChanges(e)
  return (
    <li className="border-b border-line px-4 py-3 last:border-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold text-ink">{AUDIT_ACTION_LABEL[e.action] ?? e.action}</span>
        <time className="text-xs text-ink-3" dateTime={e.occurredAt}>
          {fdatetime(e.occurredAt)}
        </time>
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-2">
        <Badge tone={e.actorName ? 'info' : 'mute'}>{auditActor(e)}</Badge>
        <span>{entityLabel(e.entity)}</span>
      </div>
      {e.reason && <p className="mt-1 text-xs text-ink-2">Motivo: {e.reason}</p>}
      {changes.length > 0 && (
        <dl className="mt-2 grid gap-1 text-xs">
          {changes.map((c) => (
            <div key={c.field} className="flex flex-wrap items-center gap-1.5">
              <dt className="font-medium text-ink-3">{c.field}:</dt>
              <dd className="flex flex-wrap items-center gap-1.5">
                <span className="text-ink-3 line-through">{show(c.before)}</span>
                <ArrowRight className="h-3 w-3 text-ink-3" aria-hidden />
                <span className="text-ink">{show(c.after)}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  )
}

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
    <div className="anim-in">
      <PageHeader title="Historial y auditoría" subtitle="Todo lo que se hizo en el sistema, quién y cuándo. La bitácora no se edita ni se borra." />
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
                    <Entry key={e.id} e={e} />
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
