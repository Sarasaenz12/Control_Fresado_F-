import { describe, expect, it } from 'vitest'
import {
  AUDIT_ACTION_LABEL,
  auditActor,
  auditChanges,
  auditParams,
  auditRangeError,
  auditTargets,
  entityLabel,
  mergeAuditEntries,
  orderAuditTargets,
} from './historyApi'

describe('auditParams', () => {
  it('pasa la página a límite y desplazamiento, y omite los filtros vacíos', () => {
    expect(auditParams({ page: 2, pageSize: 20, action: '', from: '2026-12-01' })).toEqual({ limit: 20, offset: 40, from: '2026-12-01' })
  })

  it('incluye la acción y el día final cuando se eligen', () => {
    expect(auditParams({ page: 0, pageSize: 20, action: 'DISC_DELIVERED', to: '2026-12-19' })).toEqual({
      limit: 20,
      offset: 0,
      action: 'DISC_DELIVERED',
      to: '2026-12-19',
    })
  })
})

describe('auditRangeError', () => {
  it('rechaza un periodo con la fecha inicial después de la final, igual que el servidor', () => {
    expect(auditRangeError({ from: '2026-12-20', to: '2026-12-01' })).toBe('La fecha inicial no puede ser posterior a la final.')
  })

  it('acepta un periodo válido, abierto o vacío', () => {
    expect(auditRangeError({ from: '2026-12-01', to: '2026-12-01' })).toBeNull()
    expect(auditRangeError({ from: '2026-12-01' })).toBeNull()
    expect(auditRangeError({})).toBeNull()
  })
})

describe('nombres', () => {
  it('cada acción conocida tiene nombre y una desconocida se muestra tal cual', () => {
    expect(AUDIT_ACTION_LABEL.DISC_RETURNED).toBe('Disco devuelto')
    expect(entityLabel('Disc')).toBe('Disco')
    expect(entityLabel('Otra')).toBe('Otra')
  })

  it('sin persona, la acción la hizo el sistema', () => {
    expect(auditActor({ actorName: 'Camila' })).toBe('Camila')
    expect(auditActor({ actorName: null })).toBe('Sistema')
  })
})

describe('auditChanges', () => {
  it('el stock mínimo se nombra en palabras', () => {
    expect(auditChanges({ before: { minStock: null }, after: { minStock: 2 } })).toEqual([{ field: 'stock mínimo', before: null, after: 2 }])
  })

  it('una orden que envió el cliente dice que llegó del catálogo', () => {
    expect(auditChanges({ before: null, after: { origin: 'CATALOG' } })).toEqual([{ field: 'de dónde llegó', before: null, after: 'Del catálogo' }])
    const quote = { work: 'Corona', quote: 90000, answer: 'ACCEPTED', origin: 'CATALOG' }
    expect(auditChanges({ entity: 'Order', before: null, after: quote })[0].after).toBe('Aceptada por el cliente desde el catálogo ($90.000)')
  })

  it('un disco histórico se lee en palabras, sin lo que no se conocía', () => {
    const after = {
      series: 'NUMERIC',
      sequence: 160,
      historicalCode: null,
      status: 'RETIRED',
      area: 'LAB',
      deliveredOn: '2026-10-01',
      endedOn: null,
      notes: null,
    }
    const changes = Object.fromEntries(auditChanges({ before: null, after }).map((c) => [c.field, c.after]))
    expect(changes).toEqual({ número: '#160', estado: 'Retirado', área: 'Laboratorio', 'fecha de entrega': '01/10/2026' })
  })

  it('lista solo los campos que cambiaron, con su valor anterior y el nuevo', () => {
    expect(auditChanges({ before: { status: 'AVAILABLE', number: '#228' }, after: { status: 'IN_USE', number: '#228' } })).toEqual([
      { field: 'estado', before: 'Disponible', after: 'En uso' },
    ])
  })

  it('una creación muestra lo nuevo y una eliminación lo anterior', () => {
    expect(auditChanges({ before: null, after: { name: 'Ivoclar' } })).toEqual([{ field: 'nombre', before: null, after: 'Ivoclar' }])
    expect(auditChanges({ before: { area: 'LAB' }, after: null })).toEqual([{ field: 'área', before: 'Laboratorio', after: null }])
  })

  it('compara objetos y listas por su contenido y los convierte en texto', () => {
    expect(auditChanges({ before: { tags: ['a'] }, after: { tags: ['a'] } })).toEqual([])
    expect(auditChanges({ before: { tags: ['a'] }, after: { tags: ['a', 'b'] } })).toEqual([{ field: 'tags', before: '["a"]', after: '["a","b"]' }])
  })
})

describe('técnico de una orden en el historial', () => {
  it('dice de quién pasó a quién', () => {
    expect(auditChanges({ entity: 'Order', before: { technician: null }, after: { technician: 'Edgar' } })).toEqual([
      { field: 'técnico', before: 'Sin asignar', after: 'Edgar' },
    ])
  })
})

describe('cobro de una orden en el historial', () => {
  const change = (before: object, after: object) => auditChanges({ entity: 'Order', before: { ...before }, after: { ...after } })
  it('dice de qué trabajo cambió la cantidad, el precio y el descuento', () => {
    expect(change({ work: 'Corona', units: 3 }, { work: 'Corona', units: 2 })).toEqual([{ field: 'cantidad de «Corona»', before: 3, after: 2 }])
    expect(change({ work: 'Corona', unitPrice: 100000 }, { work: 'Carilla', unitPrice: 80000 })).toEqual([
      { field: 'trabajo', before: 'Corona', after: 'Carilla' },
      { field: 'precio', before: '$100.000', after: '$80.000' },
    ])
    expect(change({ work: 'Corona', price: null }, { work: 'Corona', price: 90000 })).toEqual([
      { field: 'precio de «Corona»', before: 'Sin precio', after: '$90.000' },
    ])
    expect(change({ discount: null }, { discount: 30000 })).toEqual([{ field: 'descuento', before: 'Sin descuento', after: '$30.000' }])
  })
})

describe('abono en el historial', () => {
  it('se lee completo, también al anularlo, y el comprobante por su nombre', () => {
    const payment = { payment: 150000, method: 'TRANSFER', paidOn: '2026-12-26' }
    const [added] = auditChanges({ entity: 'Order', before: null, after: { ...payment, reference: 'Nequi' } })
    expect(added).toMatchObject({ field: 'abono', before: null, after: expect.stringMatching(/^\$150\.000 · Transferencia · .* · Nequi$/) })
    expect(auditChanges({ entity: 'Order', before: payment, after: null })[0]).toMatchObject({ field: 'abono', after: null })
    expect(auditChanges({ entity: 'Order', before: null, after: { payment: 150000, receipt: 'pago.pdf' } })).toEqual([
      { field: 'comprobante', before: null, after: 'pago.pdf' },
    ])
  })
})

describe('cotización en el historial', () => {
  it('dice el valor anterior, el nuevo y la respuesta', () => {
    const work = 'Barra'
    expect(auditChanges({ entity: 'Order', before: { work, quote: null }, after: { work, quote: 900000 } })).toEqual([
      { field: 'cotización de «Barra»', before: 'Sin valor', after: '$900.000' },
    ])
    expect(auditChanges({ entity: 'Order', before: null, after: { work, quote: 900000, answer: 'ACCEPTED' } })).toMatchObject([
      { field: 'cotización de «Barra»', after: 'Aceptada por el cliente ($900.000)' },
    ])
  })
})

describe('cliente de una orden en el historial', () => {
  it('dice que se unió a su ficha, sin el código interno', () => {
    const change = (before: object, after: object) => auditChanges({ entity: 'Order', before: { ...before }, after: { ...after } })
    expect(change({ clientId: null, client: 'Ana' }, { clientId: 'c1', client: 'Ana' })).toEqual([{ field: 'ficha', before: 'Sin unir', after: 'Unida' }])
    expect(change({ clientId: 'c1', client: 'Ana' }, { clientId: 'c2', client: 'Luis' })).toEqual([{ field: 'cliente', before: 'Ana', after: 'Luis' }])
  })
})

describe('historial de un cliente', () => {
  it('lee los campos y el tipo en palabras', () => {
    expect(
      auditChanges({
        entity: 'Client',
        before: { type: 'DOCTOR', active: true, phone: null },
        after: { type: 'DENTAL_TECHNICIAN', active: false, phone: '300' },
      }),
    ).toEqual([
      { field: 'celular', before: null, after: '300' },
      { field: 'tipo', before: 'Doctor', after: 'Técnico' },
      { field: 'activo', before: 'Sí', after: 'No' },
    ])
  })
})

describe('historial de una orden', () => {
  it('pide lo de la orden (creación, área, pago) y lo de cada procedimiento (autorización, producción)', () => {
    expect(orderAuditTargets({ id: 'o1', procedures: [{ id: 'p1' }, { id: 'p2' }] })).toEqual([
      { entity: 'Order', entityId: 'o1' },
      { entity: 'OrderProcedure', entityId: 'p1' },
      { entity: 'OrderProcedure', entityId: 'p2' },
    ])
  })

  it('junta las listas, sin repetidos, lo más reciente primero', () => {
    const e = (id: string, occurredAt: string) => ({ id, occurredAt })
    expect(
      mergeAuditEntries([
        [e('a', '2026-12-10T10:00:00Z'), e('c', '2026-12-12T10:00:00Z')],
        [e('b', '2026-12-11T10:00:00Z'), e('a', '2026-12-10T10:00:00Z')],
      ]).map((x) => x.id),
    ).toEqual(['c', 'b', 'a'])
  })
})

describe('cambios de número de disco en la bitácora', () => {
  it('serie y secuencia se muestran como el número del disco', () => {
    expect(auditChanges({ before: { series: 'NUMERIC', sequence: 8001 }, after: { series: 'J', sequence: 77 } })).toEqual([
      { field: 'número', before: '#8001', after: 'J77' },
    ])
    expect(auditChanges({ before: null, after: { series: 'PM', sequence: 10 } })).toEqual([{ field: 'número', before: null, after: 'PM10' }])
  })
})

describe('discrepancias en la bitácora', () => {
  it('tienen nombre en español', () => {
    expect(AUDIT_ACTION_LABEL.DISCREPANCY_DETECTED).toBe('Discrepancia detectada')
    expect(AUDIT_ACTION_LABEL.DISCREPANCY_RESOLVED).toBe('Discrepancia resuelta automáticamente')
    // Estados de la orden completa (el texto o motivo viaja en `reason`).
    expect(AUDIT_ACTION_LABEL.ORDER_MISSING_INFO_MARKED).toBe('Falta información marcada')
    expect(AUDIT_ACTION_LABEL.ORDER_MISSING_INFO_CLEARED).toBe('Falta información quitada')
    expect(AUDIT_ACTION_LABEL.ORDER_CANCELLED).toBe('Orden cancelada')
    expect(AUDIT_ACTION_LABEL.ORDER_REOPENED).toBe('Orden reabierta')
    expect(entityLabel('OrderProcedure')).toBe('Procedimiento')
  })

  it('el cambio se lee como piezas válidas y estado, no como campos sueltos', () => {
    const snap = (valid: number, discrepancy: string | null) => ({ discrepancy, requested: 3, valid, difference: valid - 3 })
    expect(auditChanges({ before: snap(2, 'SHORTAGE'), after: snap(3, null) })).toEqual([
      { field: 'válidas', before: 2, after: 3 },
      { field: 'estado', before: 'Falta 1', after: 'Completo' },
    ])
    expect(auditChanges({ before: snap(4, 'EXCESS'), after: snap(0, null) })).toEqual([
      { field: 'válidas', before: 4, after: 0 },
      { field: 'estado', before: 'Sobra 1', after: 'Sin verificar' },
    ])
  })
})

describe('entrega y devolución de un disco en la bitácora', () => {
  const names = { 'u-edgar': 'Edgar' }

  it('la entrega se lee como estado y a quién se entregó, sin identificadores', () => {
    const entry = {
      before: { status: 'AVAILABLE' },
      after: { status: 'IN_USE', recipientId: 'u-edgar', deliveredById: 'u-camila' },
    }
    // Quién entregó ya sale como autor de la entrada: no se repite.
    expect(auditChanges(entry, names)).toEqual([
      { field: 'estado', before: 'Disponible', after: 'En uso' },
      { field: 'entregado a', before: null, after: 'Edgar' },
    ])
  })

  it('si no se conoce a la persona no muestra el identificador', () => {
    expect(auditChanges({ before: null, after: { recipientId: 'u-x' } })).toEqual([{ field: 'entregado a', before: null, after: 'Usuario no disponible' }])
  })

  it('la devolución se lee como estado, resultado y fecha final', () => {
    const entry = { before: { status: 'IN_USE' }, after: { status: 'RETIRED', outcome: 'EXHAUSTED', endDate: '2026-12-20' } }
    expect(auditChanges(entry)).toEqual([
      { field: 'estado', before: 'En uso', after: 'Retirado' },
      { field: 'resultado', before: null, after: 'Agotado, retirar' },
      { field: 'fecha final', before: null, after: '20/12/2026' },
    ])
  })
})

describe('auditChanges · productos', () => {
  it('dice de qué público es cada cambio y lee los precios en pesos', () => {
    expect(auditChanges({ before: { audience: 'DOCTOR', price: 255000 }, after: { audience: 'DOCTOR', price: null } })).toEqual([
      { field: 'precio (Doctor)', before: '$255.000', after: 'A cotizar' },
    ])
    expect(auditChanges({ before: { audience: 'PUBLIC', active: true }, after: { audience: 'PUBLIC', active: false } })).toEqual([
      { field: 'se ofrece (Público)', before: 'Sí', after: 'No' },
    ])
    expect(auditChanges({ before: { audience: 'DOCTOR', facts: [] }, after: { audience: 'DOCTOR', facts: ['Uno', 'Dos'] } })).toEqual([
      { field: 'detalles (Doctor)', before: '', after: 'Uno, Dos' },
    ])
    expect(auditChanges({ before: { category: 'CROWN' }, after: { category: 'VENEER' } })).toEqual([
      { field: 'categoría', before: 'Coronas', after: 'Carillas' },
    ])
    expect(auditChanges({ before: { questions: 'CROWN' }, after: { questions: 'QUANTITY' } })).toEqual([
      { field: 'qué se pregunta', before: 'Dientes, diente o implante, encía, apoyos y color', after: 'Solo la cantidad' },
    ])
    expect(auditChanges({ before: { aestheticLevel: 4 }, after: { aestheticLevel: null } })).toEqual([{ field: 'estrellas', before: 4, after: null }])
    expect(auditChanges({ before: { hasPhoto: false }, after: { hasPhoto: true } })).toEqual([{ field: 'tiene foto', before: 'No', after: 'Sí' }])
  })
})

describe('trabajos de una orden en el historial', () => {
  it('dice cómo estaba y cómo quedó', () => {
    expect(auditChanges({ entity: 'Order', before: { work: 'Corona · 1 pieza · color A1' }, after: { work: 'Corona · 1 pieza · color A2' } })).toEqual([
      { field: 'trabajo', before: 'Corona · 1 pieza · color A1', after: 'Corona · 1 pieza · color A2' },
    ])
  })
})

describe('auditChanges · sin códigos internos', () => {
  const refs = { order: { number: '00026', works: { p1: 'Corona' } }, discs: { d1: '#161' }, suppliers: { s1: 'Proveedor Demo' }, missing: '…' }
  const read = (after: Record<string, unknown>, before: Record<string, unknown> | null = null, r?: typeof refs) =>
    Object.fromEntries(auditChanges({ before, after }, {}, r).map((c) => [c.field, c.after]))

  it('un reproceso dice la orden, el trabajo, el disco y las piezas', () => {
    const after = { orderId: 'o1', procedureId: 'p1', originalVerificationId: 'v1', discId: 'd1', pieces: 1 }
    expect(read(after, null, refs)).toEqual({ orden: '00026', trabajo: 'Corona', disco: '#161', piezas: 1 })
    expect(read(after)).toEqual({ orden: 'No disponible', trabajo: 'No disponible', disco: 'No disponible', piezas: 1 })
    expect(auditTargets({ before: null, after })).toEqual({ orderId: 'o1', disc: true, supplier: false, reference: false })
  })

  it('un ingreso dice el proveedor; los estados y los sí o no van en palabras', () => {
    expect(read({ supplierId: 's1', invoiceNumber: 'V-1', discs: 3 }, null, refs)).toEqual({ proveedor: 'Proveedor Demo', factura: 'V-1', discos: 3 })
    expect(read({ state: 'READY', orderId: 'o1' }, { state: 'RECEIVED' }, refs)).toEqual({ producción: 'Lista', orden: '00026' })
    expect(read({ cancelled: true, missingInfo: null }, { cancelled: false, missingInfo: null })).toEqual({ cancelada: 'Sí' })
    expect(read({ areaWarning: false, reverted: true }, { reverted: false })).toEqual({ revertido: 'Sí' })
    expect(read({ number: '00026', area: 'LAB', priority: 'PRIME', procedures: 2 })).toEqual({
      número: '00026',
      área: 'Laboratorio',
      prioridad: 'Prime',
      trabajos: 2,
    })
    expect(read({ role: 'RECEPTION', active: true })).toEqual({ rol: 'Recepción', activo: 'Sí' })
    expect(read({ kind: 'BRAND', name: 'Aidite' })).toEqual({ clase: 'Marca', nombre: 'Aidite' })
    expect(read({ paymentStatus: 'PAID' }, { paymentStatus: 'PENDING' })).toEqual({ pago: 'Pagado' })
  })
})

describe('papeles en el historial', () => {
  it('una factura dice su versión y su total', () => {
    const [change] = auditChanges({ entity: 'Order', before: null, after: { version: 2, total: 300000 } })
    expect(change.field).toBe('factura')
    expect(change.after).toMatch(/^Versión 2 · .*300\.000/)
  })

  it('los datos de VANTIA y el código del cliente se leen en palabras', () => {
    const fields = (entity: string, after: Record<string, unknown>) => auditChanges({ entity, before: null, after }).map((c) => c.field)
    expect(fields('LabProfile', { phone: '300', address: 'Calle Demo', footerNote: 'Nota' })).toEqual(['celular', 'dirección', 'nota de la factura'])
    expect(fields('Client', { code: 'CD001', name: 'Ana' })).toEqual(['código', 'nombre'])
  })
})

describe('lo que pide el cliente en el historial', () => {
  it('dice qué cambió sin decir quién es el paciente', () => {
    const changes = auditChanges({
      entity: 'Order',
      before: { paymentMethod: null },
      after: { paymentMethod: 'CASH', patient: 'WRITTEN', observations: 'CLEARED' },
    })
    expect(changes.map((c) => [c.field, c.after])).toEqual([
      ['medio de pago', 'Efectivo'],
      ['paciente', 'Se escribió o cambió'],
      ['observaciones', 'Se quitó'],
    ])
    expect(changes[0].before).toBe('Sin definir')
  })
  it('nombra el archivo por su número', () => {
    expect(auditChanges({ entity: 'Order', before: { file: 2 }, after: null })).toEqual([{ field: 'archivo', before: 'Archivo 2', after: null }])
  })
})
