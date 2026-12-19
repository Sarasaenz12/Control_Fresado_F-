import { describe, expect, it } from 'vitest'
import { DISC_STATUS_API_LABEL, discListCounts, discMillingStats, discTitle, filterDiscList } from './discsApi'

const disc = (id: string, number: string | null, status: 'AVAILABLE' | 'IN_USE' | 'RETIRED' | 'DELETED', over = {}) => ({
  id,
  number,
  status,
  historicalCode: null as string | null,
  reference: '98×18 A2',
  ...over,
})

describe('lista de discos', () => {
  const all = [
    disc('a', '#230', 'IN_USE'),
    disc('b', '#228', 'RETIRED'),
    disc('c', null, 'AVAILABLE'),
    disc('d', 'PM10', 'AVAILABLE', { reference: '98×20 B1' }),
    disc('e', null, 'RETIRED', { historicalCode: 'ZR-00175' }),
  ]
  it('solo muestra discos identificados (con número o código histórico); los sin número viven en Inventario', () => {
    expect(filterDiscList(all, { status: 'ALL', q: '' }).map((d) => d.id)).toEqual(['b', 'a', 'd', 'e'])
  })
  it('filtra por estado y busca por número, código histórico o referencia', () => {
    expect(filterDiscList(all, { status: 'RETIRED', q: '' }).map((d) => d.id)).toEqual(['b', 'e'])
    expect(filterDiscList(all, { status: 'ALL', q: '228' }).map((d) => d.id)).toEqual(['b'])
    expect(filterDiscList(all, { status: 'ALL', q: 'zr-00' }).map((d) => d.id)).toEqual(['e'])
    expect(filterDiscList(all, { status: 'ALL', q: 'b1' }).map((d) => d.id)).toEqual(['d'])
  })
  it('cuenta por estado lo identificado', () => {
    expect(discListCounts(all)).toEqual({ ALL: 4, IN_USE: 1, AVAILABLE: 1, RETIRED: 2 })
  })
  it('nombres', () => {
    expect(discTitle(all[0])).toBe('#230')
    expect(discTitle(all[4])).toBe('ZR-00175')
    expect(discTitle(all[2])).toBe('Sin número')
    expect(DISC_STATUS_API_LABEL.IN_USE).toBe('En uso')
  })
})

describe('fresados del disco', () => {
  const v = (orderId: string, pieces: number, reverted = false) => ({ orderId, pieces, revertedAt: reverted ? 'x' : null })
  it('cuenta solo lo vigente: fresados, piezas válidas, órdenes y piezas rehechas', () => {
    expect(
      discMillingStats({
        verifications: [v('o1', 2), v('o1', 1), v('o2', 3), v('o3', 5, true)],
        reprocesses: [v('o1', 1), v('o2', 2, true)],
      }),
    ).toEqual({ jobs: 3, pieces: 6, orders: 2, remade: 1 })
  })
})
