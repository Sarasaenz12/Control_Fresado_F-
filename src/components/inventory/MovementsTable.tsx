import { ArrowRight } from 'lucide-react'
import type { Disc, InventoryMovement } from '../../models/types'
import { useApp } from '../../store/store'
import { Badge, Button, DataTable, cx } from '../ui'
import { nm } from '../domain'
import { DISC_STATUS_LABEL, MOVE_LABEL, MOVE_TONE, PENDING_NUMBER, referenceFull } from '../../domain/inventory'
import { fdate } from '../../domain/labels'

// ---------- Tabla de movimientos ----------
const CORRECTABLE = new Set(['entrega', 'devolucion', 'ingreso', 'importacion'])
export function MovementsTable({
  rows,
  onCorrect,
  pageSize = 15,
}: {
  rows: InventoryMovement[]
  onCorrect?: (m: InventoryMovement) => void
  pageSize?: number
}) {
  const { s } = useApp()
  /** Solo se muestran números de disco (los ingresos se expresan en cantidad). */
  const discsCell = (m: InventoryMovement) => {
    if (m.type === 'ingreso') return <span className="text-xs text-ink-3">—</span>
    const ds = m.discIds.map((id) => s.discs.find((d) => d.id === id)).filter(Boolean) as Disc[]
    if (!ds.length) return <span className="text-xs text-ink-3">—</span>
    return (
      <span className="flex flex-wrap gap-1">
        {ds.slice(0, 4).map((d) => (
          <a
            key={d.id}
            href={'#/discos/' + d.id}
            onClick={(e) => e.stopPropagation()}
            className={cx('text-xs font-semibold hover:underline', d.number ? 'text-brand' : 'italic text-warn')}
          >
            {d.number ?? PENDING_NUMBER}
          </a>
        ))}
        {ds.length > 4 && <span className="text-xs text-ink-3">+{ds.length - 4}</span>}
      </span>
    )
  }
  const extra = (m: InventoryMovement) =>
    [
      m.supplier && `Proveedor: ${nm(s.catalogs.suppliers, m.supplier)}`,
      m.recipient && `Recibe: ${m.recipient}`,
      m.area && nm(s.catalogs.areas, m.area),
      m.reason && (s.catalogs.retireReasons.find((r) => r.id === m.reason)?.name ?? m.reason),
      m.notes,
    ]
      .filter(Boolean)
      .join(' · ')
  return (
    <DataTable
      rows={rows}
      rowKey={(m) => m.id}
      pageSize={pageSize}
      empty="Sin movimientos con los filtros seleccionados."
      columns={[
        { key: 'f', label: 'Fecha', render: (m) => <span className="whitespace-nowrap">{fdate(m.date)}</span> },
        {
          key: 't',
          label: 'Movimiento',
          render: (m) => (
            <span className="flex flex-wrap items-center gap-1">
              <Badge tone={MOVE_TONE[m.type]}>{MOVE_LABEL[m.type]}</Badge>
              {!!m.corrections?.length && <Badge tone="warn">Corregido</Badge>}
            </span>
          ),
        },
        { key: 'r', label: 'Referencia', render: (m) => <span className="text-sm">{m.reference ? referenceFull(s, m.reference) : '—'}</span> },
        { key: 'q', label: 'Cant.', align: 'right', render: (m) => <b>{m.qty}</b> },
        { key: 'u', label: 'Disco', render: discsCell },
        {
          key: 'st',
          label: 'Estado',
          render: (m) => (
            <span className="whitespace-nowrap text-xs text-ink-2">
              {m.fromStatus ? DISC_STATUS_LABEL[m.fromStatus] : '—'} <ArrowRight className="inline h-3 w-3" />{' '}
              {m.toStatus ? DISC_STATUS_LABEL[m.toStatus] : '—'}
            </span>
          ),
        },
        { key: 'b', label: 'Responsable', render: (m) => <span className="text-xs text-ink-2">{m.by}</span> },
        {
          key: 'o',
          label: 'Observaciones',
          render: (m) => (
            <span className="block max-w-[280px] text-xs text-ink-2">
              {m.type === 'correccion' ? (
                <>
                  <b>Justificación:</b> {m.reason} · {m.notes}
                </>
              ) : (
                extra(m) || '—'
              )}
            </span>
          ),
        },
        {
          key: 'a',
          label: '',
          render: (m) =>
            onCorrect && CORRECTABLE.has(m.type) ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation()
                  onCorrect(m)
                }}
              >
                Corregir
              </Button>
            ) : null,
        },
      ]}
      mobileCard={(m) => (
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Badge tone={MOVE_TONE[m.type]}>{MOVE_LABEL[m.type]}</Badge>
              <b className="text-sm">
                {m.qty} × {m.reference ? referenceFull(s, m.reference) : 'disco'}
              </b>
            </span>
            <span className="text-xs text-ink-3">{fdate(m.date)}</span>
          </div>
          <div className="mt-1">{discsCell(m)}</div>
          <p className="mt-0.5 text-xs text-ink-3">
            {m.type === 'correccion' ? `Justificación: ${m.reason}` : extra(m)}
            {m.corrections?.length ? ' · corregido' : ''}
          </p>
          {onCorrect && CORRECTABLE.has(m.type) && (
            <Button size="sm" variant="ghost" className="mt-1 -ml-2" onClick={() => onCorrect(m)}>
              Corregir
            </Button>
          )}
        </div>
      )}
    />
  )
}
