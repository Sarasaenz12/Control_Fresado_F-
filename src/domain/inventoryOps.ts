// ===== Operaciones de inventario: funciones puras «estado → estado» =====
// Cada operación recibe el estado actual y devuelve el nuevo estado (o un error en español); no toca React ni almacenamiento.
// El almacén (`store/`) solo las aplica. Así las reglas se prueban sin interfaz.
import type { AppState, Disc, DiscStatus, InventoryMovement } from '../models/types'
import { auditEvent } from './events'
import { availableUnits, DISC_STATUS_LABEL, minStockOf, normalizeNumber, numberError } from './inventory'
import { fdate, nowIso, today, uid } from './labels'

export type OpError = { error: string }

/** Identificadores internos de disco (U-00001…) que siguen al mayor existente. Nunca se muestran. */
export function nextUnitIds(st: AppState, n: number): string[] {
  let max = st.discs.reduce((a, d) => {
    const m = d.id.match(/^U-(\d+)$/)
    return m ? Math.max(a, +m[1]) : a
  }, 0)
  return Array.from({ length: n }, () => `U-${String(++max).padStart(5, '0')}`)
}

/** Movimiento de inventario con id, fecha y responsable automáticos. */
export const newMovement = (st: AppState, m: Omit<InventoryMovement, 'id' | 'at' | 'by'>): InventoryMovement => ({
  id: uid('M'),
  at: nowIso(),
  by: st.settings.profile.name,
  ...m,
})

export const referenceLabel = (st: AppState, id?: string) => st.catalogs.references.find((r) => r.id === id)?.name ?? '—'

export interface IntakeInput {
  date: string
  supplier?: string
  number?: string
  location?: string
  document?: string
  notes?: string
  lines: { reference: string; qty: number }[]
}

/** Ingreso de discos nuevos con proveedor y factura de compra: una unidad disponible por disco, su movimiento y su auditoría. */
export function applyIntake(st: AppState, p: IntakeInput): OpError | { state: AppState; units: number } {
  if (!p.date) return { error: 'Indica la fecha de ingreso.' }
  if (p.date > today()) return { error: 'La fecha de ingreso no puede ser futura.' }
  if (!p.lines.length) return { error: 'Agrega al menos una referencia.' }
  if (p.lines.some((l) => !l.reference)) return { error: 'Selecciona la referencia de cada fila.' }
  if (p.lines.some((l) => !Number.isInteger(l.qty) || l.qty < 1)) return { error: 'La cantidad recibida debe ser un número entero mayor que 0.' }
  if (new Set(p.lines.map((l) => l.reference)).size !== p.lines.length) return { error: 'Hay referencias repetidas: combina sus cantidades en una sola fila.' }
  const total = p.lines.reduce((a, l) => a + l.qty, 0)
  const ids = nextUnitIds(st, total)
  // Proveedor en texto libre: se vincula al catálogo y, si es nuevo, se agrega a él
  const supplierName = p.supplier?.trim() || ''
  const known = supplierName ? st.catalogs.suppliers.find((x) => x.name.toLowerCase() === supplierName.toLowerCase()) : undefined
  const newSupplier =
    supplierName && !known
      ? {
          id:
            'prov_' +
            supplierName
              .toLowerCase()
              .normalize('NFD')
              .replace(/[^a-z0-9]+/g, '_') +
            '_' +
            Date.now().toString(36),
          name: supplierName,
          active: true,
        }
      : undefined
  const supplier = known?.id ?? newSupplier?.id
  const number = p.number?.trim() || undefined
  if (number && st.invoices.some((i) => i.number?.toLowerCase() === number.toLowerCase() && (i.supplier ?? '').toLowerCase() === supplierName.toLowerCase()))
    return { error: `La factura ${number} ya está registrada${supplierName ? ' para ' + supplierName : ''}.` }
  const invoiceId = 'FC-' + String(st.invoices.length + 1).padStart(4, '0') + '-' + Date.now().toString(36).slice(-4)
  const location = p.location || undefined

  let k = 0
  const units: Disc[] = []
  const moves: InventoryMovement[] = []
  p.lines.forEach((l) => {
    const r = st.catalogs.references.find((x) => x.id === l.reference)!
    const lineIds = ids.slice(k, k + l.qty)
    k += l.qty
    lineIds.forEach((id) =>
      units.push({
        id,
        material: r.material,
        brand: r.brand,
        color: r.color,
        thickness: r.thickness,
        area: '',
        reference: r.id,
        type: r.type,
        diameter: r.diameter,
        status: 'disponible',
        origin: 'ingreso',
        supplier,
        invoiceId,
        location,
        receivedAt: p.date,
        notes: p.notes || undefined,
        createdAt: nowIso(),
      }),
    )
    moves.push(
      newMovement(st, {
        date: p.date,
        type: 'ingreso',
        discIds: lineIds,
        reference: r.id,
        qty: l.qty,
        fromStatus: null,
        toStatus: 'disponible',
        supplier,
        invoiceId,
        notes: p.notes || undefined,
      }),
    )
  })
  const invoice = {
    id: invoiceId,
    number,
    supplier: supplierName || undefined,
    date: p.date,
    location,
    notes: p.notes || undefined,
    document: p.document || undefined,
    lines: p.lines.map(({ reference, qty }) => ({ reference, qty })),
    unitIds: units.map((u) => u.id),
    createdAt: nowIso(),
    source: 'app' as const,
  }
  const state: AppState = {
    ...st,
    discs: [...st.discs, ...units],
    movements: [...st.movements, ...moves],
    invoices: [...st.invoices, invoice],
    catalogs: newSupplier ? { ...st.catalogs, suppliers: [...st.catalogs.suppliers, newSupplier] } : st.catalogs,
    audit: [
      ...st.audit,
      auditEvent({
        type: 'inventario',
        title: `Ingreso registrado: ${total} disco${total === 1 ? '' : 's'}`,
        detail: [p.lines.map((l) => `${l.qty} × ${referenceLabel(st, l.reference)}`).join(' · '), supplierName, number && `Factura ${number}`]
          .filter(Boolean)
          .join(' · '),
      }),
    ],
  }
  return { state, units: total }
}

export interface DeliveryInput {
  reference: string
  numbers: string[]
  date: string
  recipient: string
  area: string
  notes?: string
}

/**
 * Entrega: valida existencias y números, descuenta unidades (FIFO interno), activa los discos con su número definitivo,
 * los pasa a «En utilización» y registra la salida. Atómica: o se aplica completa o devuelve un error.
 */
export function applyDelivery(st: AppState, p: DeliveryInput): OpError | { state: AppState; remaining: number; min: number } {
  const r = st.catalogs.references.find((x) => x.id === p.reference)
  if (!r) return { error: 'Selecciona la referencia que se entregará.' }
  const qty = p.numbers.length
  if (qty < 1) return { error: 'La cantidad a entregar debe ser al menos 1.' }
  const units = availableUnits(st, r.id)
  if (units.length < qty) return { error: `Solo hay ${units.length} disco(s) disponibles de ${r.name}. No se pueden entregar ${qty}.` }
  if (!p.date) return { error: 'Indica la fecha de entrega.' }
  if (p.date > today()) return { error: 'La fecha de entrega no puede ser futura.' }
  if (!p.area) return { error: 'Selecciona el área: clínica o laboratorio.' }
  if (!p.recipient.trim()) return { error: 'Indica la persona que recibe el disco.' }
  for (let i = 0; i < qty; i++) {
    const e = numberError(st, p.numbers[i])
    if (e) return { error: qty > 1 ? `Disco ${i + 1}: ${e}` : e }
  }
  const nums = p.numbers.map((n) => normalizeNumber(n.replace(/^#/, '')))
  if (new Set(nums).size !== nums.length) return { error: 'Hay números de disco repetidos en esta entrega. Cada disco necesita un número diferente.' }
  const picked = units.slice(0, qty)
  const late = picked.find((u) => u.receivedAt && p.date < u.receivedAt.slice(0, 10))
  if (late) return { error: `La fecha de entrega no puede ser anterior al ingreso de los discos (${fdate(late.receivedAt)}).` }
  const ids = picked.map((u) => u.id)
  const recipient = p.recipient.trim()
  const numOf = new Map(ids.map((id, i) => [id, nums[i]]))
  const state: AppState = {
    ...st,
    discs: st.discs.map((d) =>
      numOf.has(d.id) ? { ...d, number: numOf.get(d.id), status: 'en_uso' as DiscStatus, deliveredAt: p.date, deliveredTo: recipient, area: p.area } : d,
    ),
    movements: [
      ...st.movements,
      newMovement(st, {
        date: p.date,
        type: 'entrega',
        discIds: ids,
        reference: r.id,
        qty,
        fromStatus: 'disponible',
        toStatus: 'en_uso',
        recipient,
        area: p.area,
        number: nums.join(', '),
        notes: p.notes || undefined,
      }),
    ],
    audit: [
      ...st.audit,
      auditEvent({
        type: 'inventario',
        title: `Entrega a ${recipient}: ${qty} × ${r.name}`,
        detail: `Disco${qty > 1 ? 's' : ''} ${nums.join(', ')}`,
        discId: ids[0],
      }),
    ],
  }
  return { state, remaining: units.length - qty, min: minStockOf(st, r) }
}

/** Asigna o corrige el número de un disco ya entregado (registros heredados sin número). */
export function applyNumberAssignment(st: AppState, discId: string, number: string, notes?: string): OpError | { state: AppState } {
  const d = st.discs.find((x) => x.id === discId)
  if (!d) return { error: 'El disco no existe.' }
  const e = numberError(st, number, discId)
  if (e) return { error: e }
  const n = normalizeNumber(number.replace(/^#/, ''))
  if (d.number === n) return { error: 'El disco ya tiene ese número.' }
  const state: AppState = {
    ...st,
    discs: st.discs.map((x) => (x.id === discId ? { ...x, number: n } : x)),
    movements: [
      ...st.movements,
      newMovement(st, {
        date: today(),
        type: 'asignacion',
        discIds: [discId],
        reference: d.reference,
        qty: 1,
        fromStatus: d.status,
        toStatus: d.status,
        number: n,
        notes: [d.number && `Número anterior: ${d.number}`, notes].filter(Boolean).join(' · ') || undefined,
      }),
    ],
    audit: [
      ...st.audit,
      auditEvent({
        type: 'inventario',
        title: `Número de disco ${d.number ? 'corregido' : 'asignado'}: ${n}`,
        detail: d.reference ? referenceLabel(st, d.reference) : undefined,
        before: d.number ?? 'Pendiente de asignar',
        after: n,
        discId,
      }),
    ],
  }
  return { state }
}

export interface ReturnInput {
  discId: string
  finishedAt: string
  status?: 'retirado' | 'eliminado'
  reason?: string
  notes?: string
}

/** Devolución: el disco pasa a «Retirado», conserva su historial y no vuelve a las existencias disponibles. */
export function applyReturn(st: AppState, p: ReturnInput): OpError | { state: AppState } {
  const d = st.discs.find((x) => x.id === p.discId)
  const status = p.status ?? 'retirado'
  if (!d) return { error: 'Selecciona el disco devuelto.' }
  if (d.status !== 'en_uso') return { error: `El disco no está en utilización (${DISC_STATUS_LABEL[d.status].toLowerCase()}).` }
  if (!p.finishedAt) return { error: 'Indica la fecha final de utilización.' }
  if (d.deliveredAt && p.finishedAt < d.deliveredAt.slice(0, 10))
    return { error: `La fecha final no puede ser anterior a la fecha de entrega (${fdate(d.deliveredAt)}).` }
  if (p.finishedAt > today()) return { error: 'La fecha final no puede ser posterior a hoy.' }
  const state: AppState = {
    ...st,
    discs: st.discs.map((x) =>
      x.id === d.id ? { ...x, status, finishedAt: p.finishedAt, retireReason: p.reason || undefined, finalNotes: p.notes || undefined } : x,
    ),
    movements: [
      ...st.movements,
      newMovement(st, {
        date: p.finishedAt,
        type: 'devolucion',
        discIds: [d.id],
        reference: d.reference,
        qty: 1,
        fromStatus: 'en_uso',
        toStatus: status,
        number: d.number,
        reason: p.reason || undefined,
        notes: p.notes || undefined,
      }),
    ],
    audit: [
      ...st.audit,
      auditEvent({
        type: 'inventario',
        title: `Devolución y retiro: disco ${d.number ?? 'sin número'}`,
        detail: `${DISC_STATUS_LABEL[status]} · fin de utilización ${fdate(p.finishedAt)}`,
        discId: d.id,
      }),
    ],
  }
  return { state }
}
