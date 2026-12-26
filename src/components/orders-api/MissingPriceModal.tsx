// ===== Poner el precio de un trabajo que no lo tiene =====
// Las órdenes anteriores a los precios. Vantia propone el del catálogo de hoy; si se cobró otro, se escribe.
import { useState } from 'react'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal } from '../ui'
import { errorMessage } from '../QueryState'
import { catalogPrice } from '../../domain/orderCatalog'
import { priceListOf } from '../../domain/orderPriceApi'
import { formatPrice, parsePrice } from '../../domain/productsApi'
import { useClientsQuery } from '../../services/queries/clients'
import { useOrderCatalog } from '../../services/queries/orderCatalog'
import { useSetMissingPrice, type OrderApi, type ProcedureApi } from '../../services/queries/orders'

export function MissingPriceModal({ o, work, onClose }: { o: OrderApi; work: ProcedureApi; onClose: () => void }) {
  const { toast } = useApp()
  const clientType = useClientsQuery().data?.find((c) => c.id === o.clientId)?.type
  const { catalog } = useOrderCatalog(priceListOf(o.number, clientType))
  const suggested = catalog ? catalogPrice(catalog, work.workType) : null
  // Hasta que se escriba algo se muestra el propuesto, que llega cuando carga el catálogo.
  const [typed, setTyped] = useState<string>()
  const [error, setError] = useState<string>()
  const mutation = useSetMissingPrice()
  const value = typed ?? (suggested === null ? '' : formatPrice(suggested).slice(1))
  const unitPrice = parsePrice(value)
  const { units } = work.price
  const save = () => {
    setError(unitPrice === null ? 'Escribe el valor en pesos, sin centavos.' : undefined)
    if (unitPrice === null) return
    mutation.mutate(
      { id: o.id, procedureId: work.id, unitPrice },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: `Precio puesto en ${work.workType}` })
          onClose()
        },
      },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Poner precio"
      subtitle={`${work.workType} · orden ${o.number}`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={mutation.isPending}>
            Guardar precio
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <p>
          {suggested === null
            ? 'No encontramos este trabajo en el catálogo de su cliente: escribe lo que se cobró.'
            : `Hoy cuesta ${formatPrice(suggested)} en el catálogo. Si se cobró otro valor, escríbelo.`}{' '}
          Revísalo bien: después de guardarlo no se puede cambiar.
        </p>
        <Field label="Valor por unidad, en pesos" error={error} required>
          <input
            aria-label="Valor por unidad, en pesos"
            className="input"
            inputMode="numeric"
            placeholder="100.000"
            value={value}
            onChange={(e) => setTyped(e.target.value)}
          />
        </Field>
        {unitPrice !== null && (
          <p>
            {units} × {formatPrice(unitPrice)} = <b>{formatPrice(units * unitPrice)}</b>
            {o.priority === 'PRIME' && ', más el recargo Prime'}
          </p>
        )}
      </div>
    </Modal>
  )
}
