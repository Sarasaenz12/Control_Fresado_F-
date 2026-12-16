import React, { useState } from 'react'
import { PencilLine, ShieldCheck } from 'lucide-react'
import type { Order } from '../../models/types'
import { useApp } from '../../store/store'
import { Alert, Button, Card, ConfirmDialog, Field, Modal } from '../ui'
import { PayBadge, VerifBadge, clientOf, nm, patientName } from '../domain'
import { orderStatus } from '../../domain/rules'
import { ORIGIN_LABEL, fdatetime } from '../../domain/labels'

/** Información general de la orden; pago y observaciones se editan con motivo. */
export function GeneralTab({ o }: { o: Order }) {
  const { s, act, toast } = useApp()
  const [edit, setEdit] = useState(false)
  const [pay, setPay] = useState(o.payment)
  const [notes, setNotes] = useState(o.notes ?? '')
  const [confirm, setConfirm] = useState(false)
  const client = clientOf(s, o.client)
  const rows: [string, React.ReactNode][] = [
    ['Número de orden', <b>{o.id}</b>],
    ['Fecha de creación', fdatetime(o.createdAt)],
    ['Paciente', patientName(s, o.patient)],
    ['Cliente o doctor', client?.name],
    ['Clínica / laboratorio', client?.clinic],
    ['Área', nm(s.catalogs.areas, client?.area)],
    ['Origen', ORIGIN_LABEL[o.origin]],
    ['Estado de pago', <PayBadge s={o.payment} />],
    ['Estado de verificación', <VerifBadge s={orderStatus(s, o)} />],
    ['Observaciones', o.notes ?? '—'],
  ]
  return (
    <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card
        title="Información general"
        action={
          <Button
            size="sm"
            icon={PencilLine}
            onClick={() => {
              setPay(o.payment)
              setNotes(o.notes ?? '')
              setEdit(true)
            }}
          >
            Editar
          </Button>
        }
      >
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[11px] font-medium uppercase tracking-wide text-ink-3">{k}</dt>
              <dd className="mt-0.5 text-sm">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <Card title="Independencia de estados" icon={ShieldCheck}>
        <p className="text-sm text-ink-2">
          El <b>estado de pago</b> proviene de Google Sheets y es independiente del <b>estado de verificación</b>, que se calcula a partir de los fresados
          registrados. Una orden pagada no implica que haya sido fresada.
        </p>
      </Card>
      <Modal
        open={edit}
        onClose={() => setEdit(false)}
        title="Editar información general"
        size="sm"
        footer={
          <>
            <Button onClick={() => setEdit(false)}>Cancelar</Button>
            <Button variant="primary" onClick={() => setConfirm(true)}>
              Guardar
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          {o.origin === 'sheets' && (
            <Alert tone="warn">
              El pago de esta orden se sincroniza desde Google Sheets; un cambio manual podría sobrescribirse en la próxima sincronización.
            </Alert>
          )}
          <Field label="Estado de pago">
            <select className="input" value={pay} onChange={(e) => setPay(e.target.value as Order['payment'])}>
              <option value="pendiente">Pendiente</option>
              <option value="parcial">Parcialmente pagada</option>
              <option value="pagada">Pagada</option>
            </select>
          </Field>
          <Field label="Observaciones">
            <textarea className="input h-auto py-2" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </div>
      </Modal>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Confirmar modificación"
        requireReason
        body="Esta modificación quedará registrada en el historial con los valores anteriores."
        onConfirm={(reason) => {
          act.updateOrder(o.id, { payment: pay, notes: notes || undefined }, reason)
          setEdit(false)
          toast({ tone: 'ok', title: 'Orden actualizada' })
        }}
      />
    </div>
  )
}
