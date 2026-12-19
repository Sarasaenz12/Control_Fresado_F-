import { Ban, PencilLine } from 'lucide-react'
import type { MillingRecord } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Badge, Button, DataTable, cx } from '../ui'
import { DiscChip, nm, patientName, procName } from '../domain'
import { fdate, fdatetime } from '../../domain/labels'
import { recordSource } from '../../domain/historyView'

/** Registros de fresado con su procedencia; los vigentes se pueden corregir o anular. */
export function RecordsTable({
  records,
  onEdit,
  onVoid,
}: {
  records: MillingRecord[]
  onEdit: (r: MillingRecord) => void
  onVoid: (r: MillingRecord) => void
}) {
  const { s } = useApp()
  return (
    <DataTable
      rows={records}
      rowKey={(r) => r.id}
      columns={[
        {
          key: 'o',
          label: 'Orden',
          render: (r) =>
            r.orderId ? (
              <a href={'#/ordenes/' + r.orderId} className="font-bold text-accent-600 hover:underline">
                {r.orderId}
              </a>
            ) : (
              <Badge tone="mute">Histórico</Badge>
            ),
        },
        {
          key: 'p',
          label: 'Paciente',
          render: (r) => {
            const o = s.orders.find((x) => x.id === r.orderId)
            return o ? patientName(s, o.patient) : <span className="text-ink-3">—</span>
          },
        },
        { key: 'pr', label: 'Procedimiento', render: (r) => procName(s, r.procedure) },
        { key: 'd', label: 'Disco', render: (r) => <DiscChip s={s} id={r.discId} onClick={() => go('/discos/' + r.discId)} /> },
        { key: 'q', label: 'Cant.', align: 'right', render: (r) => <b className={cx(r.voided && 'line-through')}>{r.qty}</b> },
        { key: 'm', label: 'Material', render: (r) => nm(s.catalogs.materials, s.discs.find((d) => d.id === r.discId)?.material) },
        { key: 'f', label: 'Fresado', render: (r) => (r.milledAt ? fdate(r.milledAt) : <span className="text-ink-3">—</span>) },
        { key: 'rg', label: 'Registro', render: (r) => <span className="text-xs text-ink-3">{fdatetime(r.registeredAt)}</span> },
        {
          key: 's',
          label: 'Procedencia',
          render: (r) => {
            const src = recordSource(r)
            return <Badge tone={src.tone}>{src.label}</Badge>
          },
        },
        {
          key: 'a',
          label: '',
          render: (r) =>
            r.voided ? null : (
              <span className="flex gap-1">
                <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => onEdit(r)} aria-label="Corregir" />
                <Button size="sm" variant="ghost" icon={Ban} onClick={() => onVoid(r)} aria-label="Anular" />
              </span>
            ),
        },
      ]}
      mobileCard={(r) => (
        <div className={cx(r.voided && 'opacity-50')}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">
              {r.qty} × {procName(s, r.procedure)}
            </span>
            {r.orderId ? (
              <a href={'#/ordenes/' + r.orderId} className="font-bold text-brand">
                {r.orderId}
              </a>
            ) : (
              <Badge tone="mute">Histórico</Badge>
            )}
          </div>
          <p className="text-xs text-ink-3">
            {fdatetime(r.registeredAt)}
            {r.voided ? ' · anulado' : ''}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <DiscChip s={s} id={r.discId} />
            {!r.voided && (
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => onEdit(r)}>
                Corregir
              </Button>
            )}
          </div>
        </div>
      )}
    />
  )
}
