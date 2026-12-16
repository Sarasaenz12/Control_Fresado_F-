// ===== Marco de la app: menú activo, contadores, perfil, estado de conexión, avisos y búsqueda global (puros) =====
import type { AppState } from '../models/types'
import { referenceFull, restockList } from './inventory'

export type Connection = 'online' | 'offline' | 'syncing'
export type ConnectionState = 'online' | 'offline' | 'pending' | 'syncing'

/** La entrada del menú está activa en su ruta, sus subrutas y las pantallas que cuelgan de ella. */
export const isActive = (path: string, to: string) =>
  to === '/'
    ? path === '/' || path === ''
    : path.startsWith(to) ||
      (to === '/configuracion' && (path.startsWith('/integraciones') || path.startsWith('/importaciones'))) ||
      (to === '/reportes' && path.startsWith('/graficas'))

/** Contadores del menú: discrepancias abiertas y documentos de órdenes por revisar. */
export const navCounts = (s: AppState): Record<string, number> => ({
  '/discrepancias': s.discrepancies.filter((d) => d.status === 'abierta').length,
  '/ordenes': s.reviewDocs.filter((d) => d.status === 'pendiente').length,
})

/** Conflictos entre la información local y la remota que esperan revisión. */
export const openConflictCount = (s: AppState) => s.conflicts.filter((c) => c.status === 'abierto').length

/** Registros guardados en el dispositivo que esperan conexión. */
export const pendingSyncCount = (s: AppState) => s.records.filter((r) => r.pendingSync).length + s.reprocesses.filter((r) => r.pendingSync).length

/** Hasta dos iniciales del nombre. */
export const initials = (name: string) =>
  name
    .split(' ')
    .map((x) => x[0])
    .slice(0, 2)
    .join('')

/** Saludo según la hora del día. */
export const greeting = (hour: number) => (hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches')

/** Estado que muestra el indicador de conexión: sincronizando gana; sin conexión distingue si hay cambios pendientes. */
export function connectionState(connection: Connection, syncing: boolean, pending: number): ConnectionState {
  if (connection === 'syncing' || syncing) return 'syncing'
  if (connection === 'offline') return pending ? 'pending' : 'offline'
  return 'online'
}

/** Avisos de inventario: referencias por reponer y cuántas están agotadas. */
export function restockAlerts(s: AppState) {
  const list = restockList(s)
  return { list, out: list.filter((x) => x.state === 'agotado').length }
}

/** Búsqueda global (desde 2 letras): órdenes por número, paciente, cliente o disco usado; discos entregados por número o referencia; documentos por revisar. */
export function globalSearch(s: AppState, q: string) {
  const t = q.trim().toLowerCase()
  if (t.length < 2) return null
  const patient = (id: string) => s.patients.find((p) => p.id === id)?.name ?? id
  const client = (id?: string) => s.clients.find((c) => c.id === id)?.name ?? '—'
  const orders = s.orders
    .filter(
      (o) =>
        o.id.includes(t) ||
        patient(o.patient).toLowerCase().includes(t) ||
        client(o.client).toLowerCase().includes(t) ||
        s.records.some(
          (r) => r.orderId === o.id && (r.discId.toLowerCase().includes(t) || (s.discs.find((d) => d.id === r.discId)?.number ?? '').toLowerCase().includes(t)),
        ),
    )
    .slice(0, 6)
  const tt = t.replace(/(\d)\s*x\s*(\d)/g, '$1×$2').replace(/^#/, '')
  const discs = s.discs
    .filter(
      (d) =>
        d.status !== 'disponible' &&
        [(d.number ?? '').replace(/^#/, ''), d.number ?? '', d.reference ? referenceFull(s, d.reference) : ''].join(' ').toLowerCase().includes(tt),
    )
    .slice(0, 6)
  const docs = s.reviewDocs.filter((d) => d.status === 'pendiente' && d.fileName.toLowerCase().includes(t)).slice(0, 3)
  return { orders, discs, docs }
}
