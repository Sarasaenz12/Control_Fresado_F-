import { AlertTriangle, Copy, Link2, PackagePlus } from 'lucide-react'
import type { AppState } from '../../models/types'
import { Badge, Kpi, cx } from '../ui'
import { DISC_STATUS_LABEL, PENDING_NUMBER, daysBetween, referenceFull } from '../../domain/inventory'
import { fdate } from '../../domain/labels'
import type { Row, RowStatus } from '../../domain/inventoryImport'

const TONE: Record<RowStatus, 'ok' | 'info' | 'mute' | 'warn'> = { nuevo: 'ok', vincula: 'info', duplicado: 'mute', revision: 'warn' }
const LABEL: Record<RowStatus, string> = {
  nuevo: 'Nuevo',
  vincula: 'Vincula existente',
  duplicado: 'Duplicado (se omite)',
  revision: 'Pendiente de revisión',
}

/** Paso 4: resultado de validar cada fila. */
export function StepValidation({ s, rows, count }: { s: AppState; rows: Row[]; count: (st: RowStatus) => number }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <Kpi label="Nuevos" value={count('nuevo')} icon={PackagePlus} tone="ok" />
        <Kpi label="Vinculan disco existente" value={count('vincula')} icon={Link2} />
        <Kpi label="Duplicados" value={count('duplicado')} icon={Copy} />
        <Kpi label="Pendientes de revisión" value={count('revision')} icon={AlertTriangle} tone={count('revision') ? 'warn' : undefined} />
      </div>
      <div className="max-h-[48vh] space-y-1.5 overflow-y-auto">
        {rows.map((r) => (
          <div key={r.i} className="rounded-xl border border-line px-3 py-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-ink-3">Fila {r.i + 2}</span>
              <Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge>
              <span className="min-w-0 flex-1 truncate text-xs">{Object.values(r.raw).filter(Boolean).join(' · ')}</span>
            </div>
            {r.plan && (
              <p className="mt-1 text-xs text-ink-2">
                {r.plan.kind === 'stock'
                  ? `→ ${r.plan.qty} disco(s) nuevos disponibles de ${referenceFull(s, r.plan.reference)}${r.plan.supplier ? ` · ${s.catalogs.suppliers.find((x) => x.id === (r.plan as any).supplier)?.name}` : ''}`
                  : `→ ${r.plan.number ?? PENDING_NUMBER} · ${r.plan.reference ? referenceFull(s, r.plan.reference) : 'referencia del disco existente'} · ${DISC_STATUS_LABEL[r.plan.status]}${r.plan.deliveredAt ? ` desde ${fdate(r.plan.deliveredAt)}` : ''}${r.plan.finishedAt ? ` hasta ${fdate(r.plan.finishedAt)} (${daysBetween(r.plan.deliveredAt, r.plan.finishedAt) ?? '—'} días)` : ''}`}
              </p>
            )}
            {[...r.issues.map((x) => ['bad', x]), ...r.notes.map((x) => ['note', x])].map(([t, x]) => (
              <p key={x} className={cx('mt-0.5 text-xs', t === 'bad' ? 'text-warn' : 'text-ink-3')}>
                {t === 'bad' ? '⚠ ' : '• '}
                {x}
              </p>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
