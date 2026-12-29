import { describe, expect, it } from 'vitest'
import {
  createOrderBody,
  emptyOrderDraft,
  emptyProcedureDraft,
  showsTopic,
  totalPieces,
  withTeeth,
  workBody,
  workDraft,
  type ProcedureDraft,
} from './manualOrderApi'
import type { CatalogProcedure } from './orderCatalog'

const valid = {
  ...emptyOrderDraft(),
  number: ' 26 ',
  clientId: 'c1',
  area: 'CLINIC' as const,
  procedures: [{ workType: ' Corona ', pieces: '2', teeth: ' 22,23 ', color: '', answers: {} }],
}

describe('createOrderBody', () => {
  it('arma la orden con textos recortados, piezas numéricas y sin los opcionales vacíos', () => {
    expect(createOrderBody(valid)).toEqual({
      ok: true,
      body: { number: '26', clientId: 'c1', area: 'CLINIC', priority: 'NORMAL', procedures: [{ workType: 'Corona', pieces: 2, teeth: '22,23' }] },
    })
  })

  it('el área no tiene valor por defecto: Camila la elige', () => {
    expect(emptyOrderDraft().area).toBe('')
    const r = createOrderBody({ ...valid, area: '' })
    expect(!r.ok && r.errors.area).toBe('Elige laboratorio o clínica.')
  })

  it('valida número, cliente y cada procedimiento como el servidor', () => {
    const r = createOrderBody({
      ...valid,
      number: '12345678901',
      clientId: '',
      procedures: [
        { ...emptyProcedureDraft(), pieces: '0' },
        { workType: 'Puente', pieces: '1.5', teeth: '', color: 'x'.repeat(61), answers: {} },
      ],
    })
    expect(r).toEqual({
      ok: false,
      errors: {
        number: 'De 1 a 10 caracteres.',
        clientId: 'Elige el cliente de la lista o agrégalo.',
        'procedures.0.workType': 'Escribe el procedimiento.',
        'procedures.0.pieces': 'Un número entero de 1 a 999.',
        'procedures.1.pieces': 'Un número entero de 1 a 999.',
        'procedures.1.color': 'Máximo 60 caracteres.',
      },
    })
  })

  it('exige al menos un procedimiento y como mucho 50', () => {
    const none = createOrderBody({ ...valid, procedures: [] })
    expect(!none.ok && none.errors.procedures).toBe('Agrega al menos un procedimiento.')
    const many = createOrderBody({ ...valid, procedures: Array.from({ length: 51 }, () => valid.procedures[0]) })
    expect(!many.ok && many.errors.procedures).toBe('Máximo 50 procedimientos.')
  })
})

describe('totalPieces', () => {
  it('suma las piezas válidas escritas, ignorando las que aún no son número', () => {
    expect(
      totalPieces([
        { ...emptyProcedureDraft(), pieces: '2' },
        { ...emptyProcedureDraft(), pieces: 'x' },
        { ...emptyProcedureDraft(), pieces: '3' },
      ]),
    ).toBe(5)
  })
})

describe('un trabajo de una orden ya creada', () => {
  it('se abre con lo que tiene y se envía sin los campos vacíos', () => {
    const draft = workDraft({ workType: 'Corona', pieces: 2, teeth: null, color: 'A1' })
    expect(draft).toEqual({ workType: 'Corona', pieces: '2', teeth: '', color: 'A1', answers: {} })
    expect(workBody(draft)).toEqual({ ok: true, body: { workType: 'Corona', pieces: 2, color: 'A1' } })
  })

  it('dice qué campo está mal', () => {
    const r = workBody({ ...emptyProcedureDraft(), pieces: '0' })
    expect(r.ok ? [] : Object.keys(r.errors)).toEqual(['procedures.0.workType', 'procedures.0.pieces'])
  })
})

describe('las respuestas de un trabajo', () => {
  const product = (name: string, questions: CatalogProcedure['questions']): CatalogProcedure => ({
    id: name,
    name,
    questions,
    material: null,
    price: 1,
    summary: '',
  })
  const catalog = [
    product('Corona', 'CROWN'),
    product('Carilla', 'TOOTH'),
    product('Anodizado', 'ANODIZING'),
    product('Encía', 'GINGIVA'),
    product('Provisional', 'PROVISIONAL'),
    product('Chroma', 'ABUTMENT_COLOR'),
    product('Personalizado', 'ABUTMENT'),
  ]
  const draft = (over: Partial<ProcedureDraft>): ProcedureDraft => ({ ...emptyProcedureDraft(), workType: 'Corona', teeth: '11,12', ...over })
  const answersOf = (d: ProcedureDraft, list?: CatalogProcedure[]) => {
    const r = workBody(d, list)
    return r.ok ? r.body.answers : r.errors
  }

  it('se envía lo que pregunta su producto; lo de otro se quita', () => {
    const answers = { mounting: 'IMPLANT' as const, anodizing: '17 · Cian', notes: ' Pulir ' }
    expect(answersOf(draft({ answers }), catalog)).toEqual({ mounting: 'IMPLANT', notes: 'Pulir' })
    expect(answersOf(draft({ workType: 'Carilla', answers }), catalog)).toEqual({ notes: 'Pulir' })
    expect(answersOf(draft({ workType: 'anodizado', answers }), catalog)).toEqual({ anodizing: '17 · Cian', notes: 'Pulir' })
  })

  it('si no se sabe qué producto es, no se pierde nada de lo que tenía', () => {
    const answers = { mounting: 'TOOTH' as const, preferredDate: '2027-01-15T09:00' }
    const old = draft({ workType: 'Ya no está', answers })
    expect(answersOf(old, catalog)).toEqual(answers)
    expect(answersOf(old)).toEqual(answers)
    expect(showsTopic(old, 'mounting')).toBe(true)
    expect(showsTopic(old, 'anodizing')).toBe(false)
  })

  it('un implante en un diente que ya no está deja de contar; si los dientes no se entienden, se conserva', () => {
    const answers = { mounting: 'BOTH' as const, implantTeeth: [12, 21] }
    expect(answersOf(draft({ answers }), catalog)).toEqual({ mounting: 'BOTH', implantTeeth: [12] })
    expect(answersOf(draft({ teeth: 'superiores', answers }), catalog)).toEqual(answers)
    expect(answersOf(draft({ answers: { ...answers, mounting: 'TOOTH' } }), catalog)).toEqual({ mounting: 'TOOTH' })
  })

  it('con el color ya no hay nada por confirmar', () => {
    const answers = { colorPending: 'VANTIA' as const }
    expect(answersOf(draft({ answers }), catalog)).toEqual(answers)
    expect(answersOf(draft({ color: 'VITA A2', answers }), catalog)).toBeUndefined()
    expect(answersOf(draft({ workType: 'Provisional', answers }), catalog)).toEqual(answers)
  })

  it('solo la encía y los apoyos pueden esperar el diseño, y se quita cuando ya se sabe', () => {
    const answers = { waitsForDesign: true }
    expect(answersOf(draft({ workType: 'Encía', answers }), catalog)).toEqual(answers)
    expect(answersOf(draft({ workType: 'Encía', answers: { waitsForDesign: false } }), catalog)).toBeUndefined()
    expect(answersOf(draft({ answers }), catalog)).toBeUndefined()
  })

  it('los abutments: el segundo color necesita el primero, y cada uno lleva lo suyo', () => {
    const answers = { anodizing: 'Cian', secondAnodizing: 'Oro', implantInfo: 'ANALOG' as const, scanBody: ' ABC ' }
    expect(answersOf(draft({ workType: 'Chroma', answers }), catalog)).toEqual({ anodizing: 'Cian', secondAnodizing: 'Oro' })
    expect(answersOf(draft({ workType: 'Chroma', answers: { ...answers, anodizing: '' } }), catalog)).toBeUndefined()
    expect(answersOf(draft({ workType: 'Personalizado', answers }), catalog)).toEqual({ implantInfo: 'ANALOG', scanBody: 'ABC' })
  })

  it('las indicaciones tienen un largo máximo', () => {
    expect(answersOf(draft({ answers: { notes: 'x'.repeat(501) } }))).toEqual({ 'procedures.0.notes': 'Máximo 500 caracteres.' })
  })

  it('al escribir los dientes se cuentan las piezas, menos en los apoyos y en lo que no se entiende', () => {
    expect(withTeeth(draft({}), '11, 12,13', 'CROWN').pieces).toBe('3')
    expect(withTeeth(draft({}), '11-13', 'CROWN').pieces).toBe('1')
    expect(withTeeth(draft({}), '11,12', 'SUPPORT').pieces).toBe('1')
    expect(withTeeth(draft({}), '11, x', 'CROWN').pieces).toBe('1')
    expect(withTeeth(draft({}), '11,12').pieces).toBe('1')
  })
})
