import { describe, expect, it } from 'vitest'
import {
  asksScanUse,
  cartFor,
  cartTotal,
  caseMethods,
  caseProblem,
  EMPTY_CART,
  lineToRemove,
  newLine,
  nextStep,
  orderLines,
  stepAfter,
  type Cart,
  type CartLine,
} from './cart'
import { EMPTY_DETAILS, type OrderDetails } from './details'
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
const products = [
  product('modelo', 'QUANTITY', 50000),
  product('abutment', 'ABUTMENT', null),
  product('escaner', 'MODEL_SCAN', 40000),
  product('paciente', 'PATIENT_SCAN', 90000),
]
const line = (id: string, over: Partial<CartLine> = {}): CartLine => ({ ...newLine(id, id), ...over })
/** El paciente ya se dijo: es lo primero. */
const patient: OrderDetails = { ...EMPTY_DETAILS, patientName: 'Paciente Demo', patientConsent: true }
const cart = (...lines: CartLine[]): Cart => ({ ...EMPTY_CART, details: patient, lines })
const details: OrderDetails = { ...patient, priority: 'NORMAL', paymentMethod: 'CASH' }
const step = (c: Cart) => nextStep(c, orderLines(c, products), false)

describe('quitar uno desde el producto', () => {
  it('sale el último sin responder; si no hay, el último', () => {
    const [first, second, third] = [true, false, true].map((reviewed, i) => ({ ...newLine(String(i), 'modelo'), reviewed }))
    expect(lineToRemove([first!, second!, third!], 'modelo')).toBe(second)
    expect(lineToRemove([first!, third!], 'modelo')).toBe(third)
    expect(lineToRemove([first!], 'abutment')).toBeUndefined()
  })
})

describe('en qué va el pedido', () => {
  it('lo primero es el paciente; para el escaneo, con su identificación', () => {
    expect(step({ ...cart(line('modelo')), details: EMPTY_DETAILS })).toEqual({ page: 'patient' })
    expect(step(cart(line('paciente')))).toEqual({ page: 'patient' })
    expect(step({ ...cart(line('paciente')), details: { ...patient, patientId: '123' } })).toEqual({ page: 'procedure', lineId: 'paciente' })
  })

  it('luego pregunta procedimiento por procedimiento, luego los archivos, los últimos datos y al final el resumen', () => {
    expect(step(cart(line('modelo'), line('abutment')))).toEqual({ page: 'procedure', lineId: 'modelo' })
    const answered = cart(line('modelo', { reviewed: true }), line('abutment'))
    expect(step(answered)).toEqual({ page: 'procedure', lineId: 'abutment' })
    const done = cart(line('modelo', { reviewed: true }))
    expect(step(done)).toEqual({ page: 'case' })
    expect(step({ ...done, caseMethod: 'PHYSICAL' })).toEqual({ page: 'details' })
    expect(step({ ...done, caseMethod: 'PHYSICAL', details })).toEqual({ page: 'summary' })
  })

  it('«Continuar» va en orden, también por lo ya respondido; con todo listo vuelve al resumen', () => {
    const c = cart(line('modelo', { reviewed: true }), line('viejo'), line('abutment'))
    const after = (page: Parameters<typeof stepAfter>[0], over: Partial<Cart> = {}) =>
      stepAfter(page, { ...c, ...over }, orderLines({ ...c, ...over }, products), false)
    expect(after({ page: 'patient' })).toEqual({ page: 'procedure', lineId: 'modelo' })
    expect(after({ page: 'procedure', lineId: 'modelo' })).toEqual({ page: 'procedure', lineId: 'abutment' })
    expect(after({ page: 'procedure', lineId: 'abutment' })).toEqual({ page: 'case' })
    expect(after({ page: 'case' })).toEqual({ page: 'details' })
    expect(after({ page: 'details' })).toEqual({ page: 'summary' })
    const all: Partial<Cart> = { lines: [line('modelo', { reviewed: true })], caseMethod: 'PHYSICAL', details }
    expect(after({ page: 'patient' }, all)).toEqual({ page: 'summary' })
  })

  it('los STL no se dejan para después; solo un servicio que no parte de un caso puede ir sin nada', () => {
    const crown = { ...product('corona', 'CROWN', 90000), category: 'CROWN' as const }
    const of = (...ids: string[]) => orderLines(cart(...ids.map((id) => line(id))), [...products, crown])
    const by = (caseMethod: Cart['caseMethod'], scanUse: Cart['scanUse'] = 'DESIGN') => ({ caseMethod, scanUse })
    expect(caseProblem(by('DIGITAL'), of('corona'), false)).toBe('SCANS')
    expect(caseProblem(by('DIGITAL', null), of('corona'), true)).toBe('USE')
    expect(caseProblem(by('BOTH', null), of('corona'), false)).toBe('SCANS')
    expect(caseProblem(by('BOTH', null), of('corona'), true)).toBeNull()
    expect(caseProblem(by('DIGITAL'), of('corona'), true)).toBeNull()
    expect(caseProblem(by('PHYSICAL'), of('corona'), false)).toBeNull()
    expect([caseProblem(by(null), of('corona'), true), caseProblem(by('NONE'), of('modelo', 'corona'), true)]).toEqual(['METHOD', 'METHOD'])
    expect(caseProblem(by('NONE'), of('modelo'), false)).toBeNull()
    expect(caseProblem(by(null), of('escaner'), false)).toBeNull()
  })

  it('lo que se imprime y la información del implante dicen cómo tiene que llegar el caso', () => {
    const more = [
      ...products,
      { ...product('corona', 'CROWN', 90000), category: 'CROWN' as const },
      { ...product('impreso', 'MODEL_PRINT', 50000), category: 'DIAGNOSTIC' as const },
      { ...product('impresion', 'IMPRESSION_MODELS', 70000), category: 'DIAGNOSTIC' as const },
    ]
    const abutment = (implantInfo: 'DIGITAL' | 'ANALOG' | null) => {
      const l = line('abutment')
      return { ...l, answers: { ...l.answers, implantInfo } }
    }
    const methods = (...lines: CartLine[]) => caseMethods(orderLines(cart(...lines), more))
    expect(methods(line('modelo'), line('escaner'))).toEqual(['DIGITAL', 'PHYSICAL', 'BOTH', 'NONE'])
    expect(methods(line('corona'))).toEqual(['DIGITAL', 'PHYSICAL', 'BOTH'])
    expect(methods(abutment(null))).not.toContain('NONE')
    expect(methods(line('impreso'))).toEqual(['DIGITAL', 'BOTH'])
    expect(methods(abutment('ANALOG'))).toEqual(['PHYSICAL', 'BOTH'])
    expect(methods(abutment('ANALOG'), line('impreso'))).toEqual(['BOTH'])
    // La impresión física llega aparte: ni STL ni modelo.
    const impression = orderLines(cart(line('impresion')), more)
    expect(caseProblem({ caseMethod: null, scanUse: null }, impression, false)).toBeNull()
    // Eligió modelo físico y después pidió algo que se imprime desde un STL.
    expect(caseProblem({ caseMethod: 'PHYSICAL', scanUse: null }, orderLines(cart(line('impreso')), more), false)).toBe('METHOD')
    // Un servicio no se fresa: no se pregunta para qué son sus STL.
    expect(asksScanUse({ caseMethod: 'DIGITAL' }, orderLines(cart(line('impreso')), more))).toBe(false)
    expect(asksScanUse({ caseMethod: 'DIGITAL' }, orderLines(cart(line('impreso'), line('corona')), more))).toBe(true)
  })

  it('un pedido solo de escáner no pide archivos', () => {
    expect(step(cart(line('escaner', { reviewed: true })))).toEqual({ page: 'details' })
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
    expect(cartTotal(orderLines(c, products), products)).toEqual({ total: 100000, prime: 0, toQuote: false })
    const quoted = cart(line('modelo'), line('abutment'))
    expect(cartTotal(orderLines(quoted, products), products)).toEqual({ total: 50000, prime: 0, toQuote: true })
  })

  it('Prime suma el 30 % de los trabajos', () => {
    const c = cart(line('modelo'))
    expect(cartTotal(orderLines(c, products), products, 'PRIME')).toMatchObject({ prime: 15000, total: 65000 })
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
