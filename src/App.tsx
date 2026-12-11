import React, { useState } from 'react'
import { StoreProvider, useStore, useRoute, go } from './store/store'
import { Shell } from './layout/Shell'
import { Login } from './pages/Login'
import { Dashboard } from './pages/Dashboard'
import { OrdersPage } from './pages/Orders'
import { OrderDetail } from './pages/OrderDetail'
import { VerifyFlow } from './pages/VerifyFlow'
import { ReviewInbox, ReviewDetail } from './pages/ReviewInbox'
import { DiscsPage, DiscDetail } from './pages/Discs'
import { InventoryPage } from './pages/Inventory'
import { DiscrepanciesPage } from './pages/Discrepancies'
import { ReprocessesPage } from './pages/Reprocesses'
import { ReportsPage } from './pages/Reports'
import { MyChartsPage, ChartBuilder } from './pages/ChartBuilder'
import { HistoryPage } from './pages/History'
import { SettingsPage } from './pages/Settings'
import { ConflictsPage } from './pages/Conflicts'
import { Toasts, Spinner, Empty, Button } from './components/ui'
import { currentSession, logout } from './services/auth'
import { Logo } from './components/domain'
import { Compass } from 'lucide-react'

function Router() {
  const { parts, query } = useRoute()
  const [a, b, c] = parts
  switch (a) {
    case undefined:
      return <Dashboard />
    case 'ordenes':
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

function Root() {
  const store = useStore()
  const [authed, setAuthed] = useState(() => !!currentSession())
  if (!store.s)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <Logo />
        <Spinner label="Cargando datos del dispositivo…" />
      </div>
    )
  return (
    <>
      {authed ? (
        <Shell
          onLogout={() => {
            logout()
            setAuthed(false)
            go('/')
          }}
        >
          <Router />
        </Shell>
      ) : (
        <Login onLogin={() => setAuthed(true)} />
      )}
      <Toasts toasts={store.toasts} onDismiss={store.dismissToast} />
    </>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Root />
    </StoreProvider>
  )
}
