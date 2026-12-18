import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import type { Order, SyncRun } from '../models/types'
import { connectionState, openSyncErrors, remoteEventLabel } from './syncView'

describe('openSyncErrors', () => {
  it('solo errores sin resolver cuyo cambio sigue en espera', () => {
    const s = buildSeed()
    const run = (errors: SyncRun['errors']): SyncRun => ({ id: 'R', at: '', newOrders: [], updated: [], documents: 0, review: 0, errors, manual: true })
    const pending = s.remote[0].id
    s.syncRuns = [
      run([
        { id: 'E1', message: 'a', eventId: pending },
        { id: 'E2', message: 'b', eventId: pending, resolved: true },
        { id: 'E3', message: 'c', eventId: 'ya-aplicado' },
      ]),
    ]
    expect(openSyncErrors(s).map((e) => e.id)).toEqual(['E1'])
  })
})

describe('remoteEventLabel', () => {
  const order = (payment: Order['payment']) => ({ id: '00099', payment }) as Order
  it('describe cada tipo de cambio en espera', () => {
    expect(remoteEventLabel({ id: '1', kind: 'nueva_orden', order: order('pendiente') })).toBe('Nueva orden 00099 (pago pendiente: no se crea aún)')
    expect(remoteEventLabel({ id: '1', kind: 'nueva_orden', order: order('parcial') })).toBe('Nueva orden 00099 (parcialmente pagada)')
    expect(remoteEventLabel({ id: '1', kind: 'nueva_orden', order: order('pagada') })).toBe('Nueva orden 00099 (pagada)')
    expect(remoteEventLabel({ id: '1', kind: 'pago', orderId: '7', payment: 'pagada' })).toBe('Cambio de pago en 7 → pagada')
    expect(remoteEventLabel({ id: '1', kind: 'cotizacion', orderId: '7', lineId: 'L', authorized: 2 })).toBe('Cotización aceptada en 7: 2 u.')
    expect(remoteEventLabel({ id: '1', kind: 'autorizacion_ambigua', orderId: '7', text: '' })).toBe('Respuesta de cotización ambigua en 7')
    expect(remoteEventLabel({ id: '1', kind: 'repetida', orderId: '7' })).toBe('Fila repetida de la orden 7')
  })
})

describe('connectionState', () => {
  it('desconectada, conectada o sin conexión', () => {
    expect(connectionState(false, false)).toEqual({ tone: 'mute', label: 'Desconectado' })
    expect(connectionState(true, false)).toEqual({ tone: 'ok', label: 'Conectado (simulado)' })
    expect(connectionState(true, true)).toEqual({ tone: 'warn', label: 'Sin conexión' })
  })
})
