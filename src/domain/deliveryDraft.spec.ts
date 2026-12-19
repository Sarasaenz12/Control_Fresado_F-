import { describe, expect, it } from 'vitest'
import { activeTechnicians, defaultSeries, deliveryErrors, discChoices, formatDiscNumber, SERIES_LABEL } from './deliveryDraft'

describe('defaultSeries', () => {
  it('PMMA sugiere la serie PM; lo demás, la numérica', () => {
    expect(defaultSeries('PMMA')).toBe('PM')
    expect(defaultSeries('pmma')).toBe('PM')
    expect(defaultSeries('Zirconio')).toBe('NUMERIC')
  })
})

describe('formatDiscNumber', () => {
  it('se muestra igual que en el servidor: #228, PM10, J01', () => {
    expect(formatDiscNumber('NUMERIC', 228)).toBe('#228')
    expect(formatDiscNumber('PM', 10)).toBe('PM10')
    expect(formatDiscNumber('J', 1)).toBe('J01')
    expect(Object.keys(SERIES_LABEL)).toEqual(['NUMERIC', 'PM', 'J'])
  })
})

describe('deliveryErrors', () => {
  const ok = { discId: 'd1', recipientId: 'u1', needsNumber: false, sequence: 0 }
  it('una entrega completa no tiene errores', () => {
    expect(deliveryErrors(ok)).toEqual({})
    expect(deliveryErrors({ ...ok, needsNumber: true, sequence: 228 })).toEqual({})
  })
  it('pide el disco y quién lo recibe', () => {
    expect(deliveryErrors({ ...ok, discId: '', recipientId: '' })).toEqual({
      discId: 'Elige el disco que se entrega.',
      recipientId: 'Elige quién recibe el disco.',
    })
  })
  it('si el disco no tiene número, exige uno entero válido', () => {
    for (const sequence of [0, 1.5, 1_000_000])
      expect(deliveryErrors({ ...ok, needsNumber: true, sequence }).sequence).toBe('Escribe un número entero entre 1 y 999999.')
  })
})

describe('activeTechnicians', () => {
  it('solo los técnicos activos, por nombre', () => {
    const users = [
      { id: '1', name: 'Zoe', email: 'z', role: 'TECHNICIAN', active: true },
      { id: '2', name: 'Camila', email: 'c', role: 'ADMIN', active: true },
      { id: '3', name: 'Ana', email: 'a', role: 'TECHNICIAN', active: false },
      { id: '4', name: 'Edgar', email: 'e', role: 'TECHNICIAN', active: true },
    ] as const
    expect(activeTechnicians([...users]).map((u) => u.name)).toEqual(['Edgar', 'Zoe'])
  })
})

describe('discChoices', () => {
  const d = (id: string, number: string | null, historicalCode: string | null = null) => ({ id, number, historicalCode })
  it('los numerados uno a uno, en orden; los sin número, una sola opción con cuántos hay', () => {
    expect(discChoices([d('a', null), d('b', '#231'), d('c', null), d('e', null, 'ZR-00175'), d('f', '#230')])).toEqual([
      { id: 'f', label: '#230' },
      { id: 'b', label: '#231' },
      { id: 'e', label: 'ZR-00175' },
      { id: 'a', label: 'Sin número (2)' },
    ])
    expect(discChoices([])).toEqual([])
  })
})
