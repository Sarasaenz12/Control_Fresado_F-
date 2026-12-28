import { useEffect } from 'react'
import { useCart } from '../../cart/CartProvider'
import { useProducts } from '../../components/useProducts'
import { orderLines } from '../../domain/cart'
import { extrasOf } from '../../domain/questions'
import { FROM_CART, PATHS, replaceRoute } from '../../router'
import type { OrdersService } from '../../services/ordersService'
import type { ProductsService } from '../../services/productsService'
import { useSession } from '../../session/SessionProvider'
import { SignIn } from '../SignIn'
import { CartPage } from './CartPage'
import { CasePage } from './CasePage'
import { DetailsPage } from './DetailsPage'
import { OrderFrame } from './OrderFrame'
import { PatientPage } from './PatientPage'
import { ProcedurePage } from './ProcedurePage'
import { SentPage } from './SentPage'
import { SummaryPage } from './SummaryPage'
import { useSendOrder } from './useSendOrder'

interface OrderFlowProps {
  service: ProductsService
  orders: OrdersService
  /** `carrito`, `paciente`, `archivos`, `datos`, `resumen`, `enviado` o el procedimiento que se está respondiendo. */
  step: string
}

/** El pedido de principio a fin: carrito, paciente, cada procedimiento, los archivos, los últimos datos y el resumen. */
export function OrderFlow({ service, orders, step }: OrderFlowProps) {
  const { profile } = useSession()
  const { cart } = useCart()
  const { products, error, retry } = useProducts(service, profile !== null)
  const { sent, retryFiles, ...sending } = useSendOrder(orders, retry)
  if (!profile && step !== FROM_CART) return <SignIn reason="Entra a tu cuenta para continuar tu pedido." place={FROM_CART} />
  // El carrito se vacía antes de que cambie la dirección: por eso no se mira en qué página está.
  if (sent && cart.lines.length === 0 && step !== FROM_CART)
    return <SentPage sent={sent} service={orders} progress={sending.progress} onRetryFiles={() => void retryFiles()} />
  if (!products) {
    return (
      <OrderFrame eyebrow="Tu pedido" title={error ? 'No pudimos abrir tu pedido' : 'Abriendo tu pedido…'} back={{ href: PATHS.home, label: 'Catálogo' }}>
        {error && (
          <div role="alert">
            <p>{error}</p>
            <button type="button" className="btn" onClick={retry}>
              Intentar de nuevo
            </button>
          </div>
        )}
      </OrderFrame>
    )
  }
  const lines = orderLines(cart, products)
  const shared = { lines, products }
  if (step === FROM_CART) return <CartPage lines={lines} service={service} signedIn={profile !== null} />
  if (lines.length === 0) return <BackToCart />
  if (step === 'paciente') return <PatientPage lines={lines} />
  if (step === 'archivos') return <CasePage lines={lines} />
  if (step === 'datos') return <DetailsPage lines={lines} />
  if (step === 'resumen') return <SummaryPage {...shared} sending={sending} />
  const line = lines.find((l) => l.id === step)
  // Un enlace viejo, o un producto que ya no está en su catálogo.
  if (!line?.product) return <BackToCart />
  return <ProcedurePage key={line.id} line={line} product={line.product} {...shared} extras={extrasOf(products)} />
}

function BackToCart() {
  useEffect(() => replaceRoute(PATHS.cart), [])
  return null
}
