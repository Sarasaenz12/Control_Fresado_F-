import { describe, expect, it } from 'vitest'
import { AUTHORIZATION_LABEL, otherArea, procedureSummary, statusNoteError, authorizationOptions } from './orderDetailApi'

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

describe('authorizationOptions', () => {
  const values = (authorization: 'AUTHORIZED' | 'PENDING_QUOTE' | 'REJECTED', status: string) =>
    authorizationOptions({ authorization, price: { status } }).map((o) => o.value)

  it('un trabajo por cotizar no se autoriza a mano, tampoco si se había rechazado', () => {
    expect(values('PENDING_QUOTE', 'TO_QUOTE')).toEqual(['PENDING_QUOTE', 'REJECTED'])
    expect(values('REJECTED', 'TO_QUOTE')).toEqual(['PENDING_QUOTE', 'REJECTED'])
  })
  it('si ya estaba autorizado, o tiene precio, sí sale', () => {
    expect(values('AUTHORIZED', 'TO_QUOTE')).toContain('AUTHORIZED')
    expect(values('REJECTED', 'PRICED')).toContain('AUTHORIZED')
  })
})
