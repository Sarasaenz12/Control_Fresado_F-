import { describe, expect, it } from 'vitest'
import { createOrderBody, emptyOrderDraft, emptyProcedureDraft, totalPieces, workBody, workDraft } from './manualOrderApi'

const valid = {
  ...emptyOrderDraft(),
  number: ' 26 ',
  clientId: 'c1',
  area: 'CLINIC' as const,
  procedures: [{ workType: ' Corona ', pieces: '2', teeth: ' 22,23 ', color: '' }],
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
        { workType: 'Puente', pieces: '1.5', teeth: '', color: 'x'.repeat(41) },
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
        'procedures.1.color': 'Máximo 40 caracteres.',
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
    expect(draft).toEqual({ workType: 'Corona', pieces: '2', teeth: '', color: 'A1' })
    expect(workBody(draft)).toEqual({ ok: true, body: { workType: 'Corona', pieces: 2, color: 'A1' } })
  })

  it('dice qué campo está mal', () => {
    const r = workBody({ workType: '', pieces: '0', teeth: '', color: '' })
    expect(r.ok ? [] : Object.keys(r.errors)).toEqual(['procedures.0.workType', 'procedures.0.pieces'])
  })
})
