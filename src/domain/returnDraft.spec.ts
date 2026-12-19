import { describe, expect, it } from 'vitest'
import { matchesDisc, RETURN_OUTCOME_LABEL, returnErrors, returnSummary } from './returnDraft'

const DAY = '2026-12-19'

describe('returnErrors', () => {
  it('una devolución completa no tiene errores', () => {
    expect(returnErrors({ endDate: DAY, outcome: 'EXHAUSTED' }, DAY)).toEqual({})
  })
  it('la fecha final es obligatoria y no puede ser futura; el resultado lo elige Camila', () => {
    expect(returnErrors({ endDate: '', outcome: '' }, DAY)).toEqual({
      endDate: 'Escribe la fecha final de uso.',
      outcome: 'Elige si el disco se retira o vuelve a existencias.',
    })
    expect(returnErrors({ endDate: '2026-12-20', outcome: 'REUSABLE' }, DAY).endDate).toBe('La fecha final no puede estar en el futuro.')
  })
})

describe('returnSummary', () => {
  it('dice qué pasó con el disco según lo que eligió Camila', () => {
    expect(returnSummary({ number: '#228', outcome: 'EXHAUSTED' })).toBe('Disco #228 retirado: no vuelve a existencias.')
    expect(returnSummary({ number: 'PM10', outcome: 'REUSABLE' })).toBe('Disco PM10 vuelve a disponibles con el mismo número.')
    expect(Object.keys(RETURN_OUTCOME_LABEL)).toEqual(['EXHAUSTED', 'REUSABLE'])
  })
})

describe('matchesDisc', () => {
  const d = { number: '#228', historicalCode: 'ZR-00175', reference: '98×18 A2' }
  it('busca por número (con o sin #), código histórico o referencia', () => {
    for (const q of ['', '228', '#228', 'zr-001', '98×18']) expect(matchesDisc(d, q)).toBe(true)
    expect(matchesDisc(d, 'PM')).toBe(false)
  })
})
