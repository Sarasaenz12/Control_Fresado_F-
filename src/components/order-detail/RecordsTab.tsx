import { useState } from 'react'
import { ScanLine, ClipboardCheck, PencilLine, Ban, CloudUpload } from 'lucide-react'
import type { MillingRecord, Order } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Badge, Button, Card, ConfirmDialog, Empty, cx } from '../ui'
import { DiscChip, procName } from '../domain'
import { CorrectRecordModal } from '../editors'
import { isMillable } from '../../domain/rules'
import { fdate, fdatetime } from '../../domain/labels'
import { discLabelById } from '../../domain/inventory'
import { batchUnits, recordBatches } from '../../domain/orderDetail'

/** Fresados registrados, agrupados por lote de verificación; cada registro se corrige o se anula con motivo. */
export function RecordsTab({ o }: { o: Order }) {
  const { s, act, toast } = useApp()
  const [edit, setEdit] = useState<MillingRecord | null>(null)
  const [voiding, setVoiding] = useState<MillingRecord | null>(null)
  const batches = recordBatches(s, o.id)
  if (!batches.length)
    return (
      <Card>
        <Empty
          icon={ClipboardCheck}
          title="Aún no hay fresados registrados"
          body="Registra la primera verificación de esta orden."
          action={
            o.lines.some((l) => isMillable(s, l)) ? (
              <Button variant="primary" icon={ScanLine} onClick={() => go(`/ordenes/${o.id}/verificar`)}>
                Verificar fresados
              </Button>
            ) : undefined
          }
        />
      </Card>
    )
  return (
    <div className="space-y-3">
      {batches.map(([b, rs]) => {
        const l = o.lines.find((x) => x.id === rs[0].lineId)
        return (
          <Card
            key={b}
            title={
              <>
                {l ? procName(s, l.procedure) : procName(s, rs[0].procedure)} <span className="text-sm font-normal text-ink-3">· {batchUnits(rs)} u.</span>
              </>
            }
            subtitle={`Registrado ${fdatetime(rs[0].registeredAt)} · fecha de fresado: ${rs[0].milledAt ? fdate(rs[0].milledAt) : 'no registrada'}`}
          >
            <div className="divide-y divide-line/70 rounded-xl border border-line">
              {rs.map((r) => (
                <div key={r.id} className={cx('flex flex-wrap items-center gap-3 px-3 py-2.5', r.voided && 'opacity-50')}>
                  <DiscChip s={s} id={r.discId} onClick={() => go('/discos/' + r.discId)} />
                  <span className={cx('text-sm font-semibold', r.voided && 'line-through')}>{r.qty} u.</span>
                  {r.pendingSync && (
                    <Badge tone="warn">
                      <CloudUpload className="h-3 w-3" />
                      Sin sincronizar
                    </Badge>
                  )}
                  {r.voided && <Badge tone="mute">Anulado: {r.voided.reason}</Badge>}
                  {r.notes && <span className="text-xs text-ink-3">{r.notes}</span>}
                  {!r.voided && (
                    <div className="ml-auto flex gap-1">
                      <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => setEdit(r)}>
                        Corregir
                      </Button>
                      <Button size="sm" variant="ghost" icon={Ban} onClick={() => setVoiding(r)}>
                        Anular
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>
        )
      })}
      <CorrectRecordModal record={edit} onClose={() => setEdit(null)} />
      <ConfirmDialog
        open={!!voiding}
        onClose={() => setVoiding(null)}
        danger
        requireReason
        confirmLabel="Anular registro"
        title="Anular registro de fresado"
        body={
          <>
            El registro de <b>{voiding?.qty} u.</b> en el disco <b>{discLabelById(s, voiding?.discId)}</b> se marcará como anulado (eliminación lógica). No se
            borra definitivamente y quedará en el historial.
          </>
        }
        onConfirm={(reason) => {
          act.voidRecord(voiding!.id, reason)
          toast({ tone: 'ok', title: 'Registro anulado', body: 'Los estados e indicadores se actualizaron.' })
        }}
      />
    </div>
  )
}
