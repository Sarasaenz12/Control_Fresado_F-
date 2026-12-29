import type { ClientProfile } from '../../domain/account'
import { PATHS } from '../../router'
import type { OrdersService } from '../../services/ordersService'
import { OrderFrame } from '../order/OrderFrame'
import { ResendConfirmation } from '../ResendConfirmation'
import { MyOrderPage } from './MyOrderPage'
import { MyOrdersPage } from './MyOrdersPage'

/** «Mis pedidos»: la lista o, con `orderId`, uno. */
export function MyOrders({ profile, orderId, service }: { profile: ClientProfile; orderId: string; service: OrdersService }) {
  if (!profile.emailVerified) {
    return (
      <OrderFrame
        eyebrow="Mis pedidos"
        title="Primero confirma tu correo"
        lead="Así sabemos que los pedidos son tuyos."
        back={{ href: PATHS.home, label: 'Catálogo' }}
      >
        <ResendConfirmation email={profile.email} />
      </OrderFrame>
    )
  }
  return orderId ? <MyOrderPage key={orderId} orderId={orderId} service={service} /> : <MyOrdersPage service={service} />
}
