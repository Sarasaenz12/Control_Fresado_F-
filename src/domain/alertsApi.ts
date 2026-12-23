// ===== Avisos de la campana, con datos del servidor (puro) =====
import { discrepancyOrders } from './homeApi'
import { fdate } from './labels'
import { UNASSIGNED, type LateOrder } from './productionBoardApi'

export interface AlertSources {
  /** Órdenes con el compromiso vencido y algo sin entregar. */
  late: LateOrder[]
  /** Órdenes en producción sin técnico. */
  unassigned: number
  /** Órdenes entregadas a las que falta asociar el disco. */
  review: number
  discrepancies: ReturnType<typeof discrepancyOrders>
  /** PDF que no se pudieron asociar solos a su orden. */
  documents: number
  /** Referencias por debajo de su mínimo. */
  restock: { referenceId: string; name: string; material: string; available: number }[]
}

export interface AlertItem {
  key: string
  urgent: boolean
  title: string
  detail: string
  /** Donde se resuelve. */
  href: string
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Un aviso por orden o referencia; lo que tiene su propia lista (por revisar, PDF) se resume en uno. Lo urgente, primero. */
export function buildAlerts({ late, unassigned, review, discrepancies, documents, restock }: AlertSources): AlertItem[] {
  const alerts: AlertItem[] = [
    ...late.map((o) => ({
      key: `late-${o.orderId}`,
      urgent: true,
      title: `Atrasada: ${o.orderNumber} · ${o.client}`,
      detail: `Compromiso ${fdate(o.dueDate)}`,
      href: `/ordenes/${o.orderId}`,
    })),
    ...discrepancies.map((o) => ({
      key: `discrepancy-${o.orderId}`,
      urgent: true,
      title: `Discrepancia: ${o.orderNumber} · ${o.client}`,
      detail: o.detail,
      href: `/ordenes/${o.orderId}`,
    })),
  ]
  if (unassigned)
    alerts.push({
      key: 'unassigned',
      urgent: true,
      title: count(unassigned, 'orden sin asignar', 'órdenes sin asignar'),
      detail: 'Ningún técnico las ve hasta que se asignen',
      href: `/produccion?tecnico=${UNASSIGNED}`,
    })
  if (review)
    alerts.push({
      key: 'review',
      urgent: false,
      title: count(review, 'orden por revisar', 'órdenes por revisar'),
      detail: 'Ya entregadas: falta asociar su disco',
      href: '/ordenes/por-revisar',
    })
  if (documents)
    alerts.push({
      key: 'documents',
      urgent: false,
      title: count(documents, 'PDF sin asociar a una orden', 'PDF sin asociar a una orden'),
      detail: 'Asígnales su orden',
      href: '/ordenes/revision',
    })
  for (const r of restock) {
    const out = r.available === 0
    alerts.push({
      key: `stock-${r.referenceId}`,
      urgent: out,
      title: `${out ? 'Agotado' : 'Stock bajo'}: ${r.material} ${r.name}`,
      detail: out ? 'Registra un ingreso' : `${count(r.available, 'disponible', 'disponibles')}`,
      href: `/inventario?ingreso=${r.referenceId}`,
    })
  }
  return alerts.sort((a, b) => Number(b.urgent) - Number(a.urgent))
}
