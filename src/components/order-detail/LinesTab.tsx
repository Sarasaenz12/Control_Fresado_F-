import { useState } from 'react'
import { ScanLine, RotateCcw, PencilLine, Plus } from 'lucide-react'
import type { Order, OrderLine } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Stat, cx } from '../ui'
import { AuthBadge, DiscChip, LineBadge, nm, procName } from '../domain'
import { EditLineModal, ReprocessModal } from '../editors'
import { isMillable, lineRecords, lineStatus, physicalQty, validQty, diffLabel } from '../../domain/rules'
import { clampQuoteQty, discTotals } from '../../domain/orderDetail'

/** Procedimientos de la orden: cantidades, discos usados y acciones (verificar, cotización, reproceso, editar). */
export function LinesTab({ o }: { o: Order }) {
  const { s, act, syncing } = useApp()
  const [editLine, setEditLine] = useState<OrderLine | null>(null)
  const [rep, setRep] = useState<string | null>(null)
  const [quote, setQuote] = useState<OrderLine | null>(null)
  const [qty, setQty] = useState(1)
  return (
    <div className="grid gap-3 xl:grid-cols-2">
      {o.lines.map((l) => {
        const st = lineStatus(s, l)
        const recs = lineRecords(s, l)
        const discs = discTotals(recs)
        const v = validQty(s, l),
          ph = physicalQty(s, l)
        const millable = isMillable(s, l)
        return (
          <div key={l.id} className={cx('card p-4', st === 'discrepancia' && 'border-bad/30', st === 'verificado' && 'border-ok/30')}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {procName(s, l.procedure)}
                  {l.teeth && <span className="font-normal text-ink-3"> · piezas {l.teeth}</span>}
                </p>
                <p className="text-xs text-ink-3">Material solicitado: {l.material ? nm(s.catalogs.materials, l.material) : 'no indicado'}</p>
              </div>
              <div className="flex flex-wrap justify-end gap-1">
                <AuthBadge s={l.authStatus} />
                <LineBadge s={st} />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              <Stat label="Solicitada" value={l.requested} />
              <Stat label="Autorizada" value={l.authStatus === 'autorizado' ? l.authorized : '—'} />
              <Stat label="Fresada (válida)" value={millable ? v : '—'} tone={st === 'verificado' ? 'ok' : st === 'discrepancia' ? 'bad' : undefined} />
              <Stat
                label="Diferencia"
                value={millable && recs.length ? diffLabel(l.authorized, v) : '—'}
                tone={millable && recs.length && v !== l.authorized ? 'bad' : undefined}
              />
            </div>
            {ph > v && (
              <p className="mt-2 text-xs text-warn">
                {ph} unidades físicas ({ph - v} por reproceso) · solo {v} cuentan como válidas.
              </p>
            )}
            {discs.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="mr-1 self-center text-xs text-ink-3">Discos:</span>
                {discs.map(([d, q]) => (
                  <DiscChip key={d} s={s} id={d} qty={q} onClick={() => go('/discos/' + d)} />
                ))}
              </div>
            )}
            {l.notes && <p className="mt-2 text-xs text-ink-2">Obs.: {l.notes}</p>}
            {st === 'no_requiere' && <p className="mt-2 text-xs text-ink-3">No requiere fresado: no genera asignación de discos ni discrepancias.</p>}
            {st === 'pendiente_cotizacion' && (
              <Alert tone="warn">
                Pendiente de cotización. No se puede verificar hasta que el sistema externo confirme la autorización. No genera discrepancias.
              </Alert>
            )}
            <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
              {millable && st !== 'verificado' && (
                <Button size="sm" variant="accent" icon={ScanLine} onClick={() => go(`/ordenes/${o.id}/verificar?linea=${l.id}`)}>
                  Verificar
                </Button>
              )}
              {millable && st === 'verificado' && (
                <Button size="sm" icon={Plus} onClick={() => go(`/ordenes/${o.id}/verificar?linea=${l.id}`)}>
                  Verificación adicional
                </Button>
              )}
              {st === 'pendiente_cotizacion' && (
                <Button
                  size="sm"
                  variant="primary"
                  loading={syncing}
                  onClick={() => {
                    setQuote(l)
                    setQty(l.requested)
                  }}
                >
                  Simular aceptación de cotización
                </Button>
              )}
              {v > 0 && (
                <Button size="sm" icon={RotateCcw} onClick={() => setRep(l.id)}>
                  Reproceso
                </Button>
              )}
              <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => setEditLine(l)}>
                Editar
              </Button>
            </div>
          </div>
        )
      })}
      <EditLineModal orderId={o.id} line={editLine} onClose={() => setEditLine(null)} />
      <ReprocessModal open={!!rep} onClose={() => setRep(null)} orderId={o.id} lineId={rep ?? undefined} />
      <Modal
        open={!!quote}
        onClose={() => setQuote(null)}
        title="Simular aceptación de cotización"
        subtitle="Demostración: el sistema externo (Google Sheets) confirma la autorización"
        size="sm"
        footer={
          <>
            <Button onClick={() => setQuote(null)}>Cancelar</Button>
            <Button
              variant="primary"
              onClick={async () => {
                const l = quote!
                setQuote(null)
                act.simulateQuote(o.id, l.id, qty)
                await new Promise((r) => setTimeout(r, 50))
                await act.runSync(true)
              }}
            >
              Registrar en Sheets y sincronizar
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-2">
          Se agregará un cambio en la hoja de cálculo indicando que el doctor aceptó la cotización y luego se ejecutará la sincronización. El procedimiento
          quedará disponible para verificar.
        </p>
        <Field label="Unidades autorizadas por el cliente" className="mt-3">
          <input
            type="number"
            min={1}
            max={quote?.requested}
            className="input"
            value={qty}
            onChange={(e) => setQty(clampQuoteQty(+e.target.value, quote?.requested ?? 1))}
          />
        </Field>
      </Modal>
    </div>
  )
}
