import { describe, expect, it } from 'vitest'
import {
  DISC_STATUS_API_LABEL,
  discListCounts,
  discMillingStats,
  discTitle,
  filterDiscList,
  groupDiscs,
  periodDuration,
  periodsOfUse,
  lifeSteps,
  storeDays,
} from './discsApi'

const disc = (id: string, number: string | null, status: 'AVAILABLE' | 'IN_USE' | 'RETIRED' | 'DELETED', over: object = {}) => ({
  id,
  number,
  status,
  historicalCode: null as string | null,
  referenceId: 'r1',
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

describe('discos por referencia', () => {
  const ref = (id: string, name: string, brand = 'Aidite') => ({ id, name, material: 'Zirconio', brand, discType: 'ST' })
  const refs = [ref('r2', '98×20 B1', 'Upcera'), ref('r1', '98×18 A2'), ref('r3', '98×25 C1')]
  const all = [
    disc('a', '#238', 'IN_USE', { referenceId: 'r1' }),
    disc('b', '#224', 'RETIRED', { referenceId: 'r1' }),
    disc('c', null, 'AVAILABLE', { referenceId: 'r1' }),
    disc('d', 'PM10', 'IN_USE', { referenceId: 'r2', reference: '98×20 B1' }),
    disc('z', '#90', 'RETIRED', { referenceId: 'old', reference: '98×12 D2' }),
  ]
  const groups = (status: 'ALL' | 'IN_USE' | 'AVAILABLE' | 'RETIRED', q = '') =>
    groupDiscs(all, refs, { status, q }).map((g) => [g.name, g.discs.map((d) => d.id)])

  it('cada referencia lleva sus discos por número; salen también las que no tienen y las desactivadas', () => {
    expect(groups('ALL')).toEqual([
      ['98×12 D2', ['z']],
      ['98×18 A2', ['b', 'a']],
      ['98×20 B1', ['d']],
      ['98×25 C1', []],
    ])
    expect(groupDiscs(all, refs, { status: 'ALL', q: '' })[1]).toMatchObject({ specs: 'Zirconio · Aidite · ST', unnumbered: 1 })
  })
  it('un número deja solo ese disco; algo de la referencia la deja completa', () => {
    expect(groups('ALL', '#238')).toEqual([['98×18 A2', ['a']]])
    expect(groups('ALL', '98*18')).toEqual([['98×18 A2', ['b', 'a']]])
    expect(groups('ALL', 'upcera')).toEqual([['98×20 B1', ['d']]])
    expect(groups('ALL', '98x25 c1')).toEqual([['98×25 C1', []]])
  })
  it('por estado solo salen las referencias que tienen discos así', () => {
    expect(groups('IN_USE')).toEqual([
      ['98×18 A2', ['a']],
      ['98×20 B1', ['d']],
    ])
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

describe('periodos de uso de un disco', () => {
  const use = (deliveredAt: string, endedOn: string | null) => ({ deliveredAt, endedOn })

  it('numera cada uso desde el primero, con su duración en días, y suma el total', () => {
    const { periods, totalDays } = periodsOfUse(
      [use('2026-12-15T14:00:00.000Z', null), use('2026-12-02T14:00:00.000Z', '2026-12-10'), use('2026-11-20T14:00:00.000Z', '2026-11-20')],
      '2026-12-21',
    )
    expect(periods.map((p) => [p.cycle, p.days, p.ongoing])).toEqual([
      [3, 6, true],
      [2, 8, false],
      [1, 0, false],
    ])
    expect(totalDays).toBe(14)
    expect(periods[0].use.deliveredAt).toBe('2026-12-15T14:00:00.000Z')
  })

  it('sin usos no hay periodos', () => {
    expect(periodsOfUse([], '2026-12-21')).toEqual({ periods: [], totalDays: 0 })
  })

  it('la duración se dice en palabras', () => {
    expect(periodDuration(0, false)).toBe('el mismo día')
    expect(periodDuration(1, false)).toBe('1 día')
    expect(periodDuration(8, false)).toBe('8 días')
    expect(periodDuration(0, true)).toBe('desde hoy')
    expect(periodDuration(6, true)).toBe('lleva 6 días')
  })
})

describe('ciclo de vida', () => {
  const intake = { supplier: 'Dental Mayor', date: '2026-12-01' }
  const use = (day: string, endedOn: string | null) => ({ deliveredAt: `${day}T15:00:00.000Z`, recipient: 'Edgar', endedOn })
  const disc = (status: 'AVAILABLE' | 'IN_USE' | 'RETIRED') => ({ number: '#228', historicalCode: null, status })
  const brief = (steps: ReturnType<typeof lifeSteps>) => steps.map((x) => [x.title, x.date, x.text, x.done])

  it('en bodega, todavía falta entregarlo', () => {
    expect(brief(lifeSteps({ ...disc('AVAILABLE'), number: null }, { intake, historical: null, uses: [] }))).toEqual([
      ['Ingreso', '2026-12-01', 'Dental Mayor', true],
      ['Número', null, 'Sin asignar', false],
      ['Entrega', null, 'En bodega', false],
      ['Fin de uso', null, 'Pendiente', false],
    ])
  })
  it('con varios usos cuenta el último, y dice si volvió a disponible', () => {
    const uses = [use('2026-12-15', null), use('2026-12-05', '2026-12-10')]
    expect(brief(lifeSteps(disc('IN_USE'), { intake, historical: null, uses })).slice(2)).toEqual([
      ['Entrega', '2026-12-15', 'A Edgar', true],
      ['Fin de uso', null, 'En uso', false],
    ])
    expect(lifeSteps(disc('AVAILABLE'), { intake, historical: null, uses: uses.slice(1) })[3]).toMatchObject({
      date: '2026-12-10',
      text: 'Volvió a disponible',
    })
  })
  it('un histórico dice lo que no se conoce, sin inventarlo', () => {
    const historical = { deliveredOn: null, endedOn: null }
    expect(brief(lifeSteps(disc('RETIRED'), { intake: null, historical, uses: [] }))).toEqual([
      ['Ingreso', null, 'No documentado', false],
      ['Número', null, '#228', true],
      ['Entrega', null, 'Antes de usar Vantia', true],
      ['Retirado', null, 'Fecha no registrada', true],
    ])
  })
  it('los días en bodega van del ingreso a la primera entrega', () => {
    const uses = [use('2026-12-15', null), use('2026-12-05', '2026-12-10')]
    expect(storeDays({ intake, historical: null, uses }, '2026-12-26')).toBe(4)
    expect(storeDays({ intake, historical: null, uses: [] }, '2026-12-26')).toBe(25)
    expect(storeDays({ intake: null, historical: null, uses: [] }, '2026-12-26')).toBeNull()
  })
})
