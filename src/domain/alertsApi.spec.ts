import { describe, expect, it } from 'vitest'
import { buildAlerts, type AlertSources } from './alertsApi'

const none: AlertSources = { late: [], unassigned: 0, review: 0, discrepancies: [], documents: 0, restock: [] }

describe('avisos de la campana', () => {
  it('sin nada pendiente no hay avisos', () => {
    expect(buildAlerts(none)).toEqual([])
  })

  it('primero lo urgente, y cada aviso lleva a donde se resuelve', () => {
    const alerts = buildAlerts({
      late: [{ orderId: 'o27', orderNumber: '00027', client: 'Dra. Demo', dueDate: '2026-12-21', procedures: 1 }],
      unassigned: 3,
      review: 2,
      discrepancies: [{ orderId: 'o26', orderNumber: '00026', client: 'Clínica Demo', detail: 'Corona: falta 1' }],
      documents: 1,
      restock: [
        { referenceId: 'r1', name: '98×16 A3', material: 'PMMA', available: 1 },
        { referenceId: 'r2', name: '98×18 A2', material: 'Zirconio', available: 0 },
      ],
    })
    expect(alerts.map((a) => [a.urgent, a.title, a.href])).toEqual([
      [true, 'Atrasada: 00027 · Dra. Demo', '/ordenes/o27'],
      [true, 'Discrepancia: 00026 · Clínica Demo', '/ordenes/o26'],
      [true, '3 órdenes sin asignar', '/produccion?tecnico=ninguno'],
      [true, 'Agotado: Zirconio 98×18 A2', '/inventario?ingreso=r2'],
      [false, '2 órdenes por revisar', '/ordenes/por-revisar'],
      [false, '1 PDF sin asociar a una orden', '/ordenes/revision'],
      [false, 'Stock bajo: PMMA 98×16 A3', '/inventario?ingreso=r1'],
    ])
    expect(alerts[1].detail).toBe('Corona: falta 1')
  })
})
