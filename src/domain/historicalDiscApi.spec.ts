import { describe, expect, it } from 'vitest'
import { emptyHistoricalDraft, historicalBody, readDiscTag, type HistoricalDraft } from './historicalDiscApi'

describe('readDiscTag', () => {
  it.each([
    ['160', 'NUMERIC', 160],
    [' #160 ', 'NUMERIC', 160],
    ['pm05', 'PM', 5],
    ['J1', 'J', 1],
  ])('%j es el número %s %i', (tag, series, sequence) => expect(readDiscTag(tag)).toEqual({ number: { series, sequence }, code: null }))
  it.each(['ZR-00160', '#053', '191JG', '122 PMMA'])('%j es un código antiguo', (tag) =>
    expect(readDiscTag(tag.toLowerCase())).toEqual({ number: null, code: tag }),
  )
})

describe('historicalBody', () => {
  const draft = (over: Partial<HistoricalDraft> = {}): HistoricalDraft => ({ ...emptyHistoricalDraft(), tag: '160', referenceId: 'r1', area: 'LAB', ...over })
  const errors = (over: Partial<HistoricalDraft>) => {
    const r = historicalBody(draft(over), '2026-12-26')
    return r.ok ? {} : r.errors
  }
  it('lo que no se sabe va vacío', () => {
    expect(historicalBody(draft(), '2026-12-26')).toEqual({
      ok: true,
      body: {
        number: { series: 'NUMERIC', sequence: 160 },
        code: null,
        referenceId: 'r1',
        area: 'LAB',
        status: 'IN_USE',
        deliveredOn: null,
        endedOn: null,
        notes: null,
      },
    })
  })
  it('la fecha final solo cuenta si está retirado', () => {
    expect(historicalBody(draft({ endedOn: '2026-12-01' }), '2026-12-26')).toMatchObject({ body: { endedOn: null } })
    expect(historicalBody(draft({ status: 'RETIRED', endedOn: '2026-12-01' }), '2026-12-26')).toMatchObject({ body: { endedOn: '2026-12-01' } })
  })
  it('explica qué falta', () => {
    expect(Object.keys(errors({ tag: ' ', referenceId: '', area: '' }))).toEqual(['tag', 'referenceId', 'area'])
    expect(errors({ tag: 'x'.repeat(41), notes: 'n'.repeat(501) })).toEqual({ tag: 'Máximo 40 caracteres.', notes: 'Máximo 500 caracteres.' })
    expect(errors({ deliveredOn: '2026-12-27' })).toEqual({ deliveredOn: 'No puede ser futura.' })
    expect(errors({ status: 'RETIRED', endedOn: '2026-12-27' })).toEqual({ endedOn: 'No puede ser futura.' })
    expect(errors({ status: 'RETIRED', deliveredOn: '2026-12-02', endedOn: '2026-12-01' })).toEqual({ endedOn: 'No puede ser anterior a la entrega.' })
  })
})
