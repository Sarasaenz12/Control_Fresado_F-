import { describe, expect, it } from 'vitest'
import { availabilityMessage, correctionReasonError, parseDiscNumber, sequenceError } from './numberCorrection'

describe('corrección del número de un disco', () => {
  it('lee la serie y la secuencia del número que se muestra', () => {
    expect(parseDiscNumber('#228')).toEqual({ series: 'NUMERIC', sequence: 228 })
    expect(parseDiscNumber('PM10')).toEqual({ series: 'PM', sequence: 10 })
    expect(parseDiscNumber('J01')).toEqual({ series: 'J', sequence: 1 })
    expect(parseDiscNumber(null)).toBeNull()
    expect(parseDiscNumber('ZR-00175')).toBeNull()
  })

  it('el número nuevo es un entero de 1 a 999 999 y distinto del actual', () => {
    const current = { series: 'NUMERIC' as const, sequence: 228 }
    expect(sequenceError('', 'NUMERIC', current)).toBe('Escribe el número nuevo.')
    expect(sequenceError('2.5', 'NUMERIC', current)).toBe('El número es un entero de 1 a 999999.')
    expect(sequenceError('0', 'NUMERIC', current)).toBe('El número es un entero de 1 a 999999.')
    expect(sequenceError('228', 'NUMERIC', current)).toBe('Es el número actual del disco.')
    expect(sequenceError('228', 'PM', current)).toBeNull()
    expect(sequenceError(' 230 ', 'NUMERIC', current)).toBeNull()
  })

  it('el motivo es obligatorio, de 3 a 500 caracteres', () => {
    expect(correctionReasonError('  ')).toBe('Escribe el motivo de la corrección.')
    expect(correctionReasonError('ab')).toBe('El motivo necesita al menos 3 caracteres.')
    expect(correctionReasonError('x'.repeat(501))).toBe('El motivo admite hasta 500 caracteres.')
    expect(correctionReasonError('Se escribió mal')).toBeNull()
  })

  it('dice en vivo si el número está libre, es de otro disco o quedó quemado', () => {
    expect(availabilityMessage({ number: '#230', available: true, reason: null })).toBe('#230 está libre.')
    expect(availabilityMessage({ number: '#229', available: false, reason: 'TAKEN' })).toBe('#229 ya es de otro disco.')
    expect(availabilityMessage({ number: '#227', available: false, reason: 'BURNED' })).toBe('#227 quedó quemado por una corrección y no se reutiliza.')
  })
})
