import React from 'react'
import { StoreProvider, useStore, useRoute, go } from './store/store'
import { Shell } from './layout/Shell'
import { TechnicianShell } from './layout/TechnicianShell'
import { canAccess } from './domain/access'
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
import { ProductsPage } from './pages/Products'
import { SettingsPage } from './pages/Settings'
import { ConflictsPage } from './pages/Conflicts'
import { Toasts, Spinner, Empty, Button } from './components/ui'
import { AuthProvider, useAuth } from './auth/AuthProvider'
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

/** Laboratorio (Edgar): solo el tablero (P7). Otra ruta, escrita a mano o de un enlace viejo, dice «Sin acceso». */
function TechnicianRouter() {
  const { path } = useRoute()
  if (canAccess('TECHNICIAN', path)) return <ProductionPage />
  return (
    <Empty
      icon={Lock}
      title="Sin acceso"
      body="Con tu usuario solo se ve el tablero de producción."
      action={
        <Button variant="primary" onClick={() => go('/')}>
          Ir al tablero
        </Button>
      }
    />
  )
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
  // Cada rol tiene su marco: la administración, el menú completo; el laboratorio, solo el tablero.
  const app =
    user?.role === 'TECHNICIAN' ? (
      <TechnicianShell name={user.name} onLogout={onLogout}>
        <TechnicianRouter />
      </TechnicianShell>
    ) : (
      <Shell onLogout={onLogout}>
        <Router />
      </Shell>
    )
  return (
    <>
      {status === 'authenticated' ? app : <Login />}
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
