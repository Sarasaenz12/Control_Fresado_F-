// ===== Una entrada de la bitácora del servidor =====
// La usan el Historial general y el historial de la ficha de una orden.
import { ArrowRight } from 'lucide-react'
import { Badge } from '../ui'
import { fdatetime } from '../../domain/labels'
import { AUDIT_ACTION_LABEL, auditActor, auditChanges, entityLabel } from '../../domain/historyApi'
import type { AuditEntryApi } from '../../services/queries/audit'
import { useAuditRefs } from './useAuditRefs'
import { useUserNames } from '../../services/queries/users'

const show = (v: unknown) => (v === null || v === '' ? '—' : String(v))

/** Una entrada de la bitácora: acción, cuándo, quién, sobre qué, el motivo y los campos que cambiaron (antes → después). */
export function AuditEntry({ e }: { e: AuditEntryApi }) {
  const changes = auditChanges(e, useUserNames(), useAuditRefs(e))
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
              <dt className="font-medium text-ink-3 first-letter:uppercase">{c.field}:</dt>
              <dd className="flex flex-wrap items-center gap-1.5">
                {/* Lo que se anota por primera vez no tenía un valor anterior que tachar. */}
                {(c.before !== null || c.after === null) && (
                  <>
                    <span className="text-ink-3 line-through">{show(c.before)}</span>
                    <ArrowRight className="h-3 w-3 text-ink-3" aria-hidden />
                  </>
                )}
                <span className="text-ink">{show(c.after)}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </li>
  )
}
