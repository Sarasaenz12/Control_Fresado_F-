// ===== Filtros de la lista de órdenes (puros) =====
import type { AppState, Order } from '../models/types'
import { fdate } from './labels'
import { orderStatus } from './rules'

export interface OrderFilters {
  q: string
  payment: string
  status: string
  procedure: string
  area: string
  origin: string
  from: string
  to: string
  quote: boolean
}
export const EMPTY_FILTERS: OrderFilters = { q: '', payment: '', status: '', procedure: '', area: '', origin: '', from: '', to: '', quote: false }

/** Cantidad de filtros activos (la búsqueda de texto no cuenta). */
export const activeFilterCount = (f: OrderFilters) => Object.entries(f).filter(([k, v]) => k !== 'q' && v).length

/** ¿La orden coincide con el texto? Busca en número, paciente, doctor, clínica, fecha y discos usados (sin anulados). */
function matchesText(s: AppState, o: Order, text: string) {
  const patient = s.patients.find((p) => p.id === o.patient)?.name ?? o.patient
  const client = s.clients.find((c) => c.id === o.client)
  const hay = [o.id, patient, client?.name ?? '—', client?.clinic ?? '', fdate(o.createdAt)].join(' ').toLowerCase()
  if (hay.includes(text)) return true
  return s.records.some((r) => r.orderId === o.id && !r.voided && r.discId.toLowerCase().includes(text))
}

/** Órdenes que cumplen todos los filtros, de la más reciente a la más antigua (por número). */
export function filterOrders(s: AppState, f: OrderFilters): Order[] {
  const text = f.q.trim().toLowerCase()
  return s.orders
    .filter((o) => {
      if (text && !matchesText(s, o, text)) return false
      if (f.payment && o.payment !== f.payment) return false
      if (f.status && orderStatus(s, o) !== f.status) return false
      if (f.procedure && !o.lines.some((l) => l.procedure === f.procedure)) return false
      if (f.area && s.clients.find((c) => c.id === o.client)?.area !== f.area) return false
      if (f.origin && o.origin !== f.origin) return false
      if (f.from && o.createdAt.slice(0, 10) < f.from) return false
      if (f.to && o.createdAt.slice(0, 10) > f.to) return false
      if (f.quote && !o.lines.some((l) => l.authStatus === 'pendiente_cotizacion')) return false
      return true
    })
    .sort((a, b) => b.id.localeCompare(a.id))
}

/** Color de las unidades fresadas frente a las autorizadas: completa ('ok'), de más ('bad') o en curso ('none'). */
export function millingTone(p: { valid: number; authorized: number }): 'ok' | 'bad' | 'none' {
  if (p.valid === p.authorized && p.authorized > 0) return 'ok'
  return p.valid > p.authorized ? 'bad' : 'none'
}
