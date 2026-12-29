import { saveBlob } from '../../../services/download'
import { useSubmit } from '../../components/useSubmit'
import { instantDay, type MyOrder } from '../../domain/myOrders'
import type { OrdersService } from '../../services/ordersService'

/** Su factura, cuando VANTIA ya la sacó. */
export function InvoiceBox({ order, service }: { order: MyOrder; service: OrdersService }) {
  const { busy, error, run } = useSubmit()
  const { id, number, invoice } = order
  if (!invoice) return null
  return (
    <section className="box invoice" aria-labelledby="invoice">
      <div>
        <h2 id="invoice">Factura</h2>
        <p className="help">Del {instantDay(invoice.issuedAt)}, en PDF.</p>
      </div>
      <button
        type="button"
        className="btn alt"
        disabled={busy}
        onClick={() => void run(async () => saveBlob(await service.invoice(id), `Factura-${number}.pdf`))}
      >
        {busy ? 'Un momento…' : 'Descargar factura'}
      </button>
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
