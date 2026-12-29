import { expect, it } from 'vitest'
import { canSendReceipt, receiptProblem, receiptStatus } from './receipts'

it('acepta una foto o un PDF de hasta 5 MB', () => {
  expect(receiptProblem({ name: 'pago.PDF', size: 10 })).toBeNull()
  expect(receiptProblem({ name: 'pago.heic', size: 10 })).toMatch(/aceptamos PDF o foto/)
  expect(receiptProblem({ name: 'pago.png', size: 0 })).toMatch(/vacío/)
  expect(receiptProblem({ name: 'pago.jpg', size: 6 * 1024 * 1024 })).toMatch(/pesa 6,0 MB; el máximo es 5 MB/)
})

it('solo mientras deba algo y no esté cancelada', () => {
  expect(canSendReceipt({ cancellation: null, paymentStatus: 'PARTIAL' })).toBe(true)
  expect(canSendReceipt({ cancellation: null, paymentStatus: 'PAID' })).toBe(false)
  expect(canSendReceipt({ cancellation: { at: '', reason: 'No va' }, paymentStatus: 'PENDING' })).toBe(false)
})

it('dice si lo están revisando o por qué no sirvió', () => {
  const receipt = { id: 'r1', name: 'pago.png', sentAt: '2026-12-29T15:00:00.000Z', rejection: null }
  expect(receiptStatus(receipt)).toBe('Enviado el 29/12/2026. VANTIA lo está revisando.')
  expect(receiptStatus({ ...receipt, rejection: 'No se lee' })).toBe('No lo pudimos usar: No se lee')
})
