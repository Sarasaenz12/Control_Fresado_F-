import { describe, expect, it } from 'vitest'
import { debtLabel, fileLabel, instantDay, orderStatus, workPrice, workStatus, type MyOrderSummary } from './myOrders'

const order: MyOrderSummary = {
  id: 'o1',
  number: 'D001',
  receivedAt: '2026-12-28T15:00:00.000Z',
  dueDate: '2026-12-31',
  priority: 'NORMAL',
  state: 'RECEIVED',
  patientName: null,
  missingInfo: null,
  cancellation: null,
  total: 200000,
  totalIsFinal: true,
  paymentStatus: 'PENDING',
  due: 200000,
  hasQuoteToAnswer: false,
}
const cancellation = { at: order.receivedAt, reason: 'La pidió el doctor' }

describe('mis pedidos', () => {
  it('dice en qué va la orden', () => {
    expect(orderStatus({ cancellation: null, state: 'IN_PRODUCTION' })).toBe('En producción')
    expect(orderStatus({ cancellation, state: 'READY' })).toBe('Cancelada')
    expect(orderStatus({ cancellation: null, state: null })).toBe('No se hace')
  })

  it('dice lo que debe, sin inventar lo que no se sabe', () => {
    expect(debtLabel(order)).toBe('Debes 200.000 COP')
    expect(debtLabel({ ...order, paymentStatus: 'PAID', due: 0 })).toBe('Pagado')
    expect(debtLabel({ ...order, paymentStatus: 'PARTIAL', due: null })).toBe('Pagaste una parte')
    expect(debtLabel({ ...order, total: 0, due: 0, totalIsFinal: false })).toBe('Precio por confirmar')
    expect(debtLabel({ ...order, due: 0, paymentStatus: 'PARTIAL', totalIsFinal: false })).toBe('Sin saldo por ahora')
    expect(debtLabel({ ...order, cancellation })).toBe('')
  })

  it('dice el precio de cada trabajo', () => {
    expect(workPrice({ rejected: false, amount: 200000, units: 2 })).toBe('2 × 100.000 COP = 200.000 COP')
    expect(workPrice({ rejected: false, amount: 90000, units: 1 })).toBe('90.000 COP')
    expect(workPrice({ rejected: false, amount: null, units: 1 })).toBe('Precio por confirmar')
    expect(workPrice({ rejected: true, amount: 90000, units: 1 })).toBe('No se cobra')
    expect(workStatus({ rejected: true, state: 'READY' })).toBe('No se hace')
    expect(workStatus({ rejected: false, state: 'READY' })).toBe('Lista')
  })

  it('el día es el de Colombia', () => {
    expect(instantDay('2026-12-29T03:00:00.000Z')).toBe('28/12/2026')
  })

  it('un archivo del formulario no trae nombre', () => {
    expect(fileLabel({ id: 'a', position: 2, name: null })).toBe('Archivo 2 del formulario')
    expect(fileLabel({ id: 'a', position: 2, name: 'boca.stl' })).toBe('boca.stl')
  })
})
