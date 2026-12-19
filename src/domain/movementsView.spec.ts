import { describe, expect, it } from 'vitest'
import { MOVEMENT_LABEL, movementsPeriod, newestFirst } from './movementsView'

describe('movementsPeriod', () => {
  it('el servidor exige desde y hasta: sin fin llega hasta hoy; sin inicio, desde el principio', () => {
    expect(movementsPeriod({ from: '2026-11-19' }, '2026-12-19')).toEqual({ from: '2026-11-19', to: '2026-12-19' })
    expect(movementsPeriod({}, '2026-12-19')).toEqual({ from: '2000-01-01', to: '2026-12-19' })
    expect(movementsPeriod({ from: '2026-01-01', to: '2026-06-30' }, '2026-12-19')).toEqual({ from: '2026-01-01', to: '2026-06-30' })
  })
})

describe('newestFirst', () => {
  it('invierte el orden cronológico del servidor sin tocar el original', () => {
    const items = [{ date: '2026-12-01' }, { date: '2026-12-05' }]
    expect(newestFirst(items).map((m) => m.date)).toEqual(['2026-12-05', '2026-12-01'])
    expect(items[0].date).toBe('2026-12-01')
  })
})

describe('MOVEMENT_LABEL', () => {
  it('nombra los tres tipos en español', () => {
    expect(MOVEMENT_LABEL).toEqual({ INTAKE: 'Ingreso', DELIVERY: 'Entrega', RETURN: 'Devolución' })
  })
})
