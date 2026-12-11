import { describe, expect, it } from 'vitest'
import { crearEstado, disco, linea, orden, registro } from '../test/estado'
import {
  diffLabel,
  discAreaWarning,
  isMillable,
  lineStatus,
  orderProgress,
  orderStatus,
  physicalQty,
  reconcileDiscrepancies,
  recordsOfDisc,
  requiresMilling,
  validQty,
} from './rules'

describe('lineStatus', () => {
  it('sin fresado requerido → no_requiere', () => {
    const s = crearEstado()
    expect(lineStatus(s, linea({ procedure: 'modelo' }))).toBe('no_requiere')
  })

  it('el procedimiento rechazado sale del flujo', () => {
    expect(lineStatus(crearEstado(), linea({ authStatus: 'rechazado' }))).toBe('rechazado')
  })

  it('pendiente de cotización espera aunque haya registros', () => {
    const s = crearEstado({ records: [registro()] })
    expect(lineStatus(s, linea({ authStatus: 'pendiente_cotizacion' }))).toBe('pendiente_cotizacion')
  })

  it('sin registros → pendiente', () => {
    expect(lineStatus(crearEstado(), linea())).toBe('pendiente')
  })

  it('unidades válidas = autorizadas → verificado', () => {
    const s = crearEstado({ records: [registro({ qty: 3 })] })
    expect(lineStatus(s, linea())).toBe('verificado')
  })

  it('unidades distintas a las autorizadas → discrepancia', () => {
    const s = crearEstado({ records: [registro({ qty: 2 })] })
    expect(lineStatus(s, linea())).toBe('discrepancia')
  })

  it('un registro anulado no cuenta', () => {
    const s = crearEstado({ records: [registro({ qty: 3, voided: { at: 'x', reason: 'y' } })] })
    expect(lineStatus(s, linea())).toBe('pendiente')
  })
})

describe('cantidades', () => {
  it('los reprocesos suman a las físicas pero no a las válidas', () => {
    const s = crearEstado({
      records: [registro({ qty: 2 })],
      reprocesses: [{ id: 'P1', orderId: '00001', lineId: 'L1', discId: 'D1', qty: 1, date: '2026-01-07' } as never],
    })
    expect(validQty(s, linea())).toBe(2)
    expect(physicalQty(s, linea())).toBe(3)
  })

  it('isMillable exige autorizado y fresado requerido', () => {
    const s = crearEstado()
    expect(isMillable(s, linea())).toBe(true)
    expect(isMillable(s, linea({ authStatus: 'pendiente_cotizacion' }))).toBe(false)
    expect(isMillable(s, linea({ procedure: 'modelo' }))).toBe(false)
  })

  it('requiresMilling por defecto es true para un procedimiento desconocido', () => {
    expect(requiresMilling(crearEstado(), 'desconocido')).toBe(true)
  })
})

describe('orderStatus', () => {
  it('solo rechazados o sin fresado → no_requiere', () => {
    const o = orden([linea({ authStatus: 'rechazado' })])
    expect(orderStatus(crearEstado(), o)).toBe('no_requiere')
  })

  it('corona verificada y puente pendiente de cotización: parcial, no completa', () => {
    const o = orden([linea(), linea({ id: 'L2', authStatus: 'pendiente_cotizacion' })])
    const s = crearEstado({ orders: [o], records: [registro({ qty: 3 })] })
    expect(orderStatus(s, o)).toBe('parcial')
  })

  it('todo verificado y sin pendientes de cotización → completa', () => {
    const o = orden([linea()])
    const s = crearEstado({ orders: [o], records: [registro({ qty: 3 })] })
    expect(orderStatus(s, o)).toBe('completa')
  })

  it('un rechazado no impide completar la orden', () => {
    const o = orden([linea(), linea({ id: 'L2', authStatus: 'rechazado' })])
    const s = crearEstado({ orders: [o], records: [registro({ qty: 3 })] })
    expect(orderStatus(s, o)).toBe('completa')
  })

  it('una línea con discrepancia marca la orden con discrepancias', () => {
    const o = orden([linea()])
    const s = crearEstado({ orders: [o], records: [registro({ qty: 1 })] })
    expect(orderStatus(s, o)).toBe('discrepancias')
  })

  it('sin registros → pendiente', () => {
    const o = orden([linea()])
    expect(orderStatus(crearEstado({ orders: [o] }), o)).toBe('pendiente')
  })
})

describe('orderProgress', () => {
  it('calcula porcentaje sobre las líneas fresables', () => {
    const o = orden([linea(), linea({ id: 'L2' })])
    const s = crearEstado({ orders: [o], records: [registro({ qty: 3 })] })
    const p = orderProgress(s, o)
    expect(p.totalLines).toBe(2)
    expect(p.verifiedLines).toBe(1)
    expect(p.pct).toBe(50)
    expect(p.valid).toBe(3)
  })

  it('cuenta las líneas pendientes de cotización', () => {
    const o = orden([linea({ authStatus: 'pendiente_cotizacion' })])
    expect(orderProgress(crearEstado({ orders: [o] }), o).quoting).toBe(1)
  })

  it('sin líneas fresables el avance es 100 %', () => {
    const o = orden([linea({ procedure: 'modelo' })])
    expect(orderProgress(crearEstado({ orders: [o] }), o).pct).toBe(100)
  })
})

describe('reconcileDiscrepancies', () => {
  const ahora = '2026-02-01T09:00:00'

  it('crea una discrepancia de faltante', () => {
    const o = orden([linea()])
    const s = crearEstado({ orders: [o], records: [registro({ qty: 2 })] })
    const r = reconcileDiscrepancies(s, ahora)
    expect(r.discrepancies).toHaveLength(1)
    expect(r.discrepancies[0]).toMatchObject({ type: 'faltante', authorized: 3, milled: 2, status: 'abierta' })
    expect(r.audit).toHaveLength(1)
  })

  it('crea una de excedente', () => {
    const o = orden([linea()])
    const s = crearEstado({ orders: [o], records: [registro({ qty: 5 })] })
    expect(reconcileDiscrepancies(s, ahora).discrepancies[0].type).toBe('excedente')
  })

  it('la resuelve sola cuando las unidades coinciden', () => {
    const o = orden([linea()])
    const abierta = reconcileDiscrepancies(crearEstado({ orders: [o], records: [registro({ qty: 2 })] }), ahora)
    const corregido = { ...abierta, records: [registro({ qty: 3 })] }
    const r = reconcileDiscrepancies(corregido, ahora)
    expect(r.discrepancies[0].status).toBe('resuelta')
  })

  it('un procedimiento pendiente de cotización o rechazado no genera discrepancia', () => {
    for (const authStatus of ['pendiente_cotizacion', 'rechazado'] as const) {
      const o = orden([linea({ authStatus })])
      const s = crearEstado({ orders: [o], records: [registro({ qty: 1 })] })
      expect(reconcileDiscrepancies(s, ahora).discrepancies).toHaveLength(0)
    }
  })

  it('cierra la abierta si el procedimiento pasa a rechazado', () => {
    const o = orden([linea()])
    const abierta = reconcileDiscrepancies(crearEstado({ orders: [o], records: [registro({ qty: 2 })] }), ahora)
    const rechazada = { ...abierta, orders: [orden([linea({ authStatus: 'rechazado' })])] }
    expect(reconcileDiscrepancies(rechazada, ahora).discrepancies[0].status).toBe('resuelta')
  })

  it('actualiza la abierta cuando cambian las unidades', () => {
    const o = orden([linea()])
    const abierta = reconcileDiscrepancies(crearEstado({ orders: [o], records: [registro({ qty: 2 })] }), ahora)
    const r = reconcileDiscrepancies({ ...abierta, records: [registro({ qty: 1 })] }, ahora)
    expect(r.discrepancies).toHaveLength(1)
    expect(r.discrepancies[0].milled).toBe(1)
  })
})

describe('utilidades', () => {
  it('diffLabel', () => {
    expect(diffLabel(3, 3)).toBe('0')
    expect(diffLabel(3, 5)).toBe('+2')
    expect(diffLabel(3, 1)).toBe('-2')
  })

  it('discAreaWarning avisa si los discos son de áreas distintas', () => {
    const s = crearEstado({ discs: [disco({ id: 'A', area: 'lab' }), disco({ id: 'B', area: 'clinica' })] })
    expect(discAreaWarning(s, ['A', 'B'])).toBe(true)
    expect(discAreaWarning(s, ['A'])).toBe(false)
  })

  it('recordsOfDisc ignora anulados', () => {
    const s = crearEstado({ records: [registro(), registro({ id: 'R2', voided: { at: 'x', reason: 'y' } })] })
    expect(recordsOfDisc(s, 'D1')).toHaveLength(1)
  })
})
