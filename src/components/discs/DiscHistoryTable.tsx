import { Badge, Button, DataTable } from '../ui'
import { clientName, patientName, procName } from '../domain'
import { fdate, fdatetime } from '../../domain/labels'
import type { AppState, MillingRecord } from '../../models/types'
import type { HistoryEntry } from '../../domain/discs'

/** Historial completo de trabajos del disco (fresados y reprocesos). */
export function DiscHistoryTable({ s, history, onCorrect }: { s: AppState; history: HistoryEntry[]; onCorrect: (r: MillingRecord) => void }) {
  return (
    <DataTable
      rows={history}
      rowKey={(h) => h.id}
      pageSize={12}
      columns={[
        {
          key: 'o',
          label: 'Orden',
          render: (h) =>
            h.orderId ? (
              <a href={'#/ordenes/' + h.orderId} onClick={(e) => e.stopPropagation()} className="font-bold text-accent-600 hover:underline">
                {h.orderId}
              </a>
            ) : (
              <Badge tone="mute">Histórico</Badge>
            ),
        },
        {
          key: 'p',
          label: 'Paciente',
          render: (h) => {
            const o = s.orders.find((x) => x.id === h.orderId)
            return o ? patientName(s, o.patient) : '—'
          },
        },
        {
          key: 'c',
          label: 'Cliente',
          render: (h) => {
            const o = s.orders.find((x) => x.id === h.orderId)
            return <span className="text-ink-2">{o ? clientName(s, o.client) : '—'}</span>
          },
        },
        {
          key: 'pr',
          label: 'Procedimiento',
          render: (h) => (
            <span className="flex items-center gap-1.5">
              {procName(s, h.proc)}
              {h.kind === 'reproceso' && <Badge tone="warn">Reproceso</Badge>}
            </span>
          ),
        },
        { key: 'q', label: 'Cant.', align: 'right', render: (h) => <b>{h.qty}</b> },
        { key: 'f', label: 'Fresado', render: (h) => (h.milled ? fdate(h.milled) : <span className="text-ink-3">sin fecha</span>) },
        { key: 'r', label: 'Registro', render: (h) => <span className="text-xs text-ink-3">{fdatetime(h.reg)}</span> },
        {
          key: 'a',
          label: '',
          render: (h) =>
            h.rec ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation()
                  onCorrect(h.rec!)
                }}
              >
                Corregir
              </Button>
            ) : null,
        },
      ]}
      mobileCard={(h) => (
        <div>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">
              {h.qty} × {procName(s, h.proc)}
            </span>
            {h.orderId ? (
              <a href={'#/ordenes/' + h.orderId} className="text-sm font-bold text-brand">
                {h.orderId}
              </a>
            ) : (
              <Badge tone="mute">Histórico</Badge>
            )}
          </div>
          <p className="text-xs text-ink-3">
            {(() => {
              const o = s.orders.find((x) => x.id === h.orderId)
              return o ? `${patientName(s, o.patient)} · ${clientName(s, o.client)}` : h.note
            })()}
          </p>
          <p className="text-xs text-ink-3">
            Fresado {h.milled ? fdate(h.milled) : 'sin fecha'} · registro {fdatetime(h.reg)}
          </p>
          {h.kind === 'reproceso' && (
            <Badge tone="warn" className="mt-1">
              {h.note}
            </Badge>
          )}
        </div>
      )}
    />
  )
}
