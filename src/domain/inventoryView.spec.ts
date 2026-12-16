import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { filterStockLevels } from './inventoryReports'
import {
  discMatches,
  discMatchesText,
  filterInvoices,
  filterMovements,
  inPeriod,
  inUseRows,
  inventoryKpis,
  invoiceSummary,
  matchesStock,
  retiredRows,
  stockRows,
} from './inventoryView'

const s = buildSeed()
const levels = filterStockLevels(s, {})

describe('inPeriod', () => {
  it('sin fecha nunca está en el periodo; los límites son inclusivos', () => {
    expect(inPeriod(undefined, {})).toBe(false)
    expect(inPeriod('2026-05-10', {})).toBe(true)
    expect(inPeriod('2026-05-10', { from: '2026-05-10', to: '2026-05-10' })).toBe(true)
    expect(inPeriod('2026-05-09', { from: '2026-05-10' })).toBe(false)
    expect(inPeriod('2026-05-11', { to: '2026-05-10' })).toBe(false)
  })
})

describe('discMatches', () => {
  const d = s.discs.find((x) => x.reference && x.area)!
  it('sin filtros acepta todo; cada característica filtra', () => {
    expect(discMatches(s, d, {})).toBe(true)
    expect(discMatches(s, d, { material: d.material, brand: d.brand, color: d.color, thickness: d.thickness, reference: d.reference, area: d.area })).toBe(true)
    expect(discMatches(s, d, { material: 'otro' })).toBe(false)
    expect(discMatches(s, d, { reference: 'otra' })).toBe(false)
  })

  it('el tipo se toma del disco o, si no lo tiene, de su referencia', () => {
    const ref = s.catalogs.references.find((r) => r.id === d.reference)!
    expect(discMatches(s, { ...d, type: undefined }, { dtype: ref.type })).toBe(true)
    expect(discMatches(s, { ...d, type: 'x' }, { dtype: ref.type })).toBe(ref.type === 'x')
  })
})

describe('discMatchesText', () => {
  const d = s.discs.find((x) => x.number && x.status === 'en_uso')!
  it('busca por número sin «#», por material o por quien recibe; vacío acepta todo', () => {
    expect(discMatchesText(s, d, '')).toBe(true)
    expect(discMatchesText(s, d, d.number!.replace('#', '').toLowerCase())).toBe(true)
    expect(discMatchesText(s, d, 'zzz-no-existe')).toBe(false)
  })
})

describe('existencias', () => {
  it('matchesStock: «reponer» es todo lo que no está disponible', () => {
    expect(matchesStock('bajo', 'reponer')).toBe(true)
    expect(matchesStock('agotado', 'reponer')).toBe(true)
    expect(matchesStock('disponible', 'reponer')).toBe(false)
    expect(matchesStock('bajo', 'todas')).toBe(true)
    expect(matchesStock('bajo', 'agotado')).toBe(false)
  })

  it('stockRows: agotadas primero, luego bajas, luego por nombre; y busca por texto', () => {
    const rows = stockRows(s, levels, '', 'todas')
    const rank = (st: string) => (st === 'agotado' ? 0 : st === 'bajo' ? 1 : 2)
    const ranks = rows.map((x) => rank(x.state))
    expect(ranks).toEqual(ranks.slice().sort((a, b) => a - b))
    expect(stockRows(s, levels, 'zzz-no-existe', 'todas')).toEqual([])
    const one = rows[0].r
    expect(stockRows(s, levels, one.name.toLowerCase(), 'todas').some((x) => x.r.id === one.id)).toBe(true)
    expect(stockRows(s, levels, '', 'reponer').every((x) => x.state !== 'disponible')).toBe(true)
  })

  it('inventoryKpis cuenta disponibles, en uso, retirados y referencias por reponer', () => {
    const k = inventoryKpis(levels, s.discs)
    expect(k.disponibles).toBe(levels.reduce((a, x) => a + x.qty, 0))
    expect(k.uso).toBe(s.discs.filter((d) => d.status === 'en_uso').length)
    expect(k.retirados).toBe(s.discs.filter((d) => d.status === 'retirado' || d.status === 'eliminado').length)
    expect(k.bajo).toBe(levels.filter((x) => x.state === 'bajo').length)
    expect(k.agotado).toBe(levels.filter((x) => x.state === 'agotado').length)
  })
})

describe('filterMovements', () => {
  it('filtra por periodo y referencia, y ordena del más reciente al más antiguo', () => {
    const all = filterMovements(s, {})
    expect(all).toHaveLength(s.movements.length)
    expect(all.map((m) => m.date)).toEqual(
      all
        .map((m) => m.date)
        .slice()
        .sort((a, b) => b.localeCompare(a)),
    )
    const ref = s.movements.find((m) => m.reference)!.reference
    expect(filterMovements(s, { reference: ref }).every((m) => m.reference === ref)).toBe(true)
    expect(filterMovements(s, { from: '2999-01-01' })).toEqual([])
  })

  it('un movimiento con discos se incluye si alguno cumple las características', () => {
    const m = s.movements.find((x) => x.discIds.length)!
    const d = s.discs.find((x) => x.id === m.discIds[0])!
    expect(filterMovements(s, { material: d.material }).some((x) => x.id === m.id)).toBe(true)
    expect(filterMovements(s, { material: 'otro' }).every((x) => x.discIds.length === 0)).toBe(true)
  })
})

describe('discos en uso y retirados', () => {
  it('inUseRows: el entregado más recientemente primero, con días desde la entrega', () => {
    const rows = inUseRows(
      s,
      s.discs.filter((d) => d.status === 'en_uso'),
      '2026-12-31',
    )
    const dates = rows.map((x) => x.d.deliveredAt ?? '')
    expect(dates).toEqual(dates.slice().sort((a, b) => b.localeCompare(a)))
    expect(rows.every((x) => x.days === null || x.days >= 0)).toBe(true)
  })

  it('retiredRows: el terminado más recientemente primero, con su duración', () => {
    const rows = retiredRows(
      s,
      s.discs.filter((d) => d.status === 'retirado'),
    )
    const dates = rows.map((x) => x.d.finishedAt ?? '')
    expect(dates).toEqual(dates.slice().sort((a, b) => b.localeCompare(a)))
  })
})

describe('facturas', () => {
  it('filterInvoices: por periodo y por referencia de sus líneas, la más reciente primero', () => {
    const all = filterInvoices(s, {})
    expect(all.map((i) => i.date)).toEqual(
      all
        .map((i) => i.date)
        .slice()
        .sort((a, b) => b.localeCompare(a)),
    )
    const ref = s.invoices[0].lines[0].reference
    expect(filterInvoices(s, { reference: ref }).every((i) => i.lines.some((l) => l.reference === ref))).toBe(true)
    expect(filterInvoices(s, { from: '2999-01-01' })).toEqual([])
  })

  it('invoiceSummary: discos de la factura, conteo por estado (sin ceros) y los ya numerados', () => {
    const inv = s.invoices[0]
    const sum = invoiceSummary(s, inv)
    expect(sum.units).toHaveLength(inv.unitIds.filter((id) => s.discs.some((d) => d.id === id)).length)
    expect(sum.counts.every(([, n]) => n > 0)).toBe(true)
    expect(sum.counts.reduce((a, [, n]) => a + n, 0)).toBe(sum.units.length)
    expect(sum.numbered.every((u) => u.status !== 'disponible')).toBe(true)
  })
})
