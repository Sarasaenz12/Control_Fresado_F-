import { describe, expect, it } from 'vitest'
import { EMPTY_CART, newLine, orderLines, type Cart } from './cart'
import { EMPTY_DETAILS } from './details'
import type { CatalogProduct, ProductQuestions } from './products'
import { EMPTY_ANSWERS, extrasOf } from './questions'
import { itemsOf, orderBody } from './sendOrder'

const product = (id: string, questions: ProductQuestions, price: number | null, material: string | null = null): CatalogProduct => ({
  id,
  questions,
  category: 'CROWN',
  name: id,
  material,
  aestheticLevel: null,
  hasPhoto: false,
  summary: '',
  description: '',
  note: null,
  facts: [],
  price,
})
const crown = product('Corona', 'CROWN', 255000, 'Zirconia')
const products = [crown, product('Apoyo', 'SUPPORT', 70000, 'Zirconia'), product('Toma', 'COLOR_SERVICE', 95000), product('Chroma', 'ABUTMENT_COLOR', null)]
const extras = extrasOf(products)

describe('lo que se envía de un procedimiento', () => {
  it('los apoyos y la toma de color van aparte, cada uno con lo suyo', () => {
    const answers = {
      ...EMPTY_ANSWERS,
      teeth: [11, 12],
      mounting: 'BOTH' as const,
      implantTeeth: [12],
      supports: 'YES' as const,
      supportQuantity: 3,
      supportTeeth: [14, 15],
      guide: 'NONE' as const,
      wantsColorService: true,
    }
    expect(itemsOf(crown, answers, extras)).toEqual([
      {
        productId: 'Corona',
        teeth: [11, 12],
        quantity: 2,
        color: null,
        answers: { mounting: 'BOTH', implantTeeth: [12], colorPending: 'VANTIA' },
        price: 255000,
      },
      { productId: 'Apoyo', teeth: [14, 15], quantity: 3, color: null, answers: { notes: 'Para: Corona' }, price: 70000 },
      { productId: 'Toma', teeth: [], quantity: 1, color: null, answers: { notes: 'Para: Corona' }, price: 95000 },
    ])
  })

  it('lo que espera el diseño va sin dientes, sin precio y dicho', () => {
    const answers = { ...EMPTY_ANSWERS, teeth: [11], supports: 'DESIGN' as const }
    expect(itemsOf(crown, answers, extras)[1]).toEqual({
      productId: 'Apoyo',
      teeth: [],
      quantity: 1,
      color: null,
      answers: { notes: 'Para: Corona', waitsForDesign: true },
      price: null,
    })
  })

  it('un abutment de dos colores va una vez por color', () => {
    const answers = { ...EMPTY_ANSWERS, teeth: [11, 12], colorCount: 'TWO' as const, anodizing: '17 · Cian', secondAnodizing: 'Oro' }
    expect(itemsOf(products[3]!, answers, extras)).toEqual([
      { productId: 'Chroma', teeth: [11, 12], quantity: 4, color: null, answers: { anodizing: '17 · Cian', secondAnodizing: 'Oro' }, price: null },
    ])
  })

  it('si unos abutments van de un color y otros de dos, llegan como dos trabajos', () => {
    const answers = {
      ...EMPTY_ANSWERS,
      teeth: [11, 12],
      colorCount: 'MIXED' as const,
      bicolorTeeth: [12],
      anodizing: 'Cian',
      bicolorAnodizing: 'Oro',
      secondAnodizing: 'Moca',
    }
    expect(itemsOf(products[3]!, answers, extras)).toEqual([
      { productId: 'Chroma', teeth: [11], quantity: 1, color: null, answers: { anodizing: 'Cian' }, price: null },
      { productId: 'Chroma', teeth: [12], quantity: 2, color: null, answers: { anodizing: 'Oro', secondAnodizing: 'Moca' }, price: null },
    ])
  })
})

describe('el pedido completo', () => {
  const cart: Cart = {
    ...EMPTY_CART,
    lines: [newLine('1', 'Corona'), newLine('2', 'ya no existe')],
    details: { ...EMPTY_DETAILS, patientName: ' Paciente Demo ', patientId: '123', patientConsent: true, priority: 'NORMAL', paymentMethod: 'CASH' },
  }
  const body = (over: Partial<Cart>) => orderBody({ ...cart, ...over }, orderLines(cart, products), products, 'k1')

  it('lo que ya no está en su catálogo no va, ni la identificación si ya no hace falta', () => {
    expect(body({})).toMatchObject({ requestKey: 'k1', items: [{ productId: 'Corona' }], patient: { name: 'Paciente Demo', identification: null } })
  })

  it('el laboratorio sabe si espera el modelo físico', () => {
    expect(body({ caseMethod: 'PHYSICAL' }).pendingCase).toBe('MODEL')
    expect(body({ caseMethod: 'BOTH', scanUse: 'DESIGN' })).toMatchObject({ pendingCase: 'MODEL', scanUse: null })
    expect(body({ caseMethod: 'DIGITAL', scanUse: 'MILLING' })).toMatchObject({ pendingCase: null, scanUse: 'MILLING' })
  })
})
