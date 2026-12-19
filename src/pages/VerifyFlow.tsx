// ===== Flujo central: verificación de fresados (optimizado para celular) =====
import { useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Clock, CloudOff, ScanLine } from 'lucide-react'
import type { OrderLine } from '../models/types'
import { go, useApp } from '../store/store'
import { Alert, Button, ConfirmDialog, Stepper } from '../components/ui'
import { clientName, patientName, procName } from '../components/domain'
import { CalcPanel, DoneScreen, LineChooser, LineHeader, MillingForm, OrderPicker, VerifySummary } from '../components/verify'
import { diffLabel, isMillable } from '../domain/rules'
import { today } from '../domain/labels'
import { discLabelById } from '../domain/inventory'
import { assessVerification, remainingQty, type VerifyEntry, type VerifyMode } from '../domain/verification'
import { OrderDetailFromApi } from '../components/orders-api'
import { USE_API } from '../services/dataSource'

const STEPS = ['Orden', 'Procedimiento', 'Cantidades y discos', 'Resumen']

/** En modo API se verifica desde la ficha de la orden, contra el servidor; en local, con este asistente. */
export function VerifyFlow(props: { orderId: string; lineId?: string }) {
  return USE_API ? <OrderDetailFromApi id={props.orderId} /> : <VerifyFlowLocal {...props} />
}

function VerifyFlowLocal({ orderId, lineId }: { orderId: string; lineId?: string }) {
  const { s, act, connection, toast } = useApp()
  const order = s.orders.find((o) => o.id === orderId)
  const [line, setLine] = useState<OrderLine | undefined>(order?.lines.find((l) => l.id === lineId && isMillable(s, l)))
  const [step, setStep] = useState(line ? 2 : 1)
  const [mode, setMode] = useState<VerifyMode>('uno')
  // Al entrar con un procedimiento elegido, proponer la cantidad pendiente
  const [entries, setEntries] = useState<VerifyEntry[]>(() => [{ key: 1, disc: '', qty: line ? remainingQty(s, line) : 0 }])
  const [notes, setNotes] = useState('')
  const [milledAt, setMilledAt] = useState(today())
  const [knowDate, setKnowDate] = useState(true)
  const [confirm, setConfirm] = useState(false)
  const [dupOk, setDupOk] = useState(false)
  const [done, setDone] = useState<null | { qty: number; line: OrderLine }>(null)
  const offline = connection === 'offline'

  // Al elegir un procedimiento, proponer la cantidad pendiente
  const pick = (l: OrderLine) => {
    setLine(l)
    setStep(2)
    setMode('uno')
    setDupOk(false)
    setNotes('')
    setEntries([{ key: 1, disc: '', qty: remainingQty(s, l) }])
    go(`/ordenes/${orderId}/verificar?linea=${l.id}`)
  }

  if (!order) return <OrderPicker />
  const realDate = knowDate ? milledAt : undefined
  const assessment = line ? assessVerification(s, line, entries, { mode, milledAt: realDate, dupOk }) : undefined
  const { used = [], thisQty = 0, diff = 0, discIds = [], prevRecs = [], duplicate = false, errors = [] } = assessment ?? {}

  const save = () => {
    if (!line) return
    act.verify({
      orderId: order.id,
      lineId: line.id,
      entries: used.map((e) => ({ discId: e.disc, qty: e.qty })),
      notes: notes || undefined,
      milledAt: realDate,
    })
    setDone({ qty: thisQty, line })
    toast({
      tone: offline ? 'warn' : 'ok',
      title: offline ? 'Verificación guardada en el dispositivo' : 'Verificación registrada',
      body: offline ? 'Se sincronizará automáticamente al recuperar la conexión.' : `${thisQty} unidades en ${discIds.length} disco(s).`,
    })
  }

  if (done)
    return (
      <DoneScreen
        order={order}
        line={done.line}
        qty={done.qty}
        onNext={(l) => {
          setDone(null)
          pick(l)
        }}
      />
    )

  return (
    <div className="mx-auto max-w-5xl anim-in pb-20 md:pb-0">
      <button onClick={() => go('/ordenes/' + order.id)} className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand">
        <ArrowLeft className="h-4 w-4" />
        Orden {order.id}
      </button>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold sm:text-2xl">
            <ScanLine className="h-6 w-6 text-brand" />
            Verificar fresados
          </h1>
          <p className="text-sm text-ink-2">
            Orden <b className="text-ink">{order.id}</b> · {patientName(s, order.patient)} · {clientName(s, order.client)}
          </p>
        </div>
        <Stepper steps={STEPS} current={step} />
      </div>
      {offline && (
        <div className="mb-4">
          <Alert tone="warn" title="Trabajando sin conexión">
            Puedes registrar la verificación; se guardará en el dispositivo y se sincronizará sin duplicados al reconectar.
          </Alert>
        </div>
      )}

      {step === 1 && <LineChooser order={order} onPick={pick} />}

      {step >= 2 && line && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <LineHeader
              line={line}
              prevRecs={prevRecs}
              onChange={() => {
                setStep(1)
                setLine(undefined)
                go(`/ordenes/${orderId}/verificar`)
              }}
            />
            {step === 2 && (
              <MillingForm
                line={line}
                mode={mode}
                setMode={setMode}
                entries={entries}
                setEntries={setEntries}
                knowDate={knowDate}
                setKnowDate={setKnowDate}
                milledAt={milledAt}
                setMilledAt={setMilledAt}
                notes={notes}
                setNotes={setNotes}
                duplicate={duplicate}
                dupOk={dupOk}
                setDupOk={setDupOk}
              />
            )}
            {step === 3 && <VerifySummary used={used} milledAt={realDate} notes={notes} />}
          </div>

          {/* Panel de cálculo automático (fijo abajo en celular) */}
          <div className="lg:sticky lg:top-20 lg:self-start">
            {assessment && <CalcPanel line={line} mode={mode} step={step} a={assessment} />}
            <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface/95 p-3 backdrop-blur md:static md:mt-3 md:border-0 md:bg-transparent md:p-0">
              {step === 2 && mode === 'ninguno' && (
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  icon={Clock}
                  onClick={() => {
                    toast({ tone: 'info', title: 'Procedimiento sigue pendiente', body: 'No se registró ningún fresado.' })
                    go('/ordenes/' + order.id)
                  }}
                >
                  Mantener pendiente
                </Button>
              )}
              {step === 2 && mode !== 'ninguno' && (
                <Button variant="primary" size="lg" className="w-full" disabled={errors.length > 0} onClick={() => setStep(3)}>
                  Ver resumen <ChevronRight className="h-4 w-4" />
                </Button>
              )}
              {step === 3 && (
                <div className="flex gap-2">
                  <Button size="lg" onClick={() => setStep(2)}>
                    Atrás
                  </Button>
                  <Button variant="primary" size="lg" className="flex-1" icon={offline ? CloudOff : Check} onClick={() => setConfirm(true)}>
                    Confirmar registro
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="¿Confirmar verificación?"
        confirmLabel="Guardar verificación"
        body={
          <>
            Se registrarán <b>{thisQty} unidades</b> de {line && procName(s, line.procedure)} en {discIds.map((id) => discLabelById(s, id)).join(', ')}.
            {diff !== 0 && (
              <>
                <br />
                <span className="text-bad">La diferencia de {diffLabel(0, diff)} generará una discrepancia.</span>
              </>
            )}
          </>
        }
        onConfirm={save}
      />
    </div>
  )
}
