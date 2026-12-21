import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'
import { fdate, fdatetime, localDay, nowIso, plural, relTime, setDateFormat, today, uid } from './labels'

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
  describe('horas del servidor (UTC) en la hora local de Colombia', () => {
    // El backend manda instantes en UTC (`…Z`); se muestran en la hora del navegador, no recortando el texto.
    const tz = process.env.TZ
    beforeAll(() => {
      process.env.TZ = 'America/Bogota'
    })
    afterAll(() => {
      process.env.TZ = tz
    })
    it('fdatetime pasa la hora UTC a la local', () => {
      expect(fdatetime('2026-12-21T19:08:00.000Z')).toBe('21/12/2026 · 14:08')
    })
    it('después de las 7 p. m. la fecha sigue siendo la del día local', () => {
      expect(fdate('2026-12-22T01:30:00.000Z')).toBe('21/12/2026')
      expect(fdatetime('2026-12-22T01:30:00.000Z')).toBe('21/12/2026 · 20:30')
    })
    it('localDay da el día del calendario local, no el de UTC', () => {
      expect(localDay(new Date('2026-12-22T01:30:00.000Z'))).toBe('2026-12-21')
    })
    it('una fecha sin hora no se corre de día', () => {
      expect(fdate('2026-12-21')).toBe('21/12/2026')
    })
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
