import { describe, expect, it } from 'vitest'
import { cartFor, cartTotal, EMPTY_CART, newLine, nextStep, orderLines, type Cart, type CartLine } from './cart'
import type { CatalogProduct, ProductQuestions } from './products'

const product = (id: string, questions: ProductQuestions, price: number | null): CatalogProduct => ({
  id,
  questions,
  category: 'SERVICE',
  name: id,
  material: null,
  aestheticLevel: null,
  hasPhoto: false,
  summary: '',
  description: '',
  note: null,
  facts: [],
  price,
})
const products = [product('modelo', 'QUANTITY', 50000), product('abutment', 'ABUTMENT', null), product('escaner', 'MODEL_SCAN', 40000)]
const line = (id: string, over: Partial<CartLine> = {}): CartLine => ({ ...newLine(id, id), ...over })
const cart = (...lines: CartLine[]): Cart => ({ ...EMPTY_CART, lines })
const step = (c: Cart) => nextStep(c, orderLines(c, products))

describe('en qué va el pedido', () => {
  it('pregunta procedimiento por procedimiento, luego los archivos y al final el resumen', () => {
    expect(step(cart(line('modelo'), line('abutment')))).toEqual({ page: 'procedure', lineId: 'modelo' })
    const answered = cart(line('modelo', { reviewed: true }), line('abutment'))
    expect(step(answered)).toEqual({ page: 'procedure', lineId: 'abutment' })
    const done = cart(line('modelo', { reviewed: true }))
    expect(step(done)).toEqual({ page: 'case' })
    expect(step({ ...done, caseMethod: 'PHYSICAL' })).toEqual({ page: 'summary' })
  })

  it('un pedido solo de escáner no pide archivos', () => {
    expect(step(cart(line('escaner', { reviewed: true })))).toEqual({ page: 'summary' })
  })

  it('lo que ya no está en su catálogo no detiene lo demás ni suma', () => {
    const c = cart(line('viejo'), line('modelo', { reviewed: true }))
    expect(orderLines(c, products)[0]).toMatchObject({ product: null, ready: false })
    expect(step(c)).toEqual({ page: 'case' })
    expect(cartTotal(orderLines(c, products), products).total).toBe(50000)
  })
})

describe('el total', () => {
  it('suma lo que tiene precio y avisa si algo queda a cotizar', () => {
    const two = line('modelo')
    const c = cart({ ...two, answers: { ...two.answers, quantity: 2 } })
    expect(cartTotal(orderLines(c, products), products)).toEqual({ total: 100000, toQuote: false })
    const quoted = cart(line('modelo'), line('abutment'))
    expect(cartTotal(orderLines(quoted, products), products)).toEqual({ total: 50000, toQuote: true })
  })
})

describe('de quién es el carrito', () => {
  it('al entrar conserva lo que llevaba; el de otra persona no se mezcla', () => {
    const anonymous = cart(line('modelo'))
    const mine = cartFor(anonymous, 'yo@prueba.test')
    expect(mine.lines).toHaveLength(1)
    expect(cartFor(mine, 'yo@prueba.test').lines).toHaveLength(1)
    expect(cartFor(mine, 'otra@prueba.test')).toEqual({ ...EMPTY_CART, owner: 'otra@prueba.test' })
    expect(cartFor(mine, null)).toEqual(EMPTY_CART)
  })
})
