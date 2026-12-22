import { describe, expect, it } from 'vitest'
import { AUTHORIZATION_LABEL, otherArea, procedureSummary, statusNoteError } from './orderDetailApi'

const p = (pieces: number, authorization: 'AUTHORIZED' | 'PENDING_QUOTE' | 'REJECTED') => ({ pieces, authorization })

describe('procedureSummary', () => {
  it('piezas pedidas, que cuentan (sin rechazadas), en cotización y rechazadas', () => {
    expect(procedureSummary([p(2, 'AUTHORIZED'), p(3, 'PENDING_QUOTE'), p(1, 'REJECTED')])).toEqual({
      requested: 6,
      countable: 5,
      quoting: 3,
      rejected: 1,
    })
    expect(procedureSummary([])).toEqual({ requested: 0, countable: 0, quoting: 0, rejected: 0 })
  })
})

describe('otherArea', () => {
  it('el área a la que se cambiaría la orden', () => {
    expect(otherArea('LAB')).toBe('CLINIC')
    expect(otherArea('CLINIC')).toBe('LAB')
  })
})

describe('AUTHORIZATION_LABEL', () => {
  it('mismas palabras que el modo local', () => {
    expect(AUTHORIZATION_LABEL).toEqual({ AUTHORIZED: 'Autorizado', PENDING_QUOTE: 'Pendiente de cotización', REJECTED: 'Rechazado' })
  })
})

describe('statusNoteError', () => {
  it('pide de 3 a 200 caracteres, sin contar espacios repetidos', () => {
    expect(statusNoteError('  falta   el STL ')).toBeNull()
    expect(statusNoteError('a  b')).toBeNull()
    expect(statusNoteError('ab')).toBe('Escribe de 3 a 200 caracteres.')
    expect(statusNoteError('x'.repeat(201))).toBe('Escribe de 3 a 200 caracteres.')
  })
})
