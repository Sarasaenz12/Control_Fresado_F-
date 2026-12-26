import React, { useEffect } from 'react'
import { StoreProvider, useStore, useRoute, go } from './store/store'
import { Shell } from './layout/Shell'
import { TechnicianShell } from './layout/TechnicianShell'
import { canAccess, homeOf } from './domain/access'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { OrdersPage } from './pages/Orders'
import { OrderDetail } from './pages/OrderDetail'
import { VerifyFlow } from './pages/VerifyFlow'
import { ReviewInbox, ReviewDetail } from './pages/ReviewInbox'
import { DiscsPage } from './pages/Discs'
import { DiscDetail } from './components/discs'
import { InventoryPage } from './pages/Inventory'
import { DiscrepanciesPage } from './pages/Discrepancies'
import { ReprocessesPage } from './pages/Reprocesses'
import { ReportsPage } from './pages/Reports'
import { MyChartsPage, ChartBuilder } from './pages/ChartBuilder'
import { HistoryPage } from './pages/History'
import { ProductionPage } from './pages/Production'
import { ClientsPage } from './pages/Clients'
import { PaymentsPage } from './pages/Payments'
import { ProductsPage } from './pages/Products'
import { SettingsPage } from './pages/Settings'
import { ConflictsPage } from './pages/Conflicts'
import { Toasts, Spinner, Empty, Button } from './components/ui'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { SessionContext, useRole } from './auth/role'
import { Logo } from './components/domain'
import { Compass, Lock } from 'lucide-react'

function Router() {
  const { parts, query } = useRoute()
  const [a, b, c] = parts
  switch (a) {
    case undefined:
      return <Dashboard />
    case 'ordenes':
      if (b === 'por-revisar' || b === 'historial') return <OrdersPage tab={b} />
      if (b === 'revision') return c ? <ReviewDetail id={c} /> : <ReviewInbox />
      if (b && c === 'verificar') return <VerifyFlow orderId={b} lineId={query.linea} />
      if (b) return <OrderDetail id={b} tab={query.tab} />
      return <OrdersPage />
    case 'discos':
      return b ? <DiscDetail id={decodeURIComponent(b)} /> : <DiscsPage />
    case 'inventario':
      return <InventoryPage tab={query.tab} estado={query.estado} ingreso={query.ingreso} entrega={query.entrega} />
    case 'discrepancias':
      return <DiscrepanciesPage focus={query.id} />
    case 'reprocesos':
      return <ReprocessesPage />
    case 'reportes':
      return <ReportsPage />
    case 'graficas':
      return b ? <ChartBuilder id={b === 'nueva' ? undefined : b} /> : <MyChartsPage />
    case 'produccion':
      return <ProductionPage />
    case 'clientes':
      return <ClientsPage id={b} />
    case 'pagos':
      return <PaymentsPage />
    case 'productos':
      return <ProductsPage id={b} />
    case 'historial':
      return <HistoryPage />
    case 'importaciones':
      return <SettingsPage tab="importaciones" />
    case 'integraciones':
      return <SettingsPage tab="integraciones" />
    case 'configuracion':
      return <SettingsPage tab={query.tab} />
    case 'conflictos':
      return <ConflictsPage />
    default:
      return (
        <Empty
          icon={Compass}
          title="Página no encontrada"
          body="La dirección no corresponde a ningún módulo."
          action={
            <Button variant="primary" onClick={() => go('/')}>
              Ir al inicio
            </Button>
          }
        />
      )
  }
}

const NO_ACCESS = {
  RECEPTION: { body: 'Con tu usuario se ven las órdenes, los clientes, la producción y los pagos.', back: 'Ir a las órdenes' },
  TECHNICIAN: { body: 'Con tu usuario solo se ve el tablero de producción.', back: 'Ir al tablero' },
}

/** Lo que cada rol puede abrir (`domain/access`). Otra ruta, escrita a mano o de un enlace viejo, dice «Sin acceso». */
function RoleRouter() {
  const { path } = useRoute()
  const role = useRole()
  const home = homeOf(role)
  const redirect = path === '/' && home !== '/'
  useEffect(() => {
    if (redirect) go(home)
  }, [redirect, home])
  // Mientras se va a su inicio no se dibuja el de Camila, que le pediría al servidor lo que no puede ver.
  if (redirect) return null
  if (role !== 'ADMIN' && !canAccess(role, path))
    return (
      <Empty
        icon={Lock}
        title="Sin acceso"
        body={NO_ACCESS[role].body}
        action={
          <Button variant="primary" onClick={() => go(home)}>
            {NO_ACCESS[role].back}
          </Button>
        }
      />
    )
  return role === 'TECHNICIAN' ? <ProductionPage /> : <Router />
}

function Root() {
  const store = useStore()
  const { status, user, logout } = useAuth()
  if (!store.s || status === 'loading')
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <Logo />
        <Spinner label="Cargando datos del dispositivo…" />
      </div>
    )
  const onLogout = () => {
    void logout().then(() => go('/'))
  }
  // El laboratorio tiene su propio marco, sin menú; los demás ven en el menú solo lo suyo.
  const app =
    user?.role === 'TECHNICIAN' ? (
      <TechnicianShell name={user.name} onLogout={onLogout}>
        <RoleRouter />
      </TechnicianShell>
    ) : (
      <Shell onLogout={onLogout}>
        <RoleRouter />
      </Shell>
    )
  return (
    <>
      {status === 'authenticated' && user ? <SessionContext.Provider value={user}>{app}</SessionContext.Provider> : <Login />}
      <Toasts toasts={store.toasts} onDismiss={store.dismissToast} />
    </>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <Root />
      </StoreProvider>
    </AuthProvider>
  )
}
