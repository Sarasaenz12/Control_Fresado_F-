import { describe, expect, it } from 'vitest'
import { amountOptions, canPay, dueText, lacksReceipt, paymentBody, paymentDetail, paymentNotice, type BalanceApi, type PaymentApi } from './paymentsApi'

const balance = (over: Partial<BalanceApi> = {}): BalanceApi => ({
  paid: 0,
  due: 300000,
  toHalf: 150000,
  toReturn: 0,
  totalIsFinal: true,
  reported: false,
  ...over,
})
const order = (b: Partial<BalanceApi> = {}, over = {}) => ({ paymentStatus: 'PENDING' as const, balance: balance(b), cancellation: null, ...over })
const draft = { amount: '150.000', paidOn: '2026-12-26', method: 'TRANSFER' as const, reference: ' Nequi ' }

describe('avisos del pago', () => {
  it('dice cuánto falta para la mitad y calla cuando ya llegó', () => {
    expect(paymentNotice(order())).toBe('Falta abono: $150.000 para el 50 %.')
    expect(paymentNotice(order({ toHalf: 0 }))).toBeNull()
  })
  it('dice lo que hay que devolver', () => {
    expect(paymentNotice(order({ toReturn: 40000 }))).toContain('Saldo a favor del cliente: $40.000')
    expect(paymentNotice(order({ toReturn: 80000 }, { cancellation: {} }))).toContain('Por devolver al cliente: $80.000')
    expect(paymentNotice(order({}, { cancellation: {} }))).toBeNull()
  })
  it('pide anotar el pago que solo conoce el formulario', () => {
    expect(paymentNotice(order({ reported: true, toHalf: 0 }, { paymentStatus: 'PAID' }))).toContain('El formulario dice')
  })
})

describe('saldo', () => {
  it('es una cifra, o dice por qué no la hay', () => {
    expect(dueText(order())).toBe('$300.000')
    expect(dueText(order({ due: 0, totalIsFinal: false }))).toBe('Por definir')
    expect(dueText(order({ reported: true }, { paymentStatus: 'PAID' }))).toBe('Sin anotar')
  })
})

describe('valor del abono', () => {
  it('ofrece la mitad, el saldo y otro valor', () => {
    expect(amountOptions(balance()).map((o) => [o.label, o.amount])).toEqual([
      ['Pago del 50 %', 150000],
      ['Pago completo', 300000],
      ['Otro valor', null],
    ])
    expect(amountOptions(balance({ toHalf: 0, due: 150000 })).map((o) => o.value)).toEqual(['FULL', 'OTHER'])
  })
  it('sin el total definitivo no hay pago completo, pero se puede abonar', () => {
    expect(amountOptions(balance({ due: 0, toHalf: 0, totalIsFinal: false })).map((o) => o.value)).toEqual(['OTHER'])
    expect(canPay(order({ due: 0, totalIsFinal: false }))).toBe(true)
  })
  it('ni pagada ni cancelada recibe abonos', () => {
    expect(canPay(order({ due: 0 }))).toBe(false)
    expect(canPay(order({}, { cancellation: {} }))).toBe(false)
  })
})

describe('abono escrito', () => {
  it('lo deja listo para enviar', () => {
    expect(paymentBody(draft, balance(), '2026-12-26')).toEqual({
      ok: true,
      body: { amount: 150000, paidOn: '2026-12-26', method: 'TRANSFER', reference: 'Nequi' },
    })
    expect(paymentBody({ ...draft, amount: '999.999' }, balance({ totalIsFinal: false }), '2026-12-26').ok).toBe(true)
  })
  it('dice qué corregir', () => {
    expect(paymentBody({ amount: 'x', paidOn: '2026-12-27', method: 'OTHER', reference: ' ' }, balance(), '2026-12-26')).toEqual({
      ok: false,
      errors: { amount: 'Escribe el valor en pesos, sin centavos.', paidOn: 'No puede ser posterior a hoy.', reference: 'Escribe cómo pagó.' },
    })
    expect(paymentBody({ ...draft, amount: '300.001', paidOn: '' }, balance(), '2026-12-26')).toEqual({
      ok: false,
      errors: { amount: 'No puede ser mayor que el saldo: $300.000.', paidOn: 'Elige el día en que pagó.' },
    })
  })
})

describe('abono anotado', () => {
  const payment: PaymentApi = {
    id: 'a1',
    amount: 150000,
    paidOn: '2026-12-26',
    method: 'TRANSFER',
    reference: 'Nequi',
    createdBy: 'Leidy',
    createdAt: '2026-12-26T15:00:00.000Z',
    voided: null,
    receipt: null,
  }
  it('se lee completo', () => expect(paymentDetail(payment)).toMatch(/^Transferencia · .*2026 · Nequi$/))
  it('marca la transferencia sin comprobante', () => {
    expect(lacksReceipt(payment)).toBe(true)
    expect(lacksReceipt({ ...payment, method: 'CASH' })).toBe(false)
    expect(lacksReceipt({ ...payment, receipt: { name: 'a.pdf', mimeType: 'application/pdf' } })).toBe(false)
  })
})
