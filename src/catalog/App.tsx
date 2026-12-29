import { useEffect } from 'react'
import { Frame } from './components/Frame'
import { Account } from './pages/Account'
import { Catalog } from './pages/Catalog'
import { ConfirmEmail } from './pages/ConfirmEmail'
import { DataPolicy } from './pages/DataPolicy'
import { ForgotPassword } from './pages/ForgotPassword'
import { Register } from './pages/Register'
import { ResetPassword } from './pages/ResetPassword'
import { SignIn } from './pages/SignIn'
import { ConfirmedOnly } from './pages/my-orders/ConfirmedOnly'
import { MyOrderPage } from './pages/my-orders/MyOrderPage'
import { MyOrdersPage } from './pages/my-orders/MyOrdersPage'
import { MyPaymentsPage } from './pages/my-orders/MyPaymentsPage'
import { OrderFlow } from './pages/order/OrderFlow'
import { placePath, replaceRoute, useRoute } from './router'
import type { OrdersService } from './services/ordersService'
import type { ProductsService } from './services/productsService'
import { useSession } from './session/SessionProvider'

/** Qué página toca según la dirección y si ya entró. */
export function App({ products, orders }: { products: ProductsService; orders: OrdersService }) {
  const { page, param } = useRoute()
  const { status, profile, retry } = useSession()
  if (page === 'datos') return <DataPolicy />
  if (page === 'nueva-clave') return <ResetPassword key={param} token={param} />
  if (page === 'olvide-mi-clave') return <ForgotPassword />
  if (status === 'loading') return <Frame title="Abriendo tu catálogo…" />
  if (status === 'offline') {
    return (
      <Frame title="Sin conexión" lead="No pudimos comunicarnos con VANTIA. Si ya habías entrado, tu sesión sigue abierta.">
        <button type="button" className="btn" onClick={retry}>
          Intentar de nuevo
        </button>
      </Frame>
    )
  }
  switch (page) {
    case 'confirmar':
      return profile ? <ConfirmEmail key={param} token={param} profile={profile} /> : <SignIn reason="Entra a tu cuenta para confirmar tu correo." />
    case 'cuenta':
      return profile ? <Account profile={profile} /> : <SignIn />
    case 'mis-pedidos':
      return profile ? (
        <ConfirmedOnly profile={profile} eyebrow="Mis pedidos">
          {param ? <MyOrderPage key={param} orderId={param} service={orders} /> : <MyOrdersPage service={orders} />}
        </ConfirmedOnly>
      ) : (
        <SignIn reason="Entra a tu cuenta para ver tus pedidos." />
      )
    case 'mis-pagos':
      return profile ? (
        <ConfirmedOnly profile={profile} eyebrow="Mis pagos">
          <MyPaymentsPage service={orders} />
        </ConfirmedOnly>
      ) : (
        <SignIn reason="Entra a tu cuenta para ver tus pagos." />
      )
    case 'entrar':
    case 'crear-cuenta':
      // Ya entró: sigue con lo que estaba mirando.
      if (profile) return <GoTo hash={placePath(param)} />
      return page === 'entrar' ? <SignIn place={param} /> : <Register place={param} />
    case 'carrito':
    case 'pedido':
      return <OrderFlow key={profile?.type} service={products} orders={orders} step={page === 'carrito' ? 'carrito' : param} />
    default: {
      const kind = profile && page !== 'pacientes' ? profile.type : 'PATIENTS'
      const productId = page === 'producto' || page === 'pacientes' ? param || null : null
      return <Catalog key={kind} service={products} kind={kind} signedIn={profile !== null} productId={productId} />
    }
  }
}

function GoTo({ hash }: { hash: string }) {
  useEffect(() => replaceRoute(hash), [hash])
  return null
}
