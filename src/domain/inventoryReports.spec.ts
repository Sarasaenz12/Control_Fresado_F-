import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { stockLevels } from './inventory'
import { consumptionTable, cycleRows, filterStockLevels, mergeFlow, monthlyProduction } from './inventoryReports'

const s = buildSeed()

describe('filterStockLevels', () => {
  it('sin filtros devuelve todas las referencias activas', () => {
    expect(filterStockLevels(s, {})).toHaveLength(stockLevels(s).length)
  })

  it('filtra por referencia, material, marca, tipo, color y altura', () => {
    const r = s.catalogs.references.find((x) => x.active)!
    expect(filterStockLevels(s, { reference: r.id }).map((x) => x.r.id)).toEqual([r.id])
    expect(filterStockLevels(s, { material: r.material }).every((x) => x.r.material === r.material)).toBe(true)
    expect(filterStockLevels(s, { brand: r.brand }).every((x) => x.r.brand === r.brand)).toBe(true)
    expect(filterStockLevels(s, { dtype: r.type }).every((x) => x.r.type === r.type)).toBe(true)
    expect(filterStockLevels(s, { color: r.color }).every((x) => x.r.color === r.color)).toBe(true)
    expect(filterStockLevels(s, { thickness: r.thickness }).every((x) => x.r.thickness === r.thickness)).toBe(true)
  })

  it('combina filtros incompatibles en vacío', () => {
    const [a, b] = s.catalogs.references.filter((x) => x.active && x.material !== s.catalogs.references[0].material)
    expect(filterStockLevels(s, { reference: s.catalogs.references.find((x) => x.active)!.id, material: (a ?? b).material })).toEqual([])
  })
})

describe('consumptionTable', () => {
  const deliveries = s.movements.filter((m) => m.type === 'entrega' && m.reference)

  it('suma las entregas por referencia y mes, de mayor a menor total', () => {
    const t = consumptionTable(s, {}, 3)
    expect(t.length).toBeGreaterThan(0)
    const totals = t.map((x) => x.total)
    expect(totals).toEqual(totals.slice().sort((a, b) => b - a))
    const totalQty = deliveries.filter((m) => s.catalogs.references.some((r) => r.id === m.reference)).reduce((a, m) => a + m.qty, 0)
    expect(t.reduce((a, x) => a + x.total, 0)).toBe(totalQty)
  })

  it('el promedio mensual divide por la cantidad de meses (mínimo 1) con un decimal', () => {
    const t = consumptionTable(s, {}, 4)
    for (const x of t) expect(x.avg).toBe(Math.round((x.total / 4) * 10) / 10)
    expect(consumptionTable(s, {}, 0)[0].avg).toBe(consumptionTable(s, {}, 1)[0].total)
  })

  it('respeta el rango de fechas y el área', () => {
    expect(consumptionTable(s, { from: '2999-01-01' }, 1)).toEqual([])
    const m = deliveries[0]
    const withArea = consumptionTable(s, { area: m.area }, 1)
    expect(withArea.reduce((a, x) => a + x.total, 0)).toBeLessThanOrEqual(consumptionTable(s, {}, 1).reduce((a, x) => a + x.total, 0))
  })
})

describe('mergeFlow', () => {
  it('une ingresos y salidas por periodo, ordenado, con 0 donde falta', () => {
    const rows = mergeFlow(
      [{ key: '2026-02', label: 'feb', value: 5 }],
      [
        { key: '2026-01', label: 'ene', value: 2 },
        { key: '2026-02', label: 'feb', value: 1 },
      ],
    )
    expect(rows).toEqual([
      { label: 'ene', Ingresos: 0, Salidas: 2 },
      { label: 'feb', Ingresos: 5, Salidas: 1 },
    ])
  })
})

describe('cycleRows', () => {
  const NOW = '2026-12-15'

  it('lista solo discos que ya salieron de existencias y tuvieron trabajo, de más a menos unidades', () => {
    const r = cycleRows(s, {}, NOW)
    expect(r.every((x) => x.d.status !== 'disponible' && (x.units > 0 || x.reps > 0))).toBe(true)
    const units = r.map((x) => x.units)
    expect(units).toEqual(units.slice().sort((a, b) => b - a))
  })

  it('filtra por material y por rango de fechas', () => {
    const all = cycleRows(s, {}, NOW)
    const mat = all[0].d.material
    expect(cycleRows(s, { material: mat }, NOW).every((x) => x.d.material === mat)).toBe(true)
    expect(cycleRows(s, { from: '2999-01-01' }, NOW)).toEqual([])
  })

  it('los días de uso de un disco en uso llegan hasta la fecha dada', () => {
    const inUse = cycleRows(s, {}, NOW).find((x) => x.d.status === 'en_uso' && x.d.deliveredAt)
    if (inUse) expect(inUse.days).toBeGreaterThanOrEqual(0)
  })
})

describe('monthlyProduction', () => {
  const rec = s.records.find((r) => !r.voided && r.milledAt)!
  const month = rec.milledAt!.slice(0, 7)

  it('genera una fila por día del mes', () => {
    expect(monthlyProduction(s, '2026-02', 'physical').rows).toHaveLength(28)
    expect(monthlyProduction(s, '2028-02', 'physical').rows).toHaveLength(29)
  })

  it('«valid» cuenta unidades de registros; «physical» suma además los reprocesos; «records» cuenta registros', () => {
    const valid = monthlyProduction(s, month, 'valid').total
    const physical = monthlyProduction(s, month, 'physical').total
    const records = monthlyProduction(s, month, 'records').total
    const expectedValid = s.records.filter((r) => !r.voided && r.milledAt?.startsWith(month)).reduce((a, r) => a + r.qty, 0)
    expect(valid).toBe(expectedValid)
    expect(physical).toBeGreaterThanOrEqual(valid)
    expect(records).toBe(s.records.filter((r) => !r.voided && r.milledAt?.startsWith(month)).length)
  })

  it('sin unidad confirmada no calcula valores', () => {
    const r = monthlyProduction(s, month, undefined)
    expect(r.rows.every((x) => x.fresado === null)).toBe(true)
    expect(r.total).toBe(0)
  })

  it('cuenta aparte los registros del mes sin fecha de fresado', () => {
    const st = { ...s, records: [{ ...rec, id: 'R-SF', milledAt: undefined, registeredAt: month + '-10T10:00:00' }, ...s.records] }
    expect(monthlyProduction(st, month, 'valid').sinFecha).toBe(monthlyProduction(s, month, 'valid').sinFecha + 1)
  })

  it('ignora registros y reprocesos anulados', () => {
    const st = { ...s, records: s.records.map((r) => ({ ...r, voided: { at: 'x', reason: 'y' } })), reprocesses: [] }
    expect(monthlyProduction(st, month, 'physical').total).toBe(0)
  })
})
