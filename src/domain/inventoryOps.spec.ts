import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { stockByReference } from './inventory'
import { today } from './labels'
import { applyIntake } from './inventoryOps'

const base = buildSeed()
const ref1 = base.catalogs.references.find((r) => r.active)!
const ref2 = base.catalogs.references.find((r) => r.active && r.id !== ref1.id)!
const PAST = '2026-01-10'
const ok = (p: Parameters<typeof applyIntake>[1], st = base) => {
  const r = applyIntake(st, p)
  if ('error' in r) throw new Error(r.error)
  return r
}

describe('applyIntake · validaciones', () => {
  const err = (p: Partial<Parameters<typeof applyIntake>[1]>) =>
    (applyIntake(base, { date: PAST, lines: [{ reference: ref1.id, qty: 1 }], ...p }) as { error: string }).error

  it('exige fecha, no futura', () => {
    expect(err({ date: '' })).toBe('Indica la fecha de ingreso.')
    expect(err({ date: '2999-01-01' })).toBe('La fecha de ingreso no puede ser futura.')
  })
  it('exige al menos una línea con referencia', () => {
    expect(err({ lines: [] })).toBe('Agrega al menos una referencia.')
    expect(err({ lines: [{ reference: '', qty: 1 }] })).toBe('Selecciona la referencia de cada fila.')
  })
  it('la cantidad debe ser un entero mayor que 0', () => {
    for (const qty of [0, -1, 1.5]) expect(err({ lines: [{ reference: ref1.id, qty }] })).toBe('La cantidad recibida debe ser un número entero mayor que 0.')
  })
  it('no admite la misma referencia repetida', () => {
    expect(
      err({
        lines: [
          { reference: ref1.id, qty: 1 },
          { reference: ref1.id, qty: 2 },
        ],
      }),
    ).toMatch(/referencias repetidas/)
  })
})

describe('applyIntake · efecto', () => {
  it('crea una unidad disponible por disco y sube las existencias de cada referencia', () => {
    const before1 = stockByReference(base).get(ref1.id) ?? 0
    const before2 = stockByReference(base).get(ref2.id) ?? 0
    const { state, units } = ok({
      date: PAST,
      lines: [
        { reference: ref1.id, qty: 2 },
        { reference: ref2.id, qty: 1 },
      ],
    })
    expect(units).toBe(3)
    expect(state.discs).toHaveLength(base.discs.length + 3)
    const created = state.discs.slice(base.discs.length)
    expect(created.every((d) => d.status === 'disponible' && d.origin === 'ingreso' && d.receivedAt === PAST)).toBe(true)
    expect(new Set(state.discs.map((d) => d.id)).size).toBe(state.discs.length) // ids internos sin repetir
    expect(stockByReference(state).get(ref1.id)).toBe(before1 + 2)
    expect(stockByReference(state).get(ref2.id)).toBe(before2 + 1)
  })

  it('registra un movimiento por referencia, la factura con sus unidades y un evento de auditoría', () => {
    const { state } = ok({ date: PAST, number: ' F-100 ', supplier: 'Proveedor de prueba', lines: [{ reference: ref1.id, qty: 2 }] })
    const move = state.movements.at(-1)!
    expect(move).toMatchObject({ type: 'ingreso', reference: ref1.id, qty: 2, fromStatus: null, toStatus: 'disponible', date: PAST })
    const invoice = state.invoices.at(-1)!
    expect(invoice).toMatchObject({ number: 'F-100', supplier: 'Proveedor de prueba', date: PAST, source: 'app' })
    expect(invoice.unitIds).toHaveLength(2)
    expect(move.invoiceId).toBe(invoice.id)
    expect(state.audit.at(-1)).toMatchObject({ type: 'inventario', title: 'Ingreso registrado: 2 discos' })
    expect(state.audit.at(-1)!.detail).toContain('Factura F-100')
  })

  it('un proveedor nuevo entra al catálogo; uno conocido (sin importar mayúsculas) se reutiliza', () => {
    const first = ok({ date: PAST, supplier: 'Proveedor Nuevo', lines: [{ reference: ref1.id, qty: 1 }] }).state
    expect(first.catalogs.suppliers).toHaveLength(base.catalogs.suppliers.length + 1)
    const again = ok({ date: PAST, supplier: 'PROVEEDOR NUEVO', lines: [{ reference: ref1.id, qty: 1 }] }, first).state
    expect(again.catalogs.suppliers).toHaveLength(first.catalogs.suppliers.length)
  })

  it('no repite una factura del mismo proveedor, pero sí el mismo número de otro proveedor', () => {
    const first = ok({ date: PAST, number: 'F-7', supplier: 'Uno', lines: [{ reference: ref1.id, qty: 1 }] }).state
    const dup = applyIntake(first, { date: PAST, number: 'f-7', supplier: 'UNO', lines: [{ reference: ref1.id, qty: 1 }] })
    expect((dup as { error: string }).error).toBe('La factura f-7 ya está registrada para UNO.')
    expect('state' in applyIntake(first, { date: PAST, number: 'F-7', supplier: 'Otro', lines: [{ reference: ref1.id, qty: 1 }] })).toBe(true)
  })

  it('no modifica el estado recibido', () => {
    const snapshot = JSON.stringify(base)
    ok({ date: PAST, supplier: 'X', number: 'N-1', lines: [{ reference: ref1.id, qty: 3 }] })
    expect(JSON.stringify(base)).toBe(snapshot)
  })
})

// ---------- Entrega, asignación de número y devolución ----------
import { availableUnits, numberError } from './inventory'
import { applyDelivery, applyNumberAssignment, applyReturn } from './inventoryOps'

const stocked = base.catalogs.references.find((r) => r.active && availableUnits(base, r.id).length >= 2)!
const FREE = ['98001', '98002']
const delivery = (over: Partial<Parameters<typeof applyDelivery>[1]> = {}) => ({
  reference: stocked.id,
  numbers: [FREE[0]],
  date: today(),
  recipient: ' Edgar ',
  area: 'laboratorio',
  ...over,
})
const derr = (over: Partial<Parameters<typeof applyDelivery>[1]> = {}, st = base) => (applyDelivery(st, delivery(over)) as { error: string }).error
const dok = (over: Partial<Parameters<typeof applyDelivery>[1]> = {}, st = base) => {
  const r = applyDelivery(st, delivery(over))
  if ('error' in r) throw new Error(r.error)
  return r
}

describe('applyDelivery', () => {
  it('los números de prueba están libres', () => {
    expect(FREE.map((n) => numberError(base, n))).toEqual([null, null])
  })

  it('valida referencia, cantidad, existencias, fecha, área y persona', () => {
    expect(derr({ reference: 'nope' })).toBe('Selecciona la referencia que se entregará.')
    expect(derr({ numbers: [] })).toBe('La cantidad a entregar debe ser al menos 1.')
    const have = availableUnits(base, stocked.id).length
    expect(derr({ numbers: Array.from({ length: have + 1 }, (_, i) => String(98100 + i)) })).toContain(`Solo hay ${have} disco(s)`)
    expect(derr({ date: '' })).toBe('Indica la fecha de entrega.')
    expect(derr({ date: '2999-01-01' })).toBe('La fecha de entrega no puede ser futura.')
    expect(derr({ area: '' })).toBe('Selecciona el área: clínica o laboratorio.')
    expect(derr({ recipient: '  ' })).toBe('Indica la persona que recibe el disco.')
  })

  it('rechaza números repetidos en la misma entrega y los ya asignados a otro disco', () => {
    expect(derr({ numbers: [FREE[0], FREE[0]] })).toMatch(/repetidos/)
    const taken = base.discs.find((d) => d.number && /^#\d+$/.test(d.number))!.number!
    expect(derr({ numbers: [taken] })).toBeTruthy()
  })

  it('entrega: los discos pasan a en uso con su número, baja lo disponible y queda movimiento y auditoría', () => {
    const before = availableUnits(base, stocked.id).length
    const { state, remaining } = dok({ numbers: FREE })
    expect(remaining).toBe(before - 2)
    expect(availableUnits(state, stocked.id)).toHaveLength(before - 2)
    const delivered = state.discs.filter((d) => d.number && FREE.map((n) => '#' + n).includes(d.number))
    expect(delivered).toHaveLength(2)
    expect(delivered.every((d) => d.status === 'en_uso' && d.deliveredAt === today() && d.deliveredTo === 'Edgar' && d.area === 'laboratorio')).toBe(true)
    expect(state.movements.at(-1)).toMatchObject({ type: 'entrega', qty: 2, fromStatus: 'disponible', toStatus: 'en_uso', recipient: 'Edgar' })
    expect(state.audit.at(-1)!.title).toContain('Entrega a Edgar: 2 ×')
  })

  it('no modifica el estado recibido', () => {
    const snapshot = JSON.stringify(base)
    dok()
    expect(JSON.stringify(base)).toBe(snapshot)
  })
})

describe('applyNumberAssignment', () => {
  const inUse = dok({ numbers: [FREE[0]] }).state
  const disc = inUse.discs.find((d) => d.number === '#' + FREE[0])!

  it('corrige el número, deja movimiento de asignación y guarda el anterior', () => {
    const r = applyNumberAssignment(inUse, disc.id, FREE[1], 'typo')
    if ('error' in r) throw new Error(r.error)
    expect(r.state.discs.find((d) => d.id === disc.id)!.number).toBe('#' + FREE[1])
    expect(r.state.movements.at(-1)).toMatchObject({ type: 'asignacion', number: '#' + FREE[1] })
    expect(r.state.movements.at(-1)!.notes).toContain(`Número anterior: #${FREE[0]}`)
    expect(r.state.audit.at(-1)).toMatchObject({ before: '#' + FREE[0], after: '#' + FREE[1] })
  })
  it('errores: disco inexistente, número inválido o igual al actual', () => {
    expect((applyNumberAssignment(inUse, 'nope', FREE[1]) as { error: string }).error).toBe('El disco no existe.')
    expect((applyNumberAssignment(inUse, disc.id, FREE[0]) as { error: string }).error).toBe('El disco ya tiene ese número.')
    expect((applyNumberAssignment(inUse, disc.id, 'abc') as { error: string }).error).toBeTruthy()
  })
})

describe('applyReturn', () => {
  const inUse = dok({ numbers: [FREE[0]] }).state
  const disc = inUse.discs.find((d) => d.number === '#' + FREE[0])!
  const ret = (over: Partial<Parameters<typeof applyReturn>[1]> = {}, st = inUse) => applyReturn(st, { discId: disc.id, finishedAt: today(), ...over })

  it('el disco pasa a retirado con fecha final y no vuelve a las existencias', () => {
    const r = ret({ reason: 'Agotado' })
    if ('error' in r) throw new Error(r.error)
    const d = r.state.discs.find((x) => x.id === disc.id)!
    expect(d).toMatchObject({ status: 'retirado', finishedAt: today(), retireReason: 'Agotado' })
    expect(availableUnits(r.state, stocked.id)).toHaveLength(availableUnits(inUse, stocked.id).length)
    expect(r.state.movements.at(-1)).toMatchObject({ type: 'devolucion', fromStatus: 'en_uso', toStatus: 'retirado' })
  })
  it('valida disco, estado, fecha final obligatoria, no anterior a la entrega ni futura', () => {
    const e = (r: ReturnType<typeof ret>) => (r as { error: string }).error
    expect(e(ret({ discId: 'nope' }))).toBe('Selecciona el disco devuelto.')
    expect(e(ret({ finishedAt: '' }))).toBe('Indica la fecha final de utilización.')
    expect(e(ret({ finishedAt: '2000-01-01' }))).toMatch(/anterior a la fecha de entrega/)
    expect(e(ret({ finishedAt: '2999-01-01' }))).toBe('La fecha final no puede ser posterior a hoy.')
    const after = ret() as { state: typeof base }
    expect(e(ret({}, after.state))).toMatch(/no está en utilización/)
  })
})

// ---------- Corrección de movimientos e importación ----------
import { applyInventoryImport, applyMovementCorrection } from './inventoryOps'
import type { ImportBatch } from '../models/types'

describe('applyMovementCorrection', () => {
  const delivered = dok({ numbers: [FREE[0]], recipient: 'Edgar' }).state
  const move = delivered.movements.at(-1)!
  const fix = (changes: Parameters<typeof applyMovementCorrection>[2], why = 'Se escribió mal', st = delivered, id = move.id) =>
    applyMovementCorrection(st, id, changes, why)
  const e = (r: ReturnType<typeof fix>) => (r as { error: string }).error

  it('valida movimiento, justificación y fecha', () => {
    expect(e(fix({}, 'x', delivered, 'nope'))).toBe('Movimiento no encontrado.')
    expect(e(fix({ recipient: 'Otra' }, 'abcd'))).toBe('La justificación es obligatoria (mínimo 5 caracteres).')
    expect(e(fix({ date: '2999-01-01' }))).toBe('La fecha no puede ser futura.')
    expect(e(fix({ date: '2000-01-01' }))).toMatch(/anterior al ingreso/)
    expect(e(fix({ recipient: '  ' }))).toBe('Indica la persona que recibió el disco.')
  })
  it('sin cambios reales no guarda', () => {
    expect(e(fix({ recipient: 'Edgar' }))).toBe('No hay cambios para guardar.')
  })
  it('corrige la entrega: actualiza los discos, conserva el original con su historial y deja un movimiento de corrección', () => {
    const r = fix({ recipient: 'Camila' })
    if ('error' in r) throw new Error(r.error)
    const original = r.state.movements.find((m) => m.id === move.id)!
    expect(original.recipient).toBe('Camila')
    expect(original.corrections).toHaveLength(1)
    expect(original.corrections![0]).toMatchObject({ reason: 'Se escribió mal' })
    expect(original.corrections![0].before).toContain('Recibe Edgar')
    expect(original.corrections![0].after).toContain('Recibe Camila')
    expect(r.state.discs.find((d) => d.id === move.discIds[0])!.deliveredTo).toBe('Camila')
    expect(r.state.movements.at(-1)).toMatchObject({ type: 'correccion', correctsId: move.id })
    expect(r.state.audit.at(-1)).toMatchObject({ type: 'correccion' })
  })
  it('no modifica el estado recibido', () => {
    const snapshot = JSON.stringify(delivered)
    fix({ recipient: 'Camila' })
    expect(JSON.stringify(delivered)).toBe(snapshot)
  })
})

describe('applyInventoryImport', () => {
  const batch: ImportBatch = { id: 'B1', source: 'Excel', fileName: 'inventario.xlsx', imported: 1 } as ImportBatch
  const newDisc = { ...base.discs[0], id: 'U-99999', number: '#99999' }
  const patched = base.discs[1]

  it('agrega discos, aplica actualizaciones y movimientos, registra el lote y la auditoría', () => {
    const state = applyInventoryImport(base, {
      discs: [newDisc],
      updates: [{ id: patched.id, patch: { notes: 'importado' } }],
      movements: [{ date: PAST, type: 'importacion', discIds: [newDisc.id], reference: newDisc.reference, qty: 1, fromStatus: null, toStatus: 'disponible' }],
      batch,
    })
    expect(state.discs).toHaveLength(base.discs.length + 1)
    expect(state.discs.find((d) => d.id === patched.id)!.notes).toBe('importado')
    expect(state.discs.at(-1)!.id).toBe('U-99999')
    expect(state.movements.at(-1)).toMatchObject({ type: 'importacion' })
    expect(state.imports[0]).toBe(batch)
    expect(state.audit.at(-1)!.title).toBe('Importación de inventario: 1 discos nuevos · 1 actualizados')
  })
  it('no modifica el estado recibido', () => {
    const snapshot = JSON.stringify(base)
    applyInventoryImport(base, { discs: [newDisc], updates: [], movements: [], batch })
    expect(JSON.stringify(base)).toBe(snapshot)
  })
})
