// ===== Estado central de la aplicación + acciones (capa entre UI y servicios) =====
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type {
  AppState,
  AuditEvent,
  CatalogKey,
  ChartConfig,
  Conflict,
  Disc,
  Discrepancy,
  MillingRecord,
  Order,
  Reprocess,
  ReviewDoc,
  Settings,
  ImportBatch,
  OrderLine,
  InventoryMovement,
  DiscStatus,
} from '../models/types'
import { buildSeed } from '../data/seed'
import { migrateState } from '../data/migrate'
import { availableUnits, discLabelById, minStockOf, normalizeNumber, numberError, referenceName, DISC_STATUS_LABEL } from '../domain/inventory'
import { loadState, saveState, clearState } from '../services/storage'
import { processRemote, queueQuoteAccepted, simulateExternalActivity, extractDocument } from '../services/integrations'
import { reconcileDiscrepancies } from '../domain/rules'
import { nowIso, uid, setDateFormat, fdate, today } from '../domain/labels'
import { wait } from '../services/auth'

export type Connection = 'online' | 'offline' | 'syncing'
export interface Toast {
  id: string
  tone: 'ok' | 'bad' | 'info' | 'warn'
  title: string
  body?: string
}

const ev = (e: Omit<AuditEvent, 'id' | 'at'> & { at?: string }): AuditEvent => ({ id: uid('E'), at: e.at ?? nowIso(), ...e })

function useStoreImpl() {
  const [s, setS] = useState<AppState | null>(null)
  const ref = useRef<AppState | null>(null)
  ref.current = s
  const [connection, setConnection] = useState<Connection>('online')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    void loadState().then((saved) => {
      const st = migrateState(saved) ?? buildSeed()
      setDateFormat(st.settings.dateFormat)
      setS(st)
    })
  }, [])
  useEffect(() => {
    if (!s) return
    const t = setTimeout(() => saveState(s), 250)
    return () => clearTimeout(t)
  }, [s])

  const toast = useCallback((t: Omit<Toast, 'id'>) => {
    const id = uid('T')
    setToasts((x) => [...x, { ...t, id }])
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== id)), 4200)
  }, [])
  const dismissToast = (id: string) => setToasts((x) => x.filter((y) => y.id !== id))

  const update = useCallback((fn: (s: AppState) => AppState) => setS((prev) => (prev ? fn(prev) : prev)), [])
  const offline = connection === 'offline'
  const offlineRef = useRef(offline)
  offlineRef.current = offline

  // ---------- Verificación de fresados ----------
  const verify = (p: { orderId: string; lineId: string; entries: { discId: string; qty: number }[]; notes?: string; milledAt?: string }) => {
    const now = nowIso()
    const batch = uid('B')
    const pending = offlineRef.current
    update((st) => {
      const o = st.orders.find((x) => x.id === p.orderId)!
      const l = o.lines.find((x) => x.id === p.lineId)!
      const recs: MillingRecord[] = p.entries
        .filter((e) => e.qty > 0)
        .map((e) => ({
          id: uid('R'),
          orderId: o.id,
          lineId: l.id,
          procedure: l.procedure,
          discId: e.discId,
          qty: e.qty,
          registeredAt: now,
          milledAt: p.milledAt || undefined,
          notes: p.notes,
          source: 'app',
          batch,
          pendingSync: pending || undefined,
        }))
      const total = recs.reduce((a, r) => a + r.qty, 0)
      const procName = st.catalogs.procedures.find((x) => x.id === l.procedure)?.name
      let next: AppState = {
        ...st,
        records: [...st.records, ...recs],
        audit: [
          ...st.audit,
          ev({
            type: 'verificacion',
            title: `Verificación: ${total} × ${procName}`,
            detail: recs.map((r) => `${discLabelById(st, r.discId)}: ${r.qty}`).join(' · ') + (pending ? ' · guardado sin conexión' : ''),
            orderId: o.id,
            discId: recs[0]?.discId,
          }),
        ],
        pendingOps: st.pendingOps + (pending ? 1 : 0),
      }
      next = reconcileDiscrepancies(next, now)
      return next
    })
  }

  /** Disco creado durante una verificación o registrado como histórico: no incrementa el inventario disponible. */
  const createDisc = (d: Omit<Disc, 'createdAt' | 'status' | 'origin'> & Partial<Pick<Disc, 'status' | 'origin'>>) => {
    // El número visible se conserva; el identificador interno no puede contener «#» (se usa en las rutas)
    const disc: Disc = { status: 'en_uso', origin: 'manual', number: d.id, ...d, id: d.id.startsWith('#') ? `D-${d.id.slice(1)}` : d.id, createdAt: nowIso() }
    update((st) => ({
      ...st,
      discs: [...st.discs, disc],
      movements: [
        ...st.movements,
        {
          id: uid('M'),
          at: nowIso(),
          date: (disc.deliveredAt ?? nowIso()).slice(0, 10),
          type: 'importacion' as const,
          discIds: [disc.id],
          reference: disc.reference,
          qty: 1,
          by: st.settings.profile.name,
          fromStatus: null,
          toStatus: disc.status,
          number: disc.number,
          recipient: disc.deliveredTo,
          area: disc.area,
          notes: 'Disco registrado sin ingreso documentado (no suma al inventario disponible).',
        },
      ],
      audit: [
        ...st.audit,
        ev({ type: 'disco', title: `Disco ${disc.number ?? 'sin número'} creado`, detail: 'Sin ingreso documentado: no suma existencias', discId: disc.id }),
      ],
    }))
    return disc.id
  }

  // ---------- Inventario de discos ----------
  // Cada disco físico conserva un identificador interno (U-00001…) que nunca se muestra; la interfaz trabaja con cantidades por referencia y números de disco.
  const nextUnitIds = (st: AppState, n: number) => {
    let max = st.discs.reduce((a, d) => {
      const m = d.id.match(/^U-(\d+)$/)
      return m ? Math.max(a, +m[1]) : a
    }, 0)
    return Array.from({ length: n }, () => `U-${String(++max).padStart(5, '0')}`)
  }
  const mv = (st: AppState, m: Omit<InventoryMovement, 'id' | 'at' | 'by'>): InventoryMovement => ({
    id: uid('M'),
    at: nowIso(),
    by: st.settings.profile.name,
    ...m,
  })
  const refName = (st: AppState, id?: string) => st.catalogs.references.find((r) => r.id === id)?.name ?? '—'
  const supName = (st: AppState, id?: string) => st.catalogs.suppliers.find((r) => r.id === id)?.name

  const registerIntake = (p: {
    date: string
    supplier?: string
    number?: string
    location?: string
    document?: string
    notes?: string
    lines: { reference: string; qty: number }[]
  }): { error?: string; units?: number } => {
    const st = ref.current!
    if (!p.date) return { error: 'Indica la fecha de ingreso.' }
    if (p.date > today()) return { error: 'La fecha de ingreso no puede ser futura.' }
    if (!p.lines.length) return { error: 'Agrega al menos una referencia.' }
    if (p.lines.some((l) => !l.reference)) return { error: 'Selecciona la referencia de cada fila.' }
    if (p.lines.some((l) => !Number.isInteger(l.qty) || l.qty < 1)) return { error: 'La cantidad recibida debe ser un número entero mayor que 0.' }
    if (new Set(p.lines.map((l) => l.reference)).size !== p.lines.length)
      return { error: 'Hay referencias repetidas: combina sus cantidades en una sola fila.' }
    const total = p.lines.reduce((a, l) => a + l.qty, 0)
    const ids = nextUnitIds(st, total)
    // Proveedor en texto libre: se vincula al catálogo y, si es nuevo, se agrega a él
    const supName0 = p.supplier?.trim() || ''
    const known = supName0 ? st.catalogs.suppliers.find((x) => x.name.toLowerCase() === supName0.toLowerCase()) : undefined
    const newSup =
      supName0 && !known
        ? {
            id:
              'prov_' +
              supName0
                .toLowerCase()
                .normalize('NFD')
                .replace(/[^a-z0-9]+/g, '_') +
              '_' +
              Date.now().toString(36),
            name: supName0,
            active: true,
          }
        : undefined
    const supplier = known?.id ?? newSup?.id
    const number = p.number?.trim() || undefined
    if (number && st.invoices.some((i) => i.number?.toLowerCase() === number.toLowerCase() && (i.supplier ?? '').toLowerCase() === supName0.toLowerCase()))
      return { error: `La factura ${number} ya está registrada${supName0 ? ' para ' + supName0 : ''}.` }
    const invoiceId = 'FC-' + String(st.invoices.length + 1).padStart(4, '0') + '-' + Date.now().toString(36).slice(-4)
    const location = p.location || undefined

    update((s0) => {
      let k = 0
      const units: Disc[] = []
      const moves: InventoryMovement[] = []
      p.lines.forEach((l) => {
        const r = s0.catalogs.references.find((x) => x.id === l.reference)!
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
          mv(s0, {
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
        supplier: supName0 || undefined,
        date: p.date,
        location,
        notes: p.notes || undefined,
        document: p.document || undefined,
        lines: p.lines.map(({ reference, qty }) => ({ reference, qty })),
        unitIds: units.map((u) => u.id),
        createdAt: nowIso(),
        source: 'app' as const,
      }
      return {
        ...s0,
        discs: [...s0.discs, ...units],
        movements: [...s0.movements, ...moves],
        invoices: [...s0.invoices, invoice],
        catalogs:
          newSup && !s0.catalogs.suppliers.some((x) => x.id === newSup.id) ? { ...s0.catalogs, suppliers: [...s0.catalogs.suppliers, newSup] } : s0.catalogs,
        audit: [
          ...s0.audit,
          ev({
            type: 'inventario',
            title: `Ingreso registrado: ${total} disco${total === 1 ? '' : 's'}`,
            detail: [p.lines.map((l) => `${l.qty} × ${refName(s0, l.reference)}`).join(' · '), supName0, number && `Factura ${number}`]
              .filter(Boolean)
              .join(' · '),
          }),
        ],
      }
    })
    return { units: total }
  }

  /**
   * Entrega: valida existencias y números, descuenta unidades (FIFO interno), activa los discos con su número definitivo,
   * los pasa a «En utilización» y registra la salida. Operación atómica: o se aplica completa o no se aplica.
   */
  const deliverDiscs = (p: {
    reference: string
    numbers: string[]
    date: string
    recipient: string
    area: string
    notes?: string
  }): { error?: string; remaining?: number; min?: number } => {
    const st = ref.current!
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
    update((s0) => {
      const numOf = new Map(ids.map((id, i) => [id, nums[i]]))
      return {
        ...s0,
        discs: s0.discs.map((d) =>
          numOf.has(d.id)
            ? { ...d, number: numOf.get(d.id), status: 'en_uso' as DiscStatus, deliveredAt: p.date, deliveredTo: p.recipient.trim(), area: p.area }
            : d,
        ),
        movements: [
          ...s0.movements,
          mv(s0, {
            date: p.date,
            type: 'entrega',
            discIds: ids,
            reference: r.id,
            qty,
            fromStatus: 'disponible',
            toStatus: 'en_uso',
            recipient: p.recipient.trim(),
            area: p.area,
            number: nums.join(', '),
            notes: p.notes || undefined,
          }),
        ],
        audit: [
          ...s0.audit,
          ev({
            type: 'inventario',
            title: `Entrega a ${p.recipient.trim()}: ${qty} × ${r.name}`,
            detail: `Disco${qty > 1 ? 's' : ''} ${nums.join(', ')}`,
            discId: ids[0],
          }),
        ],
      }
    })
    return { remaining: units.length - qty, min: minStockOf(st, r) }
  }

  /** Asigna o corrige el número de un disco ya entregado (registros heredados sin número). */
  const assignNumber = (discId: string, number: string, notes?: string): { error?: string } => {
    const st = ref.current!
    const d = st.discs.find((x) => x.id === discId)
    if (!d) return { error: 'El disco no existe.' }
    const e = numberError(st, number, discId)
    if (e) return { error: e }
    const n = normalizeNumber(number.replace(/^#/, ''))
    if (d.number === n) return { error: 'El disco ya tiene ese número.' }
    update((s0) => ({
      ...s0,
      discs: s0.discs.map((x) => (x.id === discId ? { ...x, number: n } : x)),
      movements: [
        ...s0.movements,
        mv(s0, {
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
        ...s0.audit,
        ev({
          type: 'inventario',
          title: `Número de disco ${d.number ? 'corregido' : 'asignado'}: ${n}`,
          detail: d.reference ? refName(s0, d.reference) : undefined,
          before: d.number ?? 'Pendiente de asignar',
          after: n,
          discId,
        }),
      ],
    }))
    return {}
  }

  /** Devolución: el disco pasa a «Retirado», conserva su historial y no vuelve a las existencias disponibles. */
  const returnDisc = (p: { discId: string; finishedAt: string; status?: 'retirado' | 'eliminado'; reason?: string; notes?: string }): { error?: string } => {
    const st = ref.current!
    const d = st.discs.find((x) => x.id === p.discId)
    const status = p.status ?? 'retirado'
    if (!d) return { error: 'Selecciona el disco devuelto.' }
    if (d.status !== 'en_uso') return { error: `El disco no está en utilización (${DISC_STATUS_LABEL[d.status].toLowerCase()}).` }
    if (!p.finishedAt) return { error: 'Indica la fecha final de utilización.' }
    if (d.deliveredAt && p.finishedAt < d.deliveredAt.slice(0, 10))
      return { error: `La fecha final no puede ser anterior a la fecha de entrega (${fdate(d.deliveredAt)}).` }
    if (p.finishedAt > today()) return { error: 'La fecha final no puede ser posterior a hoy.' }
    update((s0) => ({
      ...s0,
      discs: s0.discs.map((x) =>
        x.id === d.id ? { ...x, status, finishedAt: p.finishedAt, retireReason: p.reason || undefined, finalNotes: p.notes || undefined } : x,
      ),
      movements: [
        ...s0.movements,
        mv(s0, {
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
        ...s0.audit,
        ev({
          type: 'inventario',
          title: `Devolución y retiro: disco ${d.number ?? 'sin número'}`,
          detail: `${DISC_STATUS_LABEL[status]} · fin de utilización ${fdate(p.finishedAt)}`,
          discId: d.id,
        }),
      ],
    }))
    return {}
  }

  /** Corrige un movimiento: conserva el original con su historial de correcciones y crea un movimiento de corrección. */
  const correctMovement = (
    id: string,
    changes: { date?: string; recipient?: string; area?: string; notes?: string; status?: 'retirado' | 'eliminado'; reason?: string; supplier?: string },
    why: string,
  ): { error?: string } => {
    const st = ref.current!
    const m = st.movements.find((x) => x.id === id)
    if (!m) return { error: 'Movimiento no encontrado.' }
    if (why.trim().length < 5) return { error: 'La justificación es obligatoria (mínimo 5 caracteres).' }
    const units = st.discs.filter((d) => m.discIds.includes(d.id))
    const date = changes.date ?? m.date
    if (!date) return { error: 'La fecha es obligatoria.' }
    if (date > today()) return { error: 'La fecha no puede ser futura.' }
    if (m.type === 'entrega') {
      for (const u of units) {
        if (u.receivedAt && date < u.receivedAt.slice(0, 10)) return { error: `La entrega no puede ser anterior al ingreso (${fdate(u.receivedAt)}).` }
        if (u.finishedAt && date > u.finishedAt.slice(0, 10)) return { error: `La entrega no puede ser posterior a la fecha final (${fdate(u.finishedAt)}).` }
      }
      if (changes.recipient !== undefined && !changes.recipient.trim()) return { error: 'Indica la persona que recibió el disco.' }
    }
    if (m.type === 'devolucion')
      for (const u of units)
        if (u.deliveredAt && date < u.deliveredAt.slice(0, 10)) return { error: `La fecha final no puede ser anterior a la entrega (${fdate(u.deliveredAt)}).` }
    if (m.type === 'ingreso')
      for (const u of units)
        if (u.deliveredAt && date > u.deliveredAt.slice(0, 10))
          return { error: `El ingreso no puede ser posterior a la entrega del disco ${u.number ?? ''} (${fdate(u.deliveredAt)}).` }
    const desc = (x: Partial<InventoryMovement>) =>
      [
        `Fecha ${fdate(x.date)}`,
        x.recipient && `Recibe ${x.recipient}`,
        x.area && `Área ${st.catalogs.areas.find((a) => a.id === x.area)?.name ?? x.area}`,
        m.type === 'ingreso' && x.supplier && `Proveedor ${supName(st, x.supplier) ?? x.supplier}`,
        x.toStatus && m.type === 'devolucion' && `Estado ${DISC_STATUS_LABEL[x.toStatus]}`,
        x.reason && `Motivo ${st.catalogs.retireReasons.find((r) => r.id === x.reason)?.name ?? x.reason}`,
        x.notes && `Obs. ${x.notes}`,
      ]
        .filter(Boolean)
        .join(' · ')
    const after: InventoryMovement = {
      ...m,
      date,
      recipient: changes.recipient?.trim() ?? m.recipient,
      area: changes.area ?? m.area,
      notes: changes.notes ?? m.notes,
      toStatus: changes.status ?? m.toStatus,
      reason: changes.reason ?? m.reason,
      supplier: changes.supplier !== undefined ? changes.supplier || undefined : m.supplier,
    }
    const before = desc(m),
      afterTxt = desc(after)
    if (before === afterTxt) return { error: 'No hay cambios para guardar.' }
    update((s0) => {
      const discs = s0.discs.map((d) => {
        if (!m.discIds.includes(d.id)) return d
        if (m.type === 'entrega') return { ...d, deliveredAt: date, deliveredTo: after.recipient, area: after.area ?? d.area }
        if (m.type === 'devolucion') return { ...d, finishedAt: date, status: after.toStatus ?? d.status, retireReason: after.reason, finalNotes: after.notes }
        if (m.type === 'ingreso') return { ...d, receivedAt: date, supplier: after.supplier }
        if (m.type === 'importacion') return { ...d, deliveredAt: d.deliveredAt ? date : d.deliveredAt }
        return d
      })
      const corr = { at: nowIso(), reason: why.trim(), before, after: afterTxt }
      return {
        ...s0,
        discs,
        movements: [
          ...s0.movements.map((x) => (x.id === id ? { ...after, corrections: [...(x.corrections ?? []), corr] } : x)),
          mv(s0, {
            date: today(),
            type: 'correccion',
            discIds: m.discIds,
            reference: m.reference,
            qty: m.qty,
            correctsId: id,
            reason: why.trim(),
            notes: `Corrige ${m.type === 'devolucion' ? 'la devolución' : m.type === 'ingreso' ? 'el ingreso' : m.type === 'entrega' ? 'la entrega' : 'el movimiento'} del ${fdate(m.date)}`,
          }),
        ],
        audit: [
          ...s0.audit,
          ev({ type: 'correccion', title: `Movimiento de inventario corregido`, reason: why.trim(), before, after: afterTxt, discId: m.discIds[0] }),
        ],
      }
    })
    return {}
  }

  /** Importación histórica de inventario (operación atómica). */
  const commitInventoryImport = (p: {
    discs: Disc[]
    updates: { id: string; patch: Partial<Disc> }[]
    movements: Omit<InventoryMovement, 'id' | 'at' | 'by'>[]
    batch: ImportBatch
  }) => {
    update((st) => ({
      ...st,
      discs: [
        ...st.discs.map((d) => {
          const u = p.updates.find((x) => x.id === d.id)
          return u ? { ...d, ...u.patch } : d
        }),
        ...p.discs,
      ],
      movements: [...st.movements, ...p.movements.map((m) => mv(st, m))],
      imports: [p.batch, ...st.imports],
      audit: [
        ...st.audit,
        ev({
          type: 'importacion',
          title: `Importación de inventario: ${p.discs.length} discos nuevos · ${p.updates.length} actualizados`,
          detail: `${p.batch.source} · ${p.batch.fileName}`,
        }),
      ],
    }))
  }
  const nextUnits = (n: number) => nextUnitIds(ref.current!, n)
  const updateDisc = (d: Disc, reason: string) => {
    update((st) => {
      const before = st.discs.find((x) => x.id === d.id)
      return {
        ...st,
        discs: st.discs.map((x) => (x.id === d.id ? d : x)),
        audit: [
          ...st.audit,
          ev({
            type: 'correccion',
            title: `Disco ${d.number ?? 'sin número'} editado`,
            discId: d.id,
            reason,
            before: JSON.stringify(before),
            after: JSON.stringify(d),
          }),
        ],
      }
    })
  }

  // ---------- Correcciones de registros (con motivo e historial) ----------
  const correctRecord = (id: string, changes: Partial<Pick<MillingRecord, 'qty' | 'discId' | 'milledAt' | 'notes'>>, reason: string) => {
    const now = nowIso()
    update((st) => {
      const r = st.records.find((x) => x.id === id)!
      const desc = (x: Partial<MillingRecord>) => `Disco ${discLabelById(st, x.discId)} · ${x.qty} u. · fresado ${x.milledAt ? fdate(x.milledAt) : 'sin fecha'}`
      const nr = { ...r, ...changes }
      let next: AppState = {
        ...st,
        records: st.records.map((x) => (x.id === id ? nr : x)),
        audit: [
          ...st.audit,
          ev({
            type: 'correccion',
            title: `Registro de fresado corregido`,
            orderId: r.orderId ?? undefined,
            discId: nr.discId,
            reason,
            before: desc(r),
            after: desc(nr),
          }),
        ],
      }
      return reconcileDiscrepancies(next, now)
    })
  }
  const voidRecord = (id: string, reason: string) => {
    const now = nowIso()
    update((st) => {
      const r = st.records.find((x) => x.id === id)!
      const next: AppState = {
        ...st,
        records: st.records.map((x) => (x.id === id ? { ...x, voided: { at: now, reason } } : x)),
        audit: [
          ...st.audit,
          ev({
            type: 'eliminacion',
            title: `Registro anulado (eliminación lógica)`,
            orderId: r.orderId ?? undefined,
            discId: r.discId,
            reason,
            before: `${discLabelById(st, r.discId)} · ${r.qty} u.`,
          }),
        ],
      }
      return reconcileDiscrepancies(next, now)
    })
  }

  // ---------- Reprocesos ----------
  const addReprocess = (r: Omit<Reprocess, 'id' | 'date'> & { date?: string }) => {
    const pending = offlineRef.current
    update((st) => ({
      ...st,
      reprocesses: [...st.reprocesses, { ...r, id: uid('RP'), date: r.date ? r.date + 'T12:00:00' : nowIso(), pendingSync: pending || undefined }],
      audit: [
        ...st.audit,
        ev({
          type: 'reproceso',
          title: `Reproceso registrado (${r.qty} u.)`,
          orderId: r.orderId,
          discId: r.discId,
          detail: st.catalogs.reasons.find((x) => x.id === r.reason)?.name,
        }),
      ],
      pendingOps: st.pendingOps + (pending ? 1 : 0),
    }))
  }
  const updateReprocess = (id: string, changes: Partial<Reprocess>, reason: string) => {
    update((st) => {
      const before = st.reprocesses.find((x) => x.id === id)!
      return {
        ...st,
        reprocesses: st.reprocesses.map((x) => (x.id === id ? { ...x, ...changes } : x)),
        audit: [
          ...st.audit,
          ev({
            type: 'correccion',
            title: `Reproceso ${id} actualizado`,
            orderId: before.orderId,
            reason,
            before: `${before.qty} u. · ${before.result} · fresado autorizado: ${before.millingAuthorized === undefined ? 'sin indicar' : before.millingAuthorized ? 'sí' : 'no'}`,
            after: `${changes.qty ?? before.qty} u. · ${changes.result ?? before.result} · fresado autorizado: ${(changes.millingAuthorized ?? before.millingAuthorized) === undefined ? 'sin indicar' : (changes.millingAuthorized ?? before.millingAuthorized) ? 'sí' : 'no'}`,
          }),
        ],
      }
    })
  }
  const voidReprocess = (id: string, reason: string) => {
    update((st) => {
      const r = st.reprocesses.find((x) => x.id === id)!
      return {
        ...st,
        reprocesses: st.reprocesses.map((x) => (x.id === id ? { ...x, voided: { at: nowIso(), reason } } : x)),
        audit: [...st.audit, ev({ type: 'eliminacion', title: `Reproceso anulado`, orderId: r.orderId, reason })],
      }
    })
  }

  // ---------- Discrepancias ----------
  const addManualDiscrepancy = (d: Pick<Discrepancy, 'orderId' | 'lineId' | 'type' | 'notes' | 'authorized' | 'milled'>) => {
    update((st) => ({
      ...st,
      discrepancies: [...st.discrepancies, { ...d, id: uid('X'), detectedAt: nowIso(), status: 'abierta', auto: false }],
      audit: [...st.audit, ev({ type: 'discrepancia', title: 'Discrepancia manual registrada', orderId: d.orderId, detail: d.notes })],
    }))
  }
  const resolveDiscrepancy = (id: string, resolution: string) => {
    update((st) => {
      const d = st.discrepancies.find((x) => x.id === id)!
      return reconcileDiscrepancies(
        {
          ...st,
          discrepancies: st.discrepancies.map((x) => (x.id === id ? { ...x, status: 'resuelta', resolvedAt: nowIso(), resolution } : x)),
          audit: [...st.audit, ev({ type: 'discrepancia', title: 'Discrepancia resuelta manualmente', orderId: d.orderId, reason: resolution })],
        },
        nowIso(),
      )
    })
  }

  // ---------- Órdenes ----------
  const addPatient = (p: { id: string; name: string }) => update((st) => ({ ...st, patients: [...st.patients, p] }))
  const createOrder = (o: Order, detail: string) => {
    update((st) => {
      if (st.orders.some((x) => x.id === o.id)) return st
      return { ...st, orders: [...st.orders, o], audit: [...st.audit, ev({ type: 'orden_creada', title: `Orden ${o.id} creada`, detail, orderId: o.id })] }
    })
  }
  const updateOrder = (id: string, changes: Partial<Order>, reason: string, title = 'Orden editada') => {
    update((st) => {
      const before = st.orders.find((x) => x.id === id)!
      const next = {
        ...st,
        orders: st.orders.map((x) => (x.id === id ? { ...x, ...changes } : x)),
        audit: [
          ...st.audit,
          ev({
            type: 'correccion',
            title: `${title} (${id})`,
            orderId: id,
            reason,
            before: summarize(before, changes),
            after: summarize({ ...before, ...changes }, changes),
          }),
        ],
      }
      return reconcileDiscrepancies(next, nowIso())
    })
  }
  const updateLine = (orderId: string, line: OrderLine, reason: string) => {
    update((st) => {
      const o = st.orders.find((x) => x.id === orderId)!
      const before = o.lines.find((l) => l.id === line.id)!
      const next = {
        ...st,
        orders: st.orders.map((x) => (x.id !== orderId ? x : { ...x, lines: x.lines.map((l) => (l.id === line.id ? line : l)) })),
        audit: [
          ...st.audit,
          ev({
            type: before.authStatus !== line.authStatus ? 'autorizacion' : 'correccion',
            title: `Procedimiento editado (${orderId})`,
            orderId,
            reason,
            before: `${before.requested} sol. / ${before.authorized} aut. · ${before.authStatus}`,
            after: `${line.requested} sol. / ${line.authorized} aut. · ${line.authStatus}`,
          }),
        ],
      }
      return reconcileDiscrepancies(next, nowIso())
    })
  }

  // ---------- Sincronización ----------
  const runSync = async (manual = true) => {
    if (offlineRef.current) {
      toast({ tone: 'warn', title: 'Sin conexión', body: 'La recepción de órdenes externas requiere conexión a internet.' })
      return null
    }
    setSyncing(true)
    await wait(1600)
    const out = processRemote(ref.current!, nowIso(), manual)
    ref.current = out.state
    setS(out.state)
    setSyncing(false)
    const r = out.run
    if (r) {
      if (r.errors.length)
        toast({
          tone: 'warn',
          title: 'Sincronización con errores',
          body: `${r.newOrders.length} nuevas · ${r.updated.length} actualizadas · ${r.errors.length} error(es)`,
        })
      else
        toast({
          tone: 'ok',
          title: 'Sincronización completada',
          body: `${r.newOrders.length} nuevas · ${r.updated.length} actualizadas · ${r.review} a revisión`,
        })
    }
    return r
  }
  const simulateQuote = (orderId: string, lineId: string, authorized: number) => update((st) => queueQuoteAccepted(st, orderId, lineId, authorized))
  const simulateActivity = () => {
    update((st) => simulateExternalActivity(st, nowIso()))
    toast({ tone: 'info', title: 'Nueva actividad en Google Sheets', body: 'Se agregaron cambios simulados. Sincroniza para recibirlos.' })
  }

  // ---------- Documentos ----------
  const processDocument = async (fileName: string, kind: 'pdf' | 'foto') => {
    if (offlineRef.current) throw new Error('El procesamiento documental requiere conexión a internet.')
    await wait(1800)
    const st = ref.current!
    const res = extractDocument(st, fileName, kind, nowIso())
    if (res.order) createOrder(res.order, `Creada automáticamente desde ${fileName}`)
    if (res.review)
      update((x) => ({
        ...x,
        reviewDocs: [res.review!, ...x.reviewDocs],
        audit: [...x.audit, ev({ type: 'documento', title: `Documento enviado a revisión: ${fileName}`, detail: res.review!.issueDetail })],
      }))
    return res
  }
  const resolveReview = (docId: string, action: 'creado' | 'asociado' | 'descartado', p: { order?: Order; orderId?: string; reason?: string }) => {
    const now = nowIso()
    update((st) => {
      const doc = st.reviewDocs.find((d) => d.id === docId)!
      let orders = st.orders
      const audit = [...st.audit]
      const newDoc = { id: uid('DOC'), name: doc.fileName, kind: doc.kind, source: doc.source + ' · revisión manual', receivedAt: doc.receivedAt }
      if (action === 'creado' && p.order) {
        orders = [...orders, { ...p.order, documents: [newDoc] }]
        audit.push(ev({ type: 'orden_creada', title: `Orden ${p.order.id} creada desde revisión documental`, orderId: p.order.id, detail: doc.fileName }))
      }
      if (action === 'asociado' && p.orderId) {
        orders = orders.map((o) =>
          o.id === p.orderId
            ? { ...o, documents: [...o.documents, newDoc], ...(p.order ? { lines: p.order.lines, patient: p.order.patient, client: p.order.client } : {}) }
            : o,
        )
        audit.push(ev({ type: 'documento', title: `Documento asociado a la orden ${p.orderId}`, orderId: p.orderId, detail: doc.fileName }))
      }
      if (action === 'descartado') audit.push(ev({ type: 'documento', title: `Documento descartado: ${doc.fileName}`, reason: p.reason }))
      const next = {
        ...st,
        orders,
        audit,
        reviewDocs: st.reviewDocs.map((d) => (d.id === docId ? { ...d, status: action, resolvedAt: now, resultOrderId: p.order?.id ?? p.orderId } : d)),
      }
      return reconcileDiscrepancies(next, now)
    })
  }

  // ---------- Catálogos, gráficas, ajustes ----------
  const upsertCatalog = (key: CatalogKey, item: any) => {
    update((st) => {
      const list = st.catalogs[key] as any[]
      if (key === 'references') item = { ...item, name: referenceName(st.catalogs, item) }
      const exists = list.some((x) => x.id === item.id)
      return {
        ...st,
        catalogs: { ...st.catalogs, [key]: exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item] },
        audit: [
          ...st.audit,
          ev({ type: 'catalogo', title: `Catálogo actualizado: ${item.name}`, detail: exists ? (item.active ? 'Editado' : 'Desactivado') : 'Nueva opción' }),
        ],
      }
    })
  }
  const saveChart = (c: ChartConfig) =>
    update((st) => ({ ...st, charts: st.charts.some((x) => x.id === c.id) ? st.charts.map((x) => (x.id === c.id ? c : x)) : [...st.charts, c] }))
  const deleteChart = (id: string) => update((st) => ({ ...st, charts: st.charts.filter((x) => x.id !== id) }))
  const updateSettings = (patch: Partial<Settings>) => {
    if (patch.dateFormat) setDateFormat(patch.dateFormat)
    update((st) => ({ ...st, settings: { ...st.settings, ...patch } }))
  }

  // ---------- Importación histórica ----------
  const commitImport = (records: MillingRecord[], batch: ImportBatch, newDiscs: Disc[]) => {
    update((st) => ({
      ...st,
      records: [...st.records, ...records],
      discs: [...st.discs, ...newDiscs.filter((d) => !st.discs.some((x) => x.id === d.id))],
      imports: [batch, ...st.imports],
      audit: [
        ...st.audit,
        ev({ type: 'importacion', title: `Importación histórica: ${batch.imported} registros`, detail: `${batch.source} · ${batch.fileName}` }),
      ],
    }))
  }

  // ---------- Conexión / offline ----------
  const setOnline = async (on: boolean) => {
    if (!on) {
      setConnection('offline')
      toast({ tone: 'warn', title: 'Sin conexión', body: 'Puedes seguir consultando y registrando verificaciones. Se sincronizarán al reconectar.' })
      return
    }
    setConnection('syncing')
    await wait(1800)
    const st = ref.current!
    const pendingRecs = st.records.filter((r) => r.pendingSync)
    const conflicts: Conflict[] = []
    if (st.settings.demo.conflictOnReconnect && pendingRecs.length) {
      const r = pendingRecs[0]
      const o = st.orders.find((x) => x.id === r.orderId)
      const l = o?.lines.find((x) => x.id === r.lineId)
      if (o && l)
        conflicts.push({
          id: uid('CF'),
          orderId: o.id,
          field: `Procedimiento ${l.id}: cantidad autorizada`,
          local: `${l.authorized} autorizadas (dato del dispositivo, usado al verificar)`,
          remote: `${Math.max(l.authorized - 1, 0)} autorizadas (Google Sheets cambió mientras estabas sin conexión)`,
          createdAt: nowIso(),
          status: 'abierto',
        })
    }
    update((x) => {
      // Idempotente: los registros se marcan como sincronizados por id, nunca se duplican.
      const n = x.records.filter((r) => r.pendingSync).length + x.reprocesses.filter((r) => r.pendingSync).length
      return {
        ...x,
        records: x.records.map((r) => (r.pendingSync ? { ...r, pendingSync: undefined } : r)),
        reprocesses: x.reprocesses.map((r) => (r.pendingSync ? { ...r, pendingSync: undefined } : r)),
        pendingOps: 0,
        conflicts: [...conflicts, ...x.conflicts],
        audit: n ? [...x.audit, ev({ type: 'sincronizacion', title: `Cambios sin conexión sincronizados (${n})`, detail: 'Sin duplicados' })] : x.audit,
      }
    })
    setConnection('online')
    if (conflicts.length) toast({ tone: 'warn', title: 'Conflicto detectado', body: 'Revisa la diferencia entre la información local y remota.' })
    else
      toast({
        tone: 'ok',
        title: 'Conexión restablecida',
        body: pendingRecs.length ? `${pendingRecs.length} registro(s) sincronizados sin duplicados.` : 'Todo está al día.',
      })
  }
  const resolveConflict = (id: string, choice: 'local' | 'remoto') => {
    update((st) => {
      const c = st.conflicts.find((x) => x.id === id)!
      let orders = st.orders
      if (choice === 'remoto') {
        const lineId = c.field.match(/Procedimiento (\S+):/)?.[1]
        orders = orders.map((o) =>
          o.id !== c.orderId ? o : { ...o, lines: o.lines.map((l) => (l.id === lineId ? { ...l, authorized: Math.max(l.authorized - 1, 0) } : l)) },
        )
      }
      const next = {
        ...st,
        orders,
        conflicts: st.conflicts.map((x) => (x.id === id ? { ...x, status: 'resuelto' as const, choice } : x)),
        audit: [
          ...st.audit,
          ev({
            type: 'conflicto',
            title: `Conflicto resuelto: se conservó la versión ${choice === 'local' ? 'local' : 'remota'}`,
            orderId: c.orderId,
            before: c.local,
            after: c.remote,
          }),
        ],
      }
      return reconcileDiscrepancies(next, nowIso())
    })
  }

  const resetDemo = async () => {
    await clearState()
    const st = buildSeed()
    setDateFormat(st.settings.dateFormat)
    setS(st)
    setConnection('online')
    toast({ tone: 'ok', title: 'Datos de demostración restablecidos' })
  }

  return {
    s,
    connection,
    syncing,
    toasts,
    toast,
    dismissToast,
    act: {
      verify,
      createDisc,
      updateDisc,
      correctRecord,
      voidRecord,
      addReprocess,
      updateReprocess,
      voidReprocess,
      addManualDiscrepancy,
      resolveDiscrepancy,
      addPatient,
      createOrder,
      updateOrder,
      updateLine,
      runSync,
      simulateQuote,
      simulateActivity,
      processDocument,
      resolveReview,
      upsertCatalog,
      saveChart,
      deleteChart,
      updateSettings,
      commitImport,
      setOnline,
      resolveConflict,
      resetDemo,
      registerIntake,
      deliverDiscs,
      assignNumber,
      returnDisc,
      correctMovement,
      commitInventoryImport,
      nextUnits,
    },
  }
}

function summarize(o: Order, changes: Partial<Order>) {
  return Object.keys(changes)
    .map((k) => `${k}: ${JSON.stringify((o as any)[k])}`)
    .join(' · ')
}

type Store = ReturnType<typeof useStoreImpl>
const Ctx = createContext<Store | null>(null)
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const store = useStoreImpl()
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}
export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('StoreProvider missing')
  return c
}
/** Estado garantizado (solo usar dentro de la app ya cargada). */
export function useApp() {
  const c = useStore()
  return { ...c, s: c.s as AppState }
}

// ---------- Router por hash ----------
export function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash || '#/')
  useEffect(() => {
    const on = () => setHash(window.location.hash || '#/')
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return useMemo(() => {
    const [path, qs] = hash.slice(1).split('?')
    const parts = path.split('/').filter(Boolean)
    const query = Object.fromEntries(new URLSearchParams(qs ?? ''))
    return { path, parts, query }
  }, [hash])
}
export const go = (to: string) => {
  window.location.hash = to.startsWith('#') ? to : '#' + to
  window.scrollTo({ top: 0 })
}
