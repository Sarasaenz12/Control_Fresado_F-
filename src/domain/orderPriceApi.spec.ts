import { describe, expect, it } from 'vitest'
import { discountBody, pricingNotice, unitsValue, workPriceText, estimateOrder, estimateWork, priceListOf } from './orderPriceApi'

const price = { status: 'PRICED' as const, units: 3, unitPrice: 100000, amount: 300000 }
const pricing = { subtotal: 300000, prime: 0, discount: null, total: 300000, toQuote: 0, unpriced: 0 }

describe('workPriceText', () => {
  it('muestra la cuenta, y dice cuando no hay valor', () => {
    expect(workPriceText(price)).toBe('3 × $100.000 = $300.000')
    expect(workPriceText({ ...price, status: 'TO_QUOTE', unitPrice: null, amount: null })).toBe('A cotizar')
    expect(workPriceText({ ...price, status: 'NO_PRICE', unitPrice: null, amount: null })).toBe('Sin precio')
  })
})

describe('pricingNotice', () => {
  it('avisa cuando el total todavía no es el definitivo', () => {
    expect(pricingNotice(pricing)).toBeNull()
    expect(pricingNotice({ ...pricing, toQuote: 1 })).toBe('1 trabajo espera cotización y no está sumado: el total puede cambiar.')
    expect(pricingNotice({ ...pricing, toQuote: 2, unpriced: 1 })).toBe(
      '2 trabajos esperan cotización y no están sumados: el total puede cambiar. 1 trabajo no tiene precio y no está sumado.',
    )
  })
})

describe('unitsValue', () => {
  it.each([
    ['4', 4],
    [' 12 ', 12],
    ['0', null],
    ['1000', null],
    ['1.5', null],
    ['', null],
  ])('%j → %j', (raw, expected) => expect(unitsValue(raw)).toBe(expected))
})

describe('discountBody', () => {
  it('lee el valor en pesos y el motivo', () => {
    expect(discountBody('30.000', ' Demora ', pricing)).toEqual({ ok: true, body: { amount: 30000, reason: 'Demora' } })
  })
  it('explica qué falta', () => {
    expect(discountBody('', '', pricing)).toEqual({
      ok: false,
      errors: { amount: 'Escribe el valor en pesos, sin centavos.', reason: 'Escribe de 3 a 200 caracteres.' },
    })
    expect(discountBody('300.001', 'Demora', pricing)).toEqual({ ok: false, errors: { amount: 'No puede ser mayor que $300.000.' } })
  })
})

describe('precio mientras se escribe la orden', () => {
  const catalog = [{ id: 'p1', name: 'Corona', material: null, price: 100000, questions: 'CROWN' as const, summary: '' }]
  const draft = { workType: 'Corona', pieces: '2', teeth: '', color: '', answers: {} }
  it('cobra por diente distinto y, si no los dice, por pieza', () => {
    expect(estimateWork({ ...draft, teeth: '11,12,12,13' }, catalog)).toMatchObject({ units: 3, amount: 300000 })
    expect(estimateWork(draft, catalog)).toMatchObject({ status: 'PRICED', units: 2, amount: 200000 })
  })
  it('lo que no está en el catálogo se cotiza, y sin datos no hay cuenta', () => {
    expect(estimateWork({ ...draft, workType: 'Placa' }, catalog)).toMatchObject({ status: 'TO_QUOTE', amount: null })
    expect(estimateWork({ ...draft, workType: ' ' }, catalog)).toBeNull()
    expect(estimateWork({ ...draft, pieces: 'x' }, catalog)).toBeNull()
  })
  it('suma los trabajos y el recargo Prime', () => {
    const works = [estimateWork(draft, catalog), estimateWork({ ...draft, workType: 'Placa' }, catalog), null]
    expect(estimateOrder(works, 'PRIME')).toMatchObject({ subtotal: 200000, prime: 60000, total: 260000, toQuote: 1 })
    expect(estimateOrder(works, 'NORMAL').total).toBe(200000)
  })
  it('la lista es la del cliente o la de la letra del número', () => {
    expect(priceListOf('D001', 'DENTAL_TECHNICIAN')).toBe('DENTAL_TECHNICIAN')
    expect(priceListOf('D001')).toBe('DOCTOR')
    expect(priceListOf('T001')).toBe('DENTAL_TECHNICIAN')
    expect(priceListOf('00026')).toBeUndefined()
  })
})
