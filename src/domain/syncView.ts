// ===== Pantalla de integraciones: errores abiertos, cambios en espera y estado de cada conexión (puros) =====
import type { AppState, RemoteEvent } from '../models/types'

/** Errores sin resolver cuyo cambio sigue en espera en la fuente externa. */
export const openSyncErrors = (s: AppState) => s.syncRuns.flatMap((r) => r.errors.filter((e) => !e.resolved && s.remote.some((x) => x.id === e.eventId)))

const PAYMENT_NOTE = { pendiente: 'pago pendiente: no se crea aún', parcial: 'parcialmente pagada', pagada: 'pagada' } as const

/** Descripción de un cambio en espera en Google Sheets. */
export function remoteEventLabel(e: RemoteEvent): string {
  switch (e.kind) {
    case 'nueva_orden':
      return `Nueva orden ${e.order.id} (${PAYMENT_NOTE[e.order.payment]})`
    case 'pago':
      return `Cambio de pago en ${e.orderId} → ${e.payment}`
    case 'cotizacion':
      return `Cotización aceptada en ${e.orderId}: ${e.authorized} u.`
    case 'autorizacion_ambigua':
      return `Respuesta de cotización ambigua en ${e.orderId}`
    default:
      return `Fila repetida de la orden ${e.orderId}`
  }
}

/** Estado visible de una conexión según si está activada y si hay conexión. */
export function connectionState(on: boolean, offline: boolean): { tone: 'mute' | 'ok' | 'warn'; label: string } {
  if (!on) return { tone: 'mute', label: 'Desconectado' }
  return offline ? { tone: 'warn', label: 'Sin conexión' } : { tone: 'ok', label: 'Conectado (simulado)' }
}
