import { describe, expect, it } from 'vitest'
import { stockKpis } from './stockSummary'

const row = (available: number, inUse: number, retired: number, lowStock: boolean) => ({ available, inUse, retired, lowStock })

describe('stockKpis', () => {
  it('suma disponibles, en uso y retirados; cuenta las referencias agotadas y con stock bajo', () => {
    expect(stockKpis([row(3, 1, 0, false), row(1, 0, 2, true), row(0, 2, 1, true), row(0, 0, 4, false)])).toEqual({
      disponibles: 4,
      uso: 3,
      retirados: 7,
      bajo: 1,
      agotado: 2,
    })
  })
  it('sin referencias, todo en cero', () => {
    expect(stockKpis([])).toEqual({ disponibles: 0, uso: 0, retirados: 0, bajo: 0, agotado: 0 })
  })
})
