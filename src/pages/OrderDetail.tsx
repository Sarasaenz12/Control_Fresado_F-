// ===== Ficha de la orden: cabecera, pestañas e historial =====
import { useEffect, useState } from 'react'
import { ArrowLeft, Info, ListChecks, ClipboardCheck, FileText, AlertTriangle, RotateCcw, History, SearchX } from 'lucide-react'
import { go, useApp } from '../store/store'
import { Button, Card, Empty, Tabs } from '../components/ui'
import { Timeline } from '../components/editors'
import { DiscrepanciesTab, DocsTab, GeneralTab, LinesTab, OrderHeader, RecordsTab, ReprocessesTab } from '../components/order-detail'
import { orderHistory, orderTabCounts } from '../domain/orderDetail'
import { OrderDetailFromApi } from '../components/orders-api'
import { USE_API } from '../services/dataSource'

type Tab = 'general' | 'procedimientos' | 'verificacion' | 'documentos' | 'discrepancias' | 'reprocesos' | 'historial'

/** En modo API la ficha sale del servidor; en local, del almacén del prototipo. */
export function OrderDetail(props: { id: string; tab?: string }) {
  return USE_API ? <OrderDetailFromApi id={props.id} /> : <OrderDetailLocal {...props} />
}

function OrderDetailLocal({ id, tab: initialTab }: { id: string; tab?: string }) {
  const { s } = useApp()
  const [tab, setTab] = useState<Tab>((initialTab as Tab) || 'procedimientos')
  useEffect(() => {
    setTab((initialTab as Tab) || 'procedimientos')
  }, [initialTab, id])
  const o = s.orders.find((x) => x.id === id)
  if (!o)
    return (
      <Empty
        icon={SearchX}
        title={`No existe la orden ${id}`}
        body="Verifica el número o sincroniza con Google Sheets."
        action={<Button onClick={() => go('/ordenes')}>Volver a órdenes</Button>}
      />
    )
  const n = orderTabCounts(s, o)
  return (
    <div className="anim-in">
      <button
        onClick={() => (history.length > 1 ? history.back() : go('/ordenes'))}
        className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Órdenes
      </button>
      <OrderHeader o={o} />
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'general', label: 'Información', icon: Info },
            { value: 'procedimientos', label: 'Procedimientos', icon: ListChecks, count: n.lines },
            { value: 'verificacion', label: 'Verificación', icon: ClipboardCheck, count: n.records },
            { value: 'documentos', label: 'Documentos', icon: FileText, count: n.documents },
            { value: 'discrepancias', label: 'Discrepancias', icon: AlertTriangle, count: n.openDiscrepancies },
            { value: 'reprocesos', label: 'Reprocesos', icon: RotateCcw, count: n.reprocesses },
            { value: 'historial', label: 'Historial', icon: History },
          ]}
        />
      </div>
      {tab === 'general' && <GeneralTab o={o} />}
      {tab === 'procedimientos' && <LinesTab o={o} />}
      {tab === 'verificacion' && <RecordsTab o={o} />}
      {tab === 'documentos' && <DocsTab o={o} />}
      {tab === 'discrepancias' && <DiscrepanciesTab o={o} />}
      {tab === 'reprocesos' && <ReprocessesTab o={o} />}
      {tab === 'historial' && (
        <Card>
          <Timeline s={s} events={orderHistory(s, o.id)} />
        </Card>
      )}
    </div>
  )
}
