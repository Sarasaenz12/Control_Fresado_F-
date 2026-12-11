import { afterEach, describe, expect, it } from 'vitest'
import { fdate, fdatetime, nowIso, plural, relTime, setDateFormat, today, uid } from './labels'

afterEach(() => setDateFormat('dd/mm/aaaa'))

describe('fechas', () => {
  it('fdate en los tres formatos', () => {
    expect(fdate('2026-12-10T08:00:00')).toBe('10/12/2026')
    setDateFormat('aaaa-mm-dd')
    expect(fdate('2026-12-10')).toBe('2026-12-10')
    setDateFormat('dd mmm aaaa')
    expect(fdate('2026-12-05')).toBe('5 dic 2026')
  })
  it('fdate y fdatetime sin valor devuelven un guion', () => {
    expect(fdate()).toBe('—')
    expect(fdatetime()).toBe('—')
  })
  it('fdatetime incluye la hora', () => {
    expect(fdatetime('2026-12-10T08:45:00')).toBe('10/12/2026 · 08:45')
  })
  it('nowIso y today tienen el formato esperado', () => {
    expect(nowIso()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/)
    expect(today()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('relTime', () => {
  const ahora = '2026-12-10T12:00:00'
  it('momento, minutos, horas y días', () => {
    expect(relTime('2026-12-10T11:59:50', ahora)).toBe('hace un momento')
    expect(relTime('2026-12-10T11:30:00', ahora)).toBe('hace 30 min')
    expect(relTime('2026-12-10T09:00:00', ahora)).toBe('hace 3 h')
    expect(relTime('2026-12-08T12:00:00', ahora)).toBe('hace 2 d')
  })
})

describe('utilidades', () => {
  it('plural', () => {
    expect(plural(1, 'pieza', 'piezas')).toBe('1 pieza')
    expect(plural(3, 'pieza', 'piezas')).toBe('3 piezas')
  })
  it('uid lleva prefijo y no se repite', () => {
    const a = uid('X'),
      b = uid('X')
    expect(a.startsWith('X')).toBe(true)
    expect(a).not.toBe(b)
  })
})
