import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { applyConflictResolution, applyHistoricImport, applyReconnection, detectReconnectConflict } from './syncOps'

const base = buildSeed()
const NOW = '2026-12-15T10:00:00'

describe('applyHistoricImport', () => {
  const disc = base.discs[0]
  const batch = { id: 'IMP-T', at: NOW, source: 'Excel', fileName: 'ficticio.xlsx', found: 2, valid: 2, duplicates: 0, incomplete: 0, imported: 2, review: 0 }
  const rec = base.records[0]

  it('agrega registros, pone el lote al frente y audita', () => {
    const st = applyHistoricImport(base, [{ ...rec, id: 'R-T1' }], batch, [])
    expect(st.records.at(-1)!.id).toBe('R-T1')
    expect(st.imports[0].id).toBe('IMP-T')
    expect(st.audit.at(-1)).toMatchObject({ type: 'importacion', detail: 'Excel · ficticio.xlsx' })
  })

  it('no duplica discos cuyo id ya existe', () => {
    const st = applyHistoricImport(base, [], batch, [disc, { ...disc, id: 'D-NUEVO' }])
    expect(st.discs).toHaveLength(base.discs.length + 1)
    expect(st.discs.at(-1)!.id).toBe('D-NUEVO')
  })
})

describe('detectReconnectConflict', () => {
  const pendingRec = { ...base.records.find((r) => r.orderId)!, pendingSync: true }
  const withPending = { ...base, records: [pendingRec, ...base.records], settings: { ...base.settings, demo: { conflictOnReconnect: true } } }

  it('sin la opción de demo activada no hay conflicto', () => {
    const st = { ...withPending, settings: { ...base.settings, demo: { conflictOnReconnect: false } } }
    expect(detectReconnectConflict(st, NOW)).toBeNull()
  })

  it('sin registros pendientes no hay conflicto', () => {
    const st = {
      ...base,
      settings: { ...base.settings, demo: { conflictOnReconnect: true } },
      records: base.records.map((r) => ({ ...r, pendingSync: undefined })),
    }
    expect(detectReconnectConflict(st, NOW)).toBeNull()
  })

  it('con registro pendiente crea un conflicto abierto sobre su procedimiento', () => {
    const c = detectReconnectConflict(withPending, NOW)!
    expect(c).toMatchObject({ orderId: pendingRec.orderId, status: 'abierto', createdAt: NOW })
    expect(c.field).toContain(`Procedimiento ${pendingRec.lineId}`)
  })
})

describe('applyReconnection', () => {
  const pendingRec = { ...base.records.find((r) => r.orderId)!, pendingSync: true }
  const pendingRp = { ...base.reprocesses[0], pendingSync: true }
  const offline = { ...base, records: [pendingRec, ...base.records], reprocesses: [pendingRp, ...base.reprocesses.slice(1)], pendingOps: 2 }

  it('marca todo como sincronizado, sin duplicar, y audita la cantidad', () => {
    const st = applyReconnection(offline, null)
    expect(st.records).toHaveLength(offline.records.length)
    expect(st.records.some((r) => r.pendingSync)).toBe(false)
    expect(st.reprocesses.some((r) => r.pendingSync)).toBe(false)
    expect(st.pendingOps).toBe(0)
    expect(st.audit.at(-1)).toMatchObject({ type: 'sincronizacion', title: 'Cambios sin conexión sincronizados (2)' })
  })

  it('sin pendientes no agrega auditoría', () => {
    const st = applyReconnection(base, null)
    expect(st.audit).toHaveLength(base.audit.length)
  })

  it('agrega el conflicto al frente de la lista', () => {
    const c = { id: 'CF-T', orderId: 'x', field: 'f', local: 'l', remote: 'r', createdAt: NOW, status: 'abierto' as const }
    expect(applyReconnection(base, c).conflicts[0].id).toBe('CF-T')
  })
})

describe('applyConflictResolution', () => {
  const order = base.orders.find((o) => o.lines.some((l) => l.authorized > 0))!
  const line = order.lines.find((l) => l.authorized > 0)!
  const conflict = {
    id: 'CF-T',
    orderId: order.id,
    field: `Procedimiento ${line.id}: cantidad autorizada`,
    local: 'L',
    remote: 'R',
    createdAt: NOW,
    status: 'abierto' as const,
  }
  const st0 = { ...base, conflicts: [conflict] }
  const authorizedOf = (st: typeof base) => st.orders.find((o) => o.id === order.id)!.lines.find((l) => l.id === line.id)!.authorized

  it('local: conserva la cantidad y marca el conflicto resuelto', () => {
    const st = applyConflictResolution(st0, 'CF-T', 'local')
    expect(authorizedOf(st)).toBe(line.authorized)
    expect(st.conflicts[0]).toMatchObject({ status: 'resuelto', choice: 'local' })
    expect(st.audit.some((a) => a.type === 'conflicto' && a.title.includes('local'))).toBe(true)
  })

  it('remoto: resta una autorizada al procedimiento', () => {
    const st = applyConflictResolution(st0, 'CF-T', 'remoto')
    expect(authorizedOf(st)).toBe(line.authorized - 1)
    expect(st.conflicts[0].choice).toBe('remoto')
  })
})
