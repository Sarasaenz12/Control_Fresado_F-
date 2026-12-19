import { ArrowRight, Ban, PencilLine } from 'lucide-react'
import type { Reprocess } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Badge, Button, DataTable, cx } from '../ui'
import { DiscChip, nm, patientName, procName } from '../domain'
import { MillingAuthBadge } from '../editors'
import { fdate } from '../../domain/labels'
import { reprocessLine, reprocessResult } from '../../domain/reprocessView'

/** Reprocesos con su orden, discos, motivo, autorización y resultado; los vigentes se pueden editar o anular. */
export function ReprocessTable({ list, onEdit, onVoid }: { list: Reprocess[]; onEdit: (r: Reprocess) => void; onVoid: (r: Reprocess) => void }) {
  const { s } = useApp()
  return (
    <DataTable
      rows={list}
      rowKey={(r) => r.id}
      columns={[
        {
          key: 'o',
          label: 'Orden',
          render: (r) => (
            <a href={'#/ordenes/' + r.orderId + '?tab=reprocesos'} className="font-bold text-accent-600 hover:underline">
              {r.orderId}
            </a>
          ),
        },
        {
          key: 'p',
          label: 'Paciente',
          render: (r) => {
            const { o } = reprocessLine(s, r)
            return o ? patientName(s, o.patient) : '—'
          },
        },
        {
          key: 'pr',
          label: 'Procedimiento original',
          render: (r) => {
            const { l } = reprocessLine(s, r)
            return l ? procName(s, l.procedure) : '—'
          },
        },
        {
          key: 'di',
          label: 'Disco inicial → reproceso',
          render: (r) => (
            <span className="flex items-center gap-1">
              {r.originalDiscId ? (
                <DiscChip s={s} id={r.originalDiscId} onClick={() => go('/discos/' + r.originalDiscId)} />
              ) : (
                <span className="text-xs text-ink-3">—</span>
              )}
              <ArrowRight className="h-3 w-3 text-ink-3" />
              <DiscChip s={s} id={r.discId} onClick={() => go('/discos/' + r.discId)} />
            </span>
          ),
        },
        { key: 'q', label: 'Cant.', align: 'right', render: (r) => <b>{r.qty}</b> },
        { key: 'm', label: 'Motivo', render: (r) => nm(s.catalogs.reasons, r.reason) },
        { key: 'f', label: 'Fecha', render: (r) => fdate(r.date) },
        {
          key: 'au',
          label: 'Fresado autorizado',
          render: (r) =>
            r.millingAuthorized === undefined ? (
              <span className="text-xs text-ink-3">Sin indicar</span>
            ) : (
              <Badge tone={r.millingAuthorized ? 'ok' : 'bad'} dot>
                {r.millingAuthorized ? 'Sí' : 'No'}
              </Badge>
            ),
        },
        {
          key: 'r',
          label: 'Resultado',
          render: (r) => {
            const res = reprocessResult(r)
            return <Badge tone={res.tone}>{res.label}</Badge>
          },
        },
        {
          key: 'a',
          label: '',
          render: (r) =>
            r.voided ? null : (
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => onEdit(r)} aria-label="Editar" />
                <Button size="sm" variant="ghost" icon={Ban} onClick={() => onVoid(r)} aria-label="Anular" />
              </span>
            ),
        },
      ]}
      mobileCard={(r) => {
        const { o, l } = reprocessLine(s, r)
        return (
          <div className={cx(r.voided && 'opacity-50')}>
            <div className="flex items-center justify-between">
              <a href={'#/ordenes/' + r.orderId} className="font-bold text-brand">
                {r.orderId}
              </a>
              <Badge tone={reprocessResult(r).tone}>{reprocessResult(r).label}</Badge>
            </div>
            <p className="text-sm font-semibold">
              {r.qty} × {l ? procName(s, l.procedure) : ''} · {nm(s.catalogs.reasons, r.reason)}
            </p>
            <p className="text-xs text-ink-3">
              {o ? patientName(s, o.patient) : ''} · {fdate(r.date)}
            </p>
            <div className="mt-1.5">
              <MillingAuthBadge r={r} />
            </div>
            <div className="mt-2 flex items-center gap-1">
              {r.originalDiscId && <DiscChip s={s} id={r.originalDiscId} />}
              <ArrowRight className="h-3 w-3 text-ink-3" />
              <DiscChip s={s} id={r.discId} />
              {!r.voided && (
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => onEdit(r)}>
                  Editar
                </Button>
              )}
            </div>
          </div>
        )
      }}
    />
  )
}
