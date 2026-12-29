// ===== Cambiar los trabajos de una orden ya creada =====
// Camila y Leidy agregan, cambian o quitan un trabajo. Si el técnico ya lo está haciendo se avisa antes, y a él le sale
// marcado en su tarjeta. El servidor decide si todavía se puede.
import { useState } from 'react'
import { useApp } from '../../store/store'
import { Alert, Button, Modal } from '../ui'
import { errorMessage } from '../QueryState'
import { ProcedureRow } from './ProcedureRow'
import { emptyProcedureDraft, workBody, workDraft, type OrderErrors } from '../../domain/manualOrderApi'
import { estimateWork, priceListOf } from '../../domain/orderPriceApi'
import { useClientsQuery } from '../../services/queries/clients'
import { useOrderCatalog } from '../../services/queries/orderCatalog'
import { useRemoveWork, useSaveWork, type OrderApi, type ProcedureApi } from '../../services/queries/orders'

const InProduction = ({ children }: { children: string }) => (
  <Alert tone="warn">
    <b>El técnico ya lo está haciendo.</b> {children}
  </Alert>
)

/** Agregar un trabajo, o cambiar `work`. */
export function WorkModal({ o, work, inProduction, onClose }: { o: OrderApi; work?: ProcedureApi; inProduction: boolean; onClose: () => void }) {
  const { toast } = useApp()
  const [draft, setDraft] = useState(() => (work ? workDraft(work) : emptyProcedureDraft()))
  const [errors, setErrors] = useState<OrderErrors>({})
  const clientType = priceListOf(o.number, useClientsQuery().data?.find((c) => c.id === o.clientId)?.type)
  const { catalog } = useOrderCatalog(clientType)
  // Con el mismo producto se conserva el precio que ya tenía: el de hoy solo se muestra si es otro.
  const price = catalog && draft.workType !== work?.workType ? estimateWork(draft, catalog) : null
  const mutation = useSaveWork()
  const save = () => {
    const r = workBody(draft, catalog)
    setErrors(r.ok ? {} : r.errors)
    if (!r.ok) return
    mutation.mutate(
      { id: o.id, procedureId: work?.id, body: r.body },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: work ? `Cambio guardado en la orden ${o.number}` : `Se agregó ${r.body.workType} a la orden ${o.number}` })
          onClose()
        },
      },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={work ? `Cambiar ${work.workType}` : 'Agregar un trabajo'}
      subtitle={`Orden ${o.number} · ${o.client}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={mutation.isPending}>
            {work ? 'Guardar cambio' : 'Agregar'}
          </Button>
        </>
      }
    >
      <div className="min-h-64 space-y-3">
        {inProduction && <InProduction>Al guardar, en su tarjeta le sale qué cambió.</InProduction>}
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <ProcedureRow i={0} p={draft} clientType={clientType} errors={errors} price={price} onChange={setDraft} />
      </div>
    </Modal>
  )
}

export function RemoveWorkModal({ o, work, inProduction, onClose }: { o: OrderApi; work: ProcedureApi; inProduction: boolean; onClose: () => void }) {
  const { toast } = useApp()
  const mutation = useRemoveWork()
  const remove = () =>
    mutation.mutate(
      { id: o.id, procedureId: work.id },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: `Se quitó ${work.workType} de la orden ${o.number}` })
          onClose()
        },
      },
    )
  return (
    <Modal
      open
      onClose={onClose}
      title={`Quitar ${work.workType}`}
      subtitle={`Orden ${o.number} · ${o.client}`}
      footer={
        <>
          <Button onClick={onClose}>Volver</Button>
          <Button variant="danger" onClick={remove} loading={mutation.isPending}>
            Quitar de la orden
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {inProduction && <InProduction>Avísale: la tarjeta desaparece de su tablero.</InProduction>}
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <p>Sale de la orden y del tablero de producción. En el historial de la orden queda qué se quitó, quién y cuándo.</p>
      </div>
    </Modal>
  )
}
