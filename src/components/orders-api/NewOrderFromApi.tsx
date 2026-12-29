// ===== Nueva orden a mano, contra el servidor =====
// Para las órdenes que no llegan por la hoja (las de clínica, P9d). Camila elige el área; los procedimientos nacen
// autorizados y lo que esté para cotizar se marca luego en la ficha. Al crearla se abre su ficha.
import { useRef, useState, type RefObject } from 'react'
import { Plus } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select } from '../ui'
import { errorMessage } from '../QueryState'
import { focusOnMount } from '../focus'
import { ClientPicker } from '../clients-api'
import { RequestFields } from '../request-api'
import { ProcedureRow } from './ProcedureRow'
import { AREA_LABEL, PRIORITY_LABEL, type OrderAreaApi, type OrderPriorityApi } from '../../domain/orderListApi'
import {
  createOrderBody,
  emptyOrderDraft,
  emptyProcedureDraft,
  totalPieces,
  type OrderDraft,
  type OrderErrors,
  type ProcedureDraft,
} from '../../domain/manualOrderApi'
import { estimateOrder, estimateWork, pricingNotice } from '../../domain/orderPriceApi'
import { formatPrice } from '../../domain/productsApi'
import { useClientsQuery } from '../../services/queries/clients'
import { useOrderCatalog } from '../../services/queries/orderCatalog'
import { useCreateOrder } from '../../services/queries/orders'
import { useSaveNewOrderRequest } from '../../services/queries/requests'
import { consentError, emptyRequestDraft, isEmptyRequest, orderFilesError, requestBody, ORDER_FILE_ACCEPT } from '../../domain/requestApi'

const options = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }))
const AREA_OPTIONS = options(AREA_LABEL)
const PRIORITY_OPTIONS = options(PRIORITY_LABEL)

/** El formulario es más largo que la pantalla y el botón siempre está a la vista: al fallar se sube hasta el aviso. */
const reveal = (el: RefObject<HTMLElement>) => el.current?.scrollIntoView({ block: 'start' })

export function NewOrderFromApi({ onClose }: { onClose: () => void }) {
  const { toast } = useApp()
  const [d, setD] = useState<OrderDraft>(emptyOrderDraft)
  const [errors, setErrors] = useState<OrderErrors>({})
  const [request, setRequest] = useState(emptyRequestDraft)
  const [files, setFiles] = useState<File[]>([])
  const [requestError, setRequestError] = useState<string | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const extras = useRef<HTMLDivElement>(null)
  const create = useCreateOrder()
  const saveExtras = useSaveNewOrderRequest()
  const clientType = useClientsQuery().data?.find((c) => c.id === d.clientId)?.type
  const set =
    <K extends keyof OrderDraft>(k: K) =>
    (v: OrderDraft[K]) =>
      setD((current) => ({ ...current, [k]: v }))
  const setProcedure = (i: number, p: ProcedureDraft) => set('procedures')(d.procedures.map((x, j) => (j === i ? p : x)))
  const total = totalPieces(d.procedures)
  const { catalog } = useOrderCatalog(clientType)
  const prices = d.procedures.map((p) => (catalog ? estimateWork(p, catalog) : null))
  const estimate = estimateOrder(prices, d.priority)
  const notice = pricingNotice(estimate)
  const filesError = orderFilesError(files)
  const save = () => {
    const r = createOrderBody(d, catalog)
    const missingConsent = consentError(request)
    setErrors(r.ok ? {} : r.errors)
    setRequestError(missingConsent)
    if (!r.ok) return reveal(top)
    if (missingConsent || filesError) return reveal(extras)
    create.mutate(r.body, {
      onError: () => reveal(top),
      onSuccess: async (order) => {
        const problem = await saveExtras
          .mutateAsync({ orderId: order.id, body: isEmptyRequest(request) ? null : requestBody(request), files })
          .then(() => null)
          .catch(errorMessage)
        toast(
          problem
            ? { tone: 'bad', title: `Orden ${order.number} creada, pero algo no se guardó`, body: `Revisa el paciente y los archivos en la orden. ${problem}` }
            : {
                tone: 'ok',
                title: `Orden ${order.number} creada`,
                body: 'Sus procedimientos quedan autorizados. Lo que no tiene precio fijo se cotiza en la ficha.',
              },
        )
        onClose()
        go('/ordenes/' + order.id)
      },
    })
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Nueva orden"
      subtitle="Para las órdenes que no llegan por la hoja, como las de clínica."
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={create.isPending || saveExtras.isPending}>
            Crear orden
          </Button>
        </>
      }
    >
      <div ref={top} className="space-y-4">
        {create.isError && <Alert tone="bad">{errorMessage(create.error)}</Alert>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Número de orden" error={errors.number} required>
            <input
              ref={focusOnMount}
              aria-label="Número de orden"
              className="input"
              value={d.number}
              onChange={(e) => set('number')(e.target.value)}
              placeholder="00026"
            />
          </Field>
          <Field label="Área" error={errors.area} required hint="Laboratorio o clínica: decide en qué área cuenta la orden.">
            <Select aria-label="Área" value={d.area} onChange={(v) => set('area')(v as OrderAreaApi)} placeholder="Elegir…" options={AREA_OPTIONS} />
          </Field>
          <Field label="Prioridad">
            <Select aria-label="Prioridad" value={d.priority} onChange={(v) => set('priority')(v as OrderPriorityApi)} options={PRIORITY_OPTIONS} />
          </Field>
        </div>
        <ClientPicker value={d.clientId} onChange={set('clientId')} error={errors.clientId} />
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Procedimientos</p>
            <span className="text-xs text-ink-3">{total === 1 ? '1 pieza en total' : `${total} piezas en total`}</span>
          </div>
          {errors.procedures && <Alert tone="bad">{errors.procedures}</Alert>}
          {d.procedures.map((p, i) => (
            <ProcedureRow
              key={i}
              i={i}
              p={p}
              clientType={clientType}
              errors={errors}
              price={prices[i]}
              onChange={(next) => setProcedure(i, next)}
              onRemove={d.procedures.length > 1 ? () => set('procedures')(d.procedures.filter((_, j) => j !== i)) : undefined}
            />
          ))}
          <Button size="sm" icon={Plus} onClick={() => set('procedures')([...d.procedures, emptyProcedureDraft()])}>
            Agregar procedimiento
          </Button>
        </div>
        <div ref={extras} role="region" aria-label="Lo que pide el cliente" className="space-y-3 border-t border-line pt-3">
          <p className="text-sm font-semibold">
            Paciente, observaciones y archivos <span className="font-normal text-ink-3">(opcional)</span>
          </p>
          <RequestFields d={request} onChange={setRequest} error={requestError} />
          <Field label="Archivos" hint="STL, fotos o PDF. También los puedes subir después." error={filesError ?? undefined}>
            <input
              aria-label="Archivos"
              type="file"
              multiple
              className="input"
              accept={ORDER_FILE_ACCEPT}
              onChange={(e) => setFiles([...(e.target.files ?? [])])}
            />
          </Field>
        </div>
        {prices.some(Boolean) && (
          <div role="region" aria-label="Precio de la orden" className="space-y-2 border-t border-line pt-3 text-sm">
            {estimate.prime > 0 && (
              <p className="flex justify-between gap-3">
                <span className="text-ink-3">Recargo Prime (30 %)</span>
                <span className="font-medium">{formatPrice(estimate.prime)}</span>
              </p>
            )}
            <p className="flex justify-between gap-3 text-base font-semibold">
              <span>Total</span>
              <span>{formatPrice(estimate.total)}</span>
            </p>
            {notice && <Alert tone="warn">{notice}</Alert>}
          </div>
        )}
      </div>
    </Modal>
  )
}
