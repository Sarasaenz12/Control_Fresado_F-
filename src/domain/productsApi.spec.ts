import { describe, expect, it } from 'vitest'
import {
  createBody,
  draftErrors,
  filterProducts,
  formatPrice,
  parsePrice,
  photoError,
  pendingChanges,
  priceHistory,
  priceLabel,
  starsLabel,
  productTitle,
  toDraft,
  type ProductApi,
  type ProductDraft,
} from './productsApi'

const text = { summary: '', description: '', note: null, facts: [] as string[], active: true }
const crown: ProductApi = {
  id: 'p1',
  category: 'CROWN',
  questions: 'CROWN',
  material: 'Zirconio',
  aestheticLevel: 4,
  hasPhoto: false,
  versions: {
    DOCTOR: { ...text, name: 'Corona en zirconio', facts: ['Alta resistencia', 'Un solo color'], price: 255000, quoteOnly: false },
    DENTAL_TECHNICIAN: { ...text, name: 'Corona base*', price: null, quoteOnly: true },
    PUBLIC: null,
  },
}
const draftWith = (doctor: Partial<ProductDraft['versions']['DOCTOR']>): ProductDraft => {
  const d = toDraft(crown)
  return { ...d, versions: { ...d.versions, DOCTOR: { ...d.versions.DOCTOR, ...doctor } } }
}

describe('precios', () => {
  it('muestra los pesos con puntos y lo que no tiene precio como «A cotizar»', () => {
    expect(formatPrice(255000)).toBe('$255.000')
    expect(formatPrice(1250000)).toBe('$1.250.000')
    expect(priceLabel(crown.versions.DOCTOR)).toBe('$255.000')
    expect(priceLabel(crown.versions.DENTAL_TECHNICIAN)).toBe('A cotizar')
    expect(priceLabel(null)).toBe('—')
  })

  it('lee el precio como se escribe a mano y rechaza lo ambiguo', () => {
    expect(['255000', '255.000', '$ 255.000', ' 1.250.000 '].map(parsePrice)).toEqual([255000, 255000, 255000, 1250000])
    expect(['', '0', '255,50', '255.00', '-5', 'abc'].map(parsePrice)).toEqual([null, null, null, null, null, null])
  })
})

describe('borrador de la ficha', () => {
  it('se llena con el producto; una versión que no existe queda apagada', () => {
    const d = toDraft(crown)
    expect(d.versions.DOCTOR).toMatchObject({
      active: true,
      name: 'Corona en zirconio',
      facts: 'Alta resistencia\nUn solo color',
      price: '255.000',
      quoteOnly: false,
    })
    expect(d.versions.DENTAL_TECHNICIAN).toMatchObject({ price: '', quoteOnly: true })
    expect(d.versions.PUBLIC.active).toBe(false)
    expect(draftErrors(d, crown)).toEqual({})
  })

  it('un producto nuevo empieza sin versiones encendidas y pide al menos una', () => {
    expect(draftErrors(toDraft(null), null)).toEqual({ form: 'Enciende al menos una versión: doctor, técnico o pública.' })
  })

  it('exige nombre, y precio o «A cotizar» a propósito', () => {
    expect(draftErrors(draftWith({ name: '  ', price: '' }), crown)).toEqual({
      'DOCTOR.name': 'Escribe el nombre.',
      'DOCTOR.price': 'Escribe el precio en pesos, sin centavos, o marca «A cotizar».',
    })
    expect(draftErrors(draftWith({ price: '', quoteOnly: true }), crown)).toEqual({})
  })

  it('avisa los textos más largos de lo que acepta el servidor', () => {
    expect(draftErrors(draftWith({ name: 'x'.repeat(121), facts: 'x'.repeat(81) }), crown)).toEqual({
      'DOCTOR.name': 'Máximo 120 caracteres.',
      'DOCTOR.facts': 'Máximo 8 detalles de 80 caracteres cada uno.',
    })
  })

  it('una versión que nunca existió y sigue apagada no se valida ni se envía', () => {
    const d = toDraft(crown)
    d.versions.PUBLIC.name = 'a medias'
    expect(draftErrors(d, crown)).toEqual({})
    expect(pendingChanges(d, crown)).toEqual({ product: null, versions: [] })
  })
})

describe('qué se guarda', () => {
  it('sin cambios, nada', () => {
    expect(pendingChanges(toDraft(crown), crown)).toEqual({ product: null, versions: [] })
  })

  it('solo lo que cambió: el precio del doctor no toca al técnico', () => {
    const { product, versions } = pendingChanges(draftWith({ price: '270.000', facts: ' Uno \n\nDos' }), crown)
    expect(product).toBeNull()
    expect(versions).toEqual([
      {
        audience: 'DOCTOR',
        body: { name: 'Corona en zirconio', summary: '', description: '', note: null, facts: ['Uno', 'Dos'], active: true, price: 270000 },
      },
    ])
  })

  it('apagar una versión la envía apagada, con su precio', () => {
    expect(pendingChanges(draftWith({ active: false }), crown).versions).toMatchObject([{ audience: 'DOCTOR', body: { active: false, price: 255000 } }])
  })

  it('la categoría y el material van aparte; un material vacío es «sin material»', () => {
    expect(pendingChanges({ ...toDraft(crown), category: 'VENEER', material: ' ' }, crown).product).toEqual({
      category: 'VENEER',
      questions: 'CROWN',
      material: null,
      aestheticLevel: 4,
    })
  })

  it('al crear envía solo las versiones encendidas, y la pública sin precio', () => {
    const d = toDraft(null)
    d.versions.PUBLIC = { ...d.versions.PUBLIC, active: true, name: 'Corona', price: '1000' }
    d.versions.DOCTOR = { ...d.versions.DOCTOR, active: true, name: 'Corona', quoteOnly: true }
    expect(createBody(d)).toEqual({
      category: 'CROWN',
      questions: 'CROWN',
      material: null,
      aestheticLevel: null,
      versions: {
        DOCTOR: { name: 'Corona', summary: '', description: '', note: null, facts: [], active: true, price: null },
        PUBLIC: { name: 'Corona', summary: '', description: '', note: null, facts: [], active: true },
      },
    })
  })
})

describe('estrellas', () => {
  it('se leen como estrellas; sin nivel no hay nada que mostrar', () => {
    expect([starsLabel(4), starsLabel(null)]).toEqual(['★★★★', ''])
  })

  it('cambiar o quitar el nivel se guarda con los datos comunes', () => {
    expect(pendingChanges({ ...toDraft(crown), aestheticLevel: '5' }, crown).product).toMatchObject({ aestheticLevel: 5 })
    expect(pendingChanges({ ...toDraft(crown), questions: 'TOOTH' }, crown).product).toMatchObject({ questions: 'TOOTH' })
    expect(pendingChanges({ ...toDraft(crown), aestheticLevel: '' }, crown).product).toMatchObject({ aestheticLevel: null })
  })
})

describe('lista', () => {
  const veneer: ProductApi = {
    ...crown,
    id: 'p2',
    category: 'VENEER',
    versions: { DOCTOR: null, DENTAL_TECHNICIAN: null, PUBLIC: { ...text, name: 'Carilla estética' } },
  }

  it('el título es el nombre de la primera versión que exista', () => {
    expect([crown, veneer].map(productTitle)).toEqual(['Corona en zirconio', 'Carilla estética'])
  })

  it('busca en los nombres de todas las versiones y el material, sin tildes, y filtra por categoría', () => {
    const ids = (q: string, category = '') => filterProducts([crown, veneer], q, category).map((p) => p.id)
    expect(ids('ESTETICA')).toEqual(['p2'])
    expect(ids('base')).toEqual(['p1'])
    expect(ids('', 'VENEER')).toEqual(['p2'])
    expect(ids('')).toEqual(['p1', 'p2'])
  })
})

describe('historial de precios', () => {
  it('dice de quién es el precio, el antes y el después; el primero es el inicial', () => {
    const e = (before: number | null | undefined, after: number | null) => ({
      id: String(after),
      occurredAt: '2026-12-22T15:00:00Z',
      actorName: 'Camila',
      before: before === undefined ? null : { audience: 'DOCTOR', price: before },
      after: { audience: 'DOCTOR', price: after },
    })
    expect(priceHistory([e(255000, null), e(undefined, 255000)]).map((h) => [h.audience, h.before, h.after])).toEqual([
      ['Doctor', '$255.000', 'A cotizar'],
      ['Doctor', null, '$255.000'],
    ])
  })
})

describe('foto', () => {
  it('acepta PNG y JPG de hasta 5 MB', () => {
    expect(photoError({ type: 'image/png', size: 10 })).toBeNull()
    expect(photoError({ type: 'application/pdf', size: 10 })).toBe('Solo se aceptan fotos PNG o JPG.')
    expect(photoError({ type: 'image/jpeg', size: 6 * 1024 * 1024 })).toMatch(/máximo es 5 MB/)
    expect(photoError({ type: 'image/jpeg', size: 0 })).toBe('El archivo está vacío.')
  })
})
