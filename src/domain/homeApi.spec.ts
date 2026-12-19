import { describe, expect, it } from 'vitest'
import { HOME_PERIODS, discrepancyOrders, homePeriod, piecesSeries, syncSummaryText } from './homeApi'

describe('periodo del Inicio', () => {
  it('va de N días atrás (o el 1 de enero) a hoy', () => {
    expect(HOME_PERIODS.map((p) => p.id)).toEqual(['30', '90', 'anio'])
    expect(homePeriod('30', '2026-12-19')).toEqual({ from: '2026-11-20', to: '2026-12-19' })
    expect(homePeriod('90', '2026-12-19')).toEqual({ from: '2026-09-21', to: '2026-12-19' })
    expect(homePeriod('anio', '2026-12-19')).toEqual({ from: '2026-01-01', to: '2026-12-19' })
  })
})

describe('serie de piezas', () => {
  const c = {
    byDay: [
      { key: '2026-12-13', pieces: 1 },
      { key: '2026-12-14', pieces: 2 },
      { key: '2026-12-15', pieces: 0 },
      { key: '2026-12-21', pieces: 4 },
    ],
    byMonth: [{ key: '2026-12', pieces: 7 }],
  }
  it('por día y por mes, con etiquetas cortas', () => {
    expect(piecesSeries(c, 'dia')[1]).toEqual({ key: '2026-12-14', label: '14/12', value: 2 })
    expect(piecesSeries(c, 'mes')).toEqual([{ key: '2026-12', label: 'dic 2026', value: 7 }])
  })
  it('por semana suma los días de cada semana (de lunes a domingo)', () => {
    expect(piecesSeries(c, 'semana')).toEqual([
      { key: '2026-12-07', label: 'Sem. 07/12', value: 1 },
      { key: '2026-12-14', label: 'Sem. 14/12', value: 2 },
      { key: '2026-12-21', label: 'Sem. 21/12', value: 4 },
    ])
  })
})

describe('discrepancias por orden', () => {
  it('cuenta órdenes distintas y deja una fila por orden', () => {
    const d = (orderId: string, workType: string, difference: number) => ({ orderId, orderNumber: orderId, client: 'C', workType, difference })
    const rows = discrepancyOrders([d('o1', 'Corona', -1), d('o1', 'Puente', 2), d('o2', 'Carilla', 1)])
    expect(rows).toEqual([
      { orderId: 'o1', orderNumber: 'o1', client: 'C', detail: 'Corona: falta 1 · Puente: sobran 2' },
      { orderId: 'o2', orderNumber: 'o2', client: 'C', detail: 'Carilla: sobra 1' },
    ])
  })
})

describe('resumen de sincronización', () => {
  it('dice lo nuevo, lo actualizado y lo que quedó para revisión', () => {
    expect(syncSummaryText({ created: 2, updated: 1, unchanged: 5, beforeCutoff: 0, skipped: [] })).toBe('2 nueva(s) · 1 actualizada(s)')
    expect(syncSummaryText({ created: 0, updated: 0, unchanged: 5, beforeCutoff: 3, skipped: [{ number: '7', reason: 'X' }] })).toBe(
      'Sin órdenes nuevas · 1 fila(s) para revisión',
    )
  })
})
