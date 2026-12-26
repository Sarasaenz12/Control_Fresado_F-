// ===== Ficha de una orden leída del servidor =====
// Cabecera con su avance y pestañas, como en el prototipo (Sara, 25-dic-2026). Al entrar se ve la información: datos y
// precio. Verificación, documentos, discrepancias, reprocesos e historial son de Camila.
import { useEffect, useState } from 'react'
import { AlertTriangle, ArrowLeft, ClipboardCheck, FileText, History, Info, ListChecks, RotateCcw } from 'lucide-react'
import { useIsAdmin } from '../../auth/role'
import { go } from '../../store/store'
import { Button, Tabs } from '../ui'
import { QueryState } from '../QueryState'
import { useOrderQuery, type OrderApi } from '../../services/queries/orders'
import { OrderDialogs, type OrderDialog } from './OrderModals'
import { OrderDiscrepancies } from './OrderDiscrepancies'
import { OrderDocuments } from './OrderDocuments'
import { OrderHeaderFromApi } from './OrderHeaderFromApi'
import { OrderHistory } from './OrderHistory'
import { OrderInfo } from './OrderInfo'
import { StageNotice, StatusNotices } from './OrderNotices'
import { OrderReprocesses } from './OrderReprocesses'
import { OrderWorks } from './OrderWorks'
import { VerificationFromApi } from './VerificationFromApi'

const TABS = [
  { value: 'informacion', label: 'Información', icon: Info, adminOnly: false },
  { value: 'procedimientos', label: 'Procedimientos', icon: ListChecks, adminOnly: false },
  { value: 'verificacion', label: 'Verificación', icon: ClipboardCheck, adminOnly: true },
  { value: 'documentos', label: 'Documentos', icon: FileText, adminOnly: true },
  { value: 'discrepancias', label: 'Discrepancias', icon: AlertTriangle, adminOnly: true },
  { value: 'reprocesos', label: 'Reprocesos', icon: RotateCcw, adminOnly: true },
  { value: 'historial', label: 'Historial', icon: History, adminOnly: true },
] as const
type Tab = (typeof TABS)[number]['value']

export function OrderDetailFromApi({ id, tab }: { id: string; tab?: string }) {
  const query = useOrderQuery(id)
  return (
    <div className="anim-in">
      <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => go('/ordenes')} className="mb-2">
        Órdenes
      </Button>
      <QueryState query={query} isEmpty={() => false} loadingLabel="Cargando la orden…">
        {(o) => <OrderView o={o} initialTab={tab} />}
      </QueryState>
    </div>
  )
}

function OrderView({ o, initialTab }: { o: OrderApi; initialTab?: string }) {
  const isAdmin = useIsAdmin()
  const tabs = TABS.filter((t) => isAdmin || !t.adminOnly)
  const [dialog, setDialog] = useState<OrderDialog>(null)
  // La dirección puede pedir una pestaña (`?tab=`); una que no existe, o que el rol no ve, abre la información.
  const wanted: Tab = tabs.find((t) => t.value === initialTab)?.value ?? 'informacion'
  const [tab, setTab] = useState<Tab>(wanted)
  useEffect(() => setTab(wanted), [wanted, o.id])
  return (
    <>
      <OrderHeaderFromApi o={o} onDialog={setDialog} />
      {isAdmin && <StageNotice o={o} />}
      <StatusNotices o={o} onEdit={() => setDialog('missing')} onReopen={() => setDialog('reopen')} />
      <div className="mb-4">
        <Tabs value={tab} onChange={setTab} tabs={tabs.map(({ value, label, icon }) => ({ value, label, icon }))} />
      </div>
      {tab === 'informacion' && <OrderInfo o={o} onEditClient={() => setDialog('client')} />}
      {tab === 'procedimientos' && <OrderWorks o={o} />}
      {tab === 'verificacion' && <VerificationFromApi orderId={o.id} />}
      {tab === 'documentos' && <OrderDocuments orderId={o.id} />}
      {tab === 'discrepancias' && <OrderDiscrepancies orderId={o.id} onReview={() => setTab('verificacion')} />}
      {tab === 'reprocesos' && <OrderReprocesses orderId={o.id} />}
      {tab === 'historial' && <OrderHistory o={o} />}
      <OrderDialogs o={o} dialog={dialog} onClose={() => setDialog(null)} />
    </>
  )
}
