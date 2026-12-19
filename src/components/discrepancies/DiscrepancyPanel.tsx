import { useState } from 'react'
import { CheckCircle2, ExternalLink, History, PencilLine, ScanLine, X } from 'lucide-react'
import type { Discrepancy, MillingRecord } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Alert, Badge, Button, ConfirmDialog, Stat } from '../ui'
import { DiscChip, patientName, procName } from '../domain'
import { CorrectRecordModal, Timeline } from '../editors'
import { diffLabel, lineRecords, validQty } from '../../domain/rules'
import { DISC_TYPE_LABEL, fdatetime } from '../../domain/labels'
import { discrepancyEvents } from '../../domain/discrepancyView'
import { DiscrepancyBadge } from './DiscrepancyBadge'

/** Detalle de una discrepancia: cantidades, fresados que la originan, acciones e historial. */
export function DiscrepancyPanel({ d, onClose }: { d: Discrepancy; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [resolve, setResolve] = useState(false)
  const [edit, setEdit] = useState<MillingRecord | null>(null)
  const o = s.orders.find((x) => x.id === d.orderId)!
  const l = o.lines.find((x) => x.id === d.lineId)!
  const recs = lineRecords(s, l)
  const current = validQty(s, l)
  const events = discrepancyEvents(s, d.orderId)
  return (
    <aside className="card fixed inset-0 z-50 overflow-y-auto rounded-none p-4 anim-side xl:static xl:z-auto xl:rounded-2xl xl:p-5 xl:anim-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-3">Discrepancia</p>
          <h2 className="text-lg font-semibold">
            Orden {o.id} · {procName(s, l.procedure)}
          </h2>
          <p className="text-xs text-ink-3">
            {patientName(s, o.patient)} · detectada {fdatetime(d.detectedAt)}
          </p>
        </div>
        <button onClick={onClose} className="rounded-lg p-2 text-ink-3 hover:bg-canvas" aria-label="Cerrar">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Autorizadas" value={l.authorized} />
        <Stat label="Fresadas válidas" value={current} />
        <Stat label="Diferencia" value={diffLabel(l.authorized, current)} tone={current !== l.authorized ? 'bad' : 'ok'} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge tone="bad">{DISC_TYPE_LABEL[d.type]}</Badge>
        <DiscrepancyBadge status={d.status} dot />
        {!d.auto && <Badge tone="info">Registro manual</Badge>}
      </div>
      {d.notes && <p className="mt-3 rounded-xl bg-canvas p-3 text-sm text-ink-2">{d.notes}</p>}
      {d.status === 'resuelta' && (
        <Alert tone="ok" title={`Resuelta ${fdatetime(d.resolvedAt)}`}>
          {d.resolution}
        </Alert>
      )}
      <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-ink-3">Origen: fresados registrados</p>
      <div className="space-y-2">
        {recs.map((r) => (
          <div key={r.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
            <DiscChip s={s} id={r.discId} qty={r.qty} />
            <span className="flex-1 text-xs text-ink-3">{fdatetime(r.registeredAt)}</span>
            {d.status === 'abierta' && (
              <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => setEdit(r)}>
                Corregir
              </Button>
            )}
          </div>
        ))}
      </div>
      {d.status === 'abierta' && (
        <div className="mt-5 space-y-2">
          {d.auto && d.type === 'faltante' && (
            <Button variant="primary" size="lg" className="w-full" icon={ScanLine} onClick={() => go(`/ordenes/${o.id}/verificar?linea=${l.id}`)}>
              Registrar fresado adicional
            </Button>
          )}
          {d.auto && (
            <p className="text-xs text-ink-3">
              Se resolverá automáticamente cuando las unidades válidas coincidan con las autorizadas (por fresado adicional o corrección justificada).
            </p>
          )}
          {!d.auto && (
            <Button variant="primary" size="lg" className="w-full" icon={CheckCircle2} onClick={() => setResolve(true)}>
              Marcar como resuelta
            </Button>
          )}
          <Button className="w-full" icon={ExternalLink} onClick={() => go('/ordenes/' + o.id)}>
            Abrir orden
          </Button>
        </div>
      )}
      <p className="mb-2 mt-6 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-3">
        <History className="h-3.5 w-3.5" />
        Historial de cambios
      </p>
      <Timeline s={s} events={events} />
      <ConfirmDialog
        open={resolve}
        onClose={() => setResolve(false)}
        requireReason
        reasonLabel="Descripción de la resolución"
        title="Resolver discrepancia"
        confirmLabel="Resolver"
        onConfirm={(r) => {
          act.resolveDiscrepancy(d.id, r)
          toast({ tone: 'ok', title: 'Discrepancia resuelta' })
        }}
      />
      <CorrectRecordModal record={edit} onClose={() => setEdit(null)} />
    </aside>
  )
}
