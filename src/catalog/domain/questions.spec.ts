import { describe as group, expect, it } from 'vitest'
import type { CatalogProduct, ProductQuestions } from './products'
import { answersOf, chargesOf, describe, EMPTY_ANSWERS, extrasOf, findProblems, matchingSupport, type Answers } from './questions'

const product = (id: string, questions: ProductQuestions, price: number | null = 100000): CatalogProduct => ({
  id,
  questions,
  category: 'CROWN',
  name: `Producto ${id}`,
  material: null,
  aestheticLevel: null,
  hasPhoto: false,
  summary: '',
  description: '',
  note: null,
  facts: [],
  price,
})
const crown = { ...product('corona', 'CROWN', 255000), material: 'Zirconia' }
const support = { ...product('apoyo', 'SUPPORT', 70000), material: 'Zirconia' }
const colorService = product('toma', 'COLOR_SERVICE', 95000)
const extras = extrasOf([crown, support, colorService])
const withGum = extrasOf([crown, support, colorService, product('encia', 'GINGIVA', 55000)])
const answers = (over: Partial<Answers>): Answers => ({ ...EMPTY_ANSWERS, ...over })
const missing = (p: CatalogProduct, over: Partial<Answers> = {}, available = extras) => Object.keys(findProblems(p, answers(over), available))
const full = { teeth: [11, 21], mounting: 'TOOTH', supports: 'NO', guide: 'VITA_CLASSIC', shade: 'A2' } as const

group('qué se pregunta', () => {
  it('una corona: dientes, sobre qué va, apoyos y color', () => {
    expect(missing(crown)).toEqual(['teeth', 'mounting', 'supports', 'guide'])
    expect(missing(crown, { ...full, teeth: [11, 21] })).toEqual([])
  })

  it('una carilla no pregunta si va sobre implante', () => {
    expect(missing({ ...product('c', 'TOOTH'), material: 'Zirconia' })).toEqual(['teeth', 'supports', 'guide'])
  })

  it('los servicios preguntan solo lo suyo', () => {
    expect(missing(product('a', 'ANODIZING'))).toEqual(['anodizing'])
    expect(missing(product('e', 'PATIENT_SCAN'))).toEqual(['date'])
    expect(missing(product('q', 'QUANTITY'))).toEqual([])
    expect(missing(product('q', 'QUANTITY'), { quantity: null })).toEqual(['quantity'])
    expect(missing(product('q', 'MODEL_SCAN'), { quantity: 1.5 })).toEqual(['quantity'])
  })

  it('con «Ambas» hay que decir cuáles van sobre implante, y no pueden ser todas', () => {
    const both = { ...full, teeth: [11, 21], mounting: 'BOTH' as const }
    expect(missing(crown, both)).toEqual(['implantTeeth'])
    expect(missing(crown, { ...both, implantTeeth: [11, 21] })).toEqual(['implantTeeth'])
    expect(missing(crown, { ...both, implantTeeth: [11] })).toEqual([])
    // Un implante de un diente que ya quitó no cuenta.
    expect(missing(crown, { ...both, implantTeeth: [45] })).toEqual(['implantTeeth'])
  })

  it('con apoyos hay que decir cuántos y en qué dientes', () => {
    expect(missing(crown, { ...full, teeth: [11], supports: 'YES' })).toEqual(['supportQuantity', 'supportTeeth'])
    expect(missing(crown, { ...full, teeth: [11], supports: 'YES', supportQuantity: 1, supportTeeth: [12] })).toEqual([])
    // Dos apoyos pueden ir en un diente, pero no un apoyo en dos.
    expect(missing(crown, { ...full, teeth: [11], supports: 'YES', supportQuantity: 2, supportTeeth: [12] })).toEqual([])
    expect(missing(crown, { ...full, teeth: [11], supports: 'YES', supportQuantity: 1, supportTeeth: [12, 13] })).toEqual(['supportTeeth'])
  })

  it('la encía adicional: solo en coronas, y con Sí hay que decir en qué dientes', () => {
    expect(missing(crown, { ...full, teeth: [11] }, withGum)).toEqual(['gingiva'])
    expect(missing(crown, { ...full, teeth: [11], gingiva: 'YES' }, withGum)).toEqual(['gingivaTeeth'])
    for (const gingiva of ['NO', 'DESIGN'] as const) expect(missing(crown, { ...full, teeth: [11], gingiva }, withGum)).toEqual([])
    expect(missing(product('c', 'PER_TOOTH'), {}, withGum)).toEqual(['teeth', 'guide'])
  })

  it('un provisional elige entre sus colores, o dice que no está seguro', () => {
    const provisional = { ...product('p', 'PROVISIONAL'), material: 'PMMA' }
    expect(missing(provisional, { teeth: [11] })).toEqual(['shade'])
    expect(missing(provisional, { teeth: [11], guide: 'VITA_CLASSIC', shade: 'A1' })).toEqual([])
    // No se le ofrece la toma de color: VANTIA lo confirma.
    expect(missing(provisional, { teeth: [11], guide: 'NONE' })).toEqual([])
    expect(answersOf(provisional, answers({ guide: 'NONE', wantsColorService: true }))).toEqual({ colorPending: 'CLIENT' })
  })

  it('los apoyos van del mismo material del trabajo, y si no hay de ese material no se ofrecen', () => {
    const inMaterial = (material: string) => ({ ...crown, material })
    expect(matchingSupport(inMaterial('Zirconia de alta translucidez'), extras)?.id).toBe('apoyo')
    expect(matchingSupport(inMaterial('Resina fresada'), extras)).toBeNull()
    const a = { ...full, teeth: [11], supports: 'YES' as const, supportQuantity: 2, supportTeeth: [12, 13] }
    expect(missing(inMaterial('Zirconia'), a)).toEqual([])
    expect(missing(inMaterial('Resina fresada'), { ...a, supports: null })).toEqual([])
    expect(chargesOf(inMaterial('Zirconia'), answers(a), extras)[1]).toMatchObject({ productId: 'apoyo', units: 2 })
    expect(matchingSupport({ ...crown, material: null }, extras)).toBeNull()
    // Una respuesta que quedó guardada de antes tampoco se cobra ni se lee.
    expect(chargesOf(inMaterial('Resina fresada'), answers(a), extras)).toHaveLength(1)
    expect(describe(inMaterial('Resina fresada'), answers(a), extras).map((r) => r.label)).not.toContain('Apoyos')
  })

  it('con guía hay que elegir el tono; sin ella se ofrece la toma de color', () => {
    expect(missing(crown, { ...full, teeth: [11], shade: null })).toEqual(['shade'])
    expect(missing(crown, { ...full, teeth: [11], guide: 'NONE' })).toEqual(['wantsColorService'])
  })

  it('lo que no está en su lista no se pregunta', () => {
    expect(missing(crown, { teeth: [11], mounting: 'TOOTH', guide: 'NONE' }, extrasOf([crown]))).toEqual([])
  })
})

group('qué se cobra', () => {
  it('por diente, con los apoyos y la toma de color aparte', () => {
    const a = answers({
      ...full,
      teeth: [11, 12, 21],
      supports: 'YES',
      supportQuantity: 2,
      supportTeeth: [22, 23],
      guide: 'NONE',
      wantsColorService: true,
    })
    expect(chargesOf(crown, a, extras).map((c) => [c.productId, c.units, c.unitPrice])).toEqual([
      ['corona', 3, 255000],
      ['apoyo', 2, 70000],
      ['toma', 1, 95000],
    ])
  })

  it('la encía por diente; lo que espera el diseño queda a cotizar', () => {
    const charged = (over: Partial<Answers>) =>
      chargesOf(crown, answers({ ...full, teeth: [11, 12], ...over }), withGum)
        .slice(1)
        .map((c) => [c.productId, c.units, c.unitPrice, c.teeth, c.waitsForDesign])
    expect(charged({ gingiva: 'YES', gingivaTeeth: [11, 12] })).toEqual([['encia', 2, 55000, [11, 12], false]])
    // Los dientes que alcanzó a marcar antes de cambiar de idea no cuentan.
    expect(charged({ gingiva: 'DESIGN', gingivaTeeth: [11], supports: 'DESIGN', supportTeeth: [12] })).toEqual([
      ['encia', 1, null, [], true],
      ['apoyo', 1, null, [], true],
    ])
    expect(charged({ gingiva: 'NO' })).toEqual([])
  })

  it('lo que respondió y ya no aplica no se cobra', () => {
    const a = answers({ ...full, teeth: [11], supports: 'NO', supportTeeth: [22], wantsColorService: true })
    expect(chargesOf(crown, a, extras)).toHaveLength(1)
  })

  it('un servicio, por cantidad; sin precio queda a cotizar', () => {
    expect(chargesOf(product('b', 'IMPLANT_PARTS', null), answers({ quantity: 2 }), extras)).toMatchObject([{ units: 2, unitPrice: null }])
    expect(chargesOf(product('e', 'PATIENT_SCAN'), answers({}), extras)).toMatchObject([{ units: 1 }])
  })
})

group('los servicios de implantes', () => {
  const withHelp = extrasOf([product('asistencia', 'ASSISTANCE', 100000)])
  const chroma = product('chroma', 'ABUTMENT_COLOR', 95000)
  const parts = product('aditamentos', 'IMPLANT_PARTS', 395000)

  it('un abutment de dos colores: distintos, y cada uno se cobra', () => {
    expect(missing(chroma)).toEqual(['teeth', 'colorCount', 'anodizing'])
    const one = { teeth: [11, 12], colorCount: 'ONE' as const, anodizing: 'Cian' }
    expect(missing(chroma, one)).toEqual([])
    expect(missing(chroma, { ...one, colorCount: 'TWO' })).toEqual(['secondAnodizing'])
    expect(missing(chroma, { ...one, colorCount: 'TWO', secondAnodizing: 'Cian' })).toEqual(['secondAnodizing'])
    const two = answers({ ...one, colorCount: 'TWO', secondAnodizing: 'Oro' })
    expect(chargesOf(chroma, two, extras)[0]).toMatchObject({ units: 4 })
    expect(answersOf(chroma, two)).toEqual({ anodizing: 'Cian', secondAnodizing: 'Oro' })
    expect(describe(chroma, two, extras)[1]).toEqual({ label: 'Colores del anodizado', value: 'Cian y Oro' })
    // Volvió a «Un color»: el segundo ya no cuenta.
    const back = answers({ ...one, secondAnodizing: 'Oro' })
    expect(chargesOf(chroma, back, extras)[0]).toMatchObject({ units: 2 })
    expect(answersOf(chroma, back)).toEqual({ anodizing: 'Cian' })
  })

  it('unos de un color y otros de dos: cada grupo con sus dientes y sus colores', () => {
    const start = { teeth: [11, 12, 13], colorCount: 'MIXED' as const, anodizing: 'Cian' }
    expect(missing(chroma, start)).toEqual(['bicolorTeeth', 'bicolorAnodizing', 'secondAnodizing'])
    const done = { ...start, bicolorTeeth: [12], bicolorAnodizing: 'Oro', secondAnodizing: 'Moca' }
    expect(missing(chroma, done)).toEqual([])
    expect(missing(chroma, { ...done, secondAnodizing: 'Oro' })).toEqual(['secondAnodizing'])
    // Todos de dos colores, o ninguno porque ya quitó ese diente: no es mezclado.
    expect(missing(chroma, { ...done, bicolorTeeth: [11, 12, 13] })).toEqual(['bicolorTeeth'])
    expect(missing(chroma, { ...done, teeth: [11, 13] })).toEqual(['bicolorTeeth'])
    expect(chargesOf(chroma, answers(done), extras)).toMatchObject([{ units: 4 }])
    expect(describe(chroma, answers(done), extras)).toEqual([
      { label: 'Dientes', value: '11, 12, 13' },
      { label: 'De un color', value: '11, 13 · Cian' },
      { label: 'De dos colores', value: '12 · Oro y Moca' },
    ])
  })

  it('una caracterización: solo los dientes, y cada uno se cobra', () => {
    const service = product('caracterizacion', 'TOOTH_SERVICE', 50000)
    expect(missing(service)).toEqual(['teeth'])
    expect(chargesOf(service, answers({ teeth: [11, 12] }), extras)).toMatchObject([{ units: 2, unitPrice: 50000 }])
    expect(describe(service, answers({ teeth: [11, 12] }), extras)).toEqual([{ label: 'Dientes', value: '11, 12' }])
  })

  it('el personalizado: información del implante y dientes; el scan body es opcional', () => {
    const custom = product('p', 'ABUTMENT', null)
    expect(missing(custom)).toEqual(['teeth', 'implantInfo'])
    const done = answers({ teeth: [14], implantInfo: 'DIGITAL', scanBody: ' ABC ' })
    expect(missing(custom, done)).toEqual([])
    expect(answersOf(custom, done)).toEqual({ implantInfo: 'DIGITAL', scanBody: 'ABC' })
    expect(describe(custom, done, extras).map((r) => r.value)).toEqual(['14', 'Información digital', 'ABC'])
  })

  it('la asistencia solo se ofrece con información análoga, y se cobra aparte', () => {
    expect(missing(parts, { implantInfo: 'DIGITAL' }, withHelp)).toEqual([])
    expect(missing(parts, { implantInfo: 'ANALOG' }, withHelp)).toEqual(['wantsAssistance'])
    expect(missing(parts, { implantInfo: 'ANALOG' })).toEqual([])
    const ids = (over: Partial<Answers>) => chargesOf(parts, answers({ wantsAssistance: true, ...over }), withHelp).map((c) => c.productId)
    expect(ids({ implantInfo: 'ANALOG' })).toEqual(['aditamentos', 'asistencia'])
    expect(ids({ implantInfo: 'DIGITAL' })).toEqual(['aditamentos'])
    const read = (wantsAssistance: boolean) => describe(parts, answers({ implantInfo: 'ANALOG', wantsAssistance }), withHelp).at(-1)
    expect([read(true), read(false)]).toEqual([
      { label: 'Asistencia', value: 'Sí' },
      { label: 'Asistencia', value: 'No' },
    ])
  })
})

group('cómo se lee', () => {
  const read = (p: CatalogProduct, over: Partial<Answers>) => describe(p, answers(over), extras).map((r) => `${r.label}: ${r.value}`)

  it('una corona con todo', () => {
    expect(
      read(crown, {
        ...full,
        teeth: [11, 21, 22],
        mounting: 'BOTH',
        implantTeeth: [22],
        supports: 'YES',
        supportQuantity: 1,
        supportTeeth: [23],
      }),
    ).toEqual(['Dientes: 11, 21, 22', 'Va: Sobre implante: 22 · Sobre diente: 11, 21', 'Apoyos: 1 apoyo en 23 · Zirconia', 'Color: VITA A2'])
  })

  it('la encía y los apoyos que esperan el diseño', () => {
    const lines = (over: Partial<Answers>) => describe(crown, answers({ ...full, teeth: [11], ...over }), withGum).map((r) => `${r.label}: ${r.value}`)
    expect(lines({ gingiva: 'YES', gingivaTeeth: [11] })).toContain('Encía adicional: En 11')
    expect(lines({ gingiva: 'DESIGN', supports: 'DESIGN' })).toEqual(
      expect.arrayContaining(['Encía adicional: Esperar el diseño', 'Apoyos: Esperar el diseño']),
    )
    expect(lines({ gingiva: 'NO' })).toContain('Encía adicional: No')
  })

  it('a medio responder no inventa lo que falta', () => {
    const half = { teeth: [11], supports: 'YES', supportTeeth: [12], guide: 'VITA_CLASSIC' } as const
    expect(read(crown, { ...half, teeth: [11], supportTeeth: [12] })).toContain('Apoyos: 0 apoyos en 12 · Zirconia')
    expect(read(crown, { ...half, teeth: [11], supportTeeth: [12] }).join()).not.toContain('VITA')
    expect(chargesOf(crown, answers({ ...half, teeth: [11], supportTeeth: [12] }), extras)[1]).toMatchObject({ units: 0 })
  })

  it('un color que no sabe', () => {
    expect(read(crown, { ...full, teeth: [11], guide: 'NONE', wantsColorService: false })).toContain('Color: Por confirmar con VANTIA')
    expect(read(crown, { ...full, teeth: [11], guide: 'NONE', wantsColorService: true })).toContain('Color: VANTIA hace la toma de color')
  })

  it('los servicios', () => {
    expect(read(product('a', 'ANODIZING'), { anodizing: '17 · Cian' })).toEqual(['Color del anodizado: 17 · Cian'])
    expect(read(product('m', 'MODEL_SCAN'), { notes: ' Con cuidado ' })).toEqual(['Cantidad: 1', 'Indicaciones: Con cuidado'])
    expect(read(product('e', 'PATIENT_SCAN'), { date: '2027-01-15T09:00' })).toEqual(['Día que te interesa: 15/01/2027, 09:00'])
  })
})
