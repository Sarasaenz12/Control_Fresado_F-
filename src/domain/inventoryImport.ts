// ===== Importación del inventario histórico: validación y plan de carga (puros, sin React) =====
// Nunca se inventan fechas, números ni estados: lo que no se puede leer queda «en revisión».
import type { AppState, Disc, DiscStatus, InventoryMovement } from '../models/types'
import { DISC_STATUS_LABEL, PENDING_NUMBER, findDisc, matchReferences, normalizeNumber, referenceFull } from './inventory'
import { fdate } from './labels'

export type Kind = 'salida' | 'nuevo'
export const SHEETS: { id: string; label: string; kind: Kind; file: string }[] = [
  { id: 'salida', label: 'Salida de zirconio', kind: 'salida', file: 'Salida de zirconio' },
  { id: 'nuevo_st', label: 'Zirconio nuevo ST', kind: 'nuevo', file: 'Zirconio nuevo ST' },
  { id: 'nuevo_duo', label: 'Zirconio nuevo DUO ML', kind: 'nuevo', file: 'Zirconio nuevo DUO ML' },
  { id: 'aidite_cercon', label: 'Zirconio Aidite y Cercon', kind: 'salida', file: 'Zirconio Aidite y Cercon' },
]
export const FIELDS = [
  { id: 'fecha_ingreso', label: 'Fecha de ingreso', re: /ingreso|compra/i },
  { id: 'proveedor', label: 'Proveedor', re: /proveedor/i },
  { id: 'referencia', label: 'Referencia (98x18 A2 o código)', re: /referencia|medida|c[oó]digo/i },
  { id: 'marca', label: 'Marca', re: /marca/i },
  { id: 'tipo', label: 'Tipo', re: /^tipo/i },
  { id: 'cantidad', label: 'Cantidad', re: /cant/i },
  { id: 'numero', label: 'Número de disco', re: /n[uú]mero|disco/i },
  { id: 'fecha_entrega', label: 'Fecha de inicio / salida', re: /salida|entrega|inicio/i },
  { id: 'area', label: 'Área', re: /[aá]rea/i },
  { id: 'recibe', label: 'Persona que recibe', re: /recibe/i },
  { id: 'fecha_final', label: 'Fecha final', re: /final|fin|devol/i },
  { id: 'estado', label: 'Estado', re: /estado/i },
  { id: 'notas', label: 'Observaciones', re: /observ|nota/i },
] as const
export type F = (typeof FIELDS)[number]['id']
export type StateMode = 'columna' | DiscStatus
export type RowStatus = 'nuevo' | 'vincula' | 'duplicado' | 'revision'
export interface Row {
  i: number
  raw: Record<string, string>
  status: RowStatus
  issues: string[]
  notes: string[]
  plan?: Plan
}
export type Plan =
  | { kind: 'stock'; reference: string; qty: number; date: string; supplier?: string }
  | {
      kind: 'disc'
      reference?: string
      number?: string
      status: DiscStatus
      deliveredAt?: string
      finishedAt?: string
      area?: string
      recipient?: string
      existing?: string
    }

export const parseDate = (v?: string) => {
  if (!v) return ''
  const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return /^\d{4}-\d{2}-\d{2}/.test(v.trim()) ? v.trim().slice(0, 10) : ''
}
const STATUS_WORDS: [RegExp, DiscStatus][] = [
  [/elimin|desech|descart/i, 'eliminado'],
  [/retir|agotad|termin|devuelt/i, 'retirado'],
  [/uso|utiliz|entreg|activo/i, 'en_uso'],
  [/disponib|nuevo|bodega|stock/i, 'disponible'],
]

/** Sugiere qué columna del archivo corresponde a cada campo, por su patrón y sin repetir columnas. */
export function suggestColumns<K extends string>(fields: readonly { id: K; re: RegExp }[], headers: string[]): Partial<Record<K, string>> {
  const m: Partial<Record<K, string>> = {}
  fields.forEach((f) => {
    const h = headers.find((x) => f.re.test(x) && !Object.values(m).includes(x))
    if (h) m[f.id] = h
  })
  return m
}

/** Sugiere qué columna del archivo corresponde a cada campo del inventario. */
export const suggestMapping = (headers: string[]): Partial<Record<F, string>> => suggestColumns(FIELDS, headers)

/** Valida cada fila contra el catálogo y el inventario: nueva, vincula un disco existente, duplicada o pendiente de revisión. */
export function validateImportRows(s: AppState, raw: Record<string, string>[], map: Partial<Record<F, string>>, mode: StateMode, kind: Kind): Row[] {
  const seen = new Set<string>()
  const numbersInFile = new Set<string>()
  return raw.map((r, i): Row => {
    const g = (k: F) => (map[k] ? String(r[map[k]!] ?? '').trim() : '')
    const issues: string[] = []
    const notes: string[] = []
    const key = Object.values(r).join('|').toLowerCase()
    if (seen.has(key)) return { i, raw: r, status: 'duplicado', issues: ['Fila repetida en el archivo'], notes }
    seen.add(key)
    // Referencia
    const refTxt = g('referencia')
    let reference: string | undefined
    if (refTxt) {
      const m = matchReferences(s, refTxt, g('marca') || undefined, g('tipo') || undefined)
      if (m.length === 1) reference = m[0].id
      else if (m.length > 1)
        issues.push(`Referencia ambigua «${refTxt}»: coincide con ${m.map((x) => referenceFull(s, x.id)).join(' y ')}. Indica marca y tipo.`)
      else
        issues.push(
          `Referencia «${refTxt}${g('marca') ? ' · ' + g('marca') : ''}${g('tipo') ? ' ' + g('tipo') : ''}» no existe en el catálogo. Créala en Configuración y vuelve a validar.`,
        )
    }
    // Estado
    let status: DiscStatus | undefined = mode === 'columna' ? undefined : mode
    if (mode === 'columna') {
      const e = g('estado')
      if (!e) {
        if (kind === 'nuevo') status = 'disponible'
        else issues.push('Estado vacío: no se puede deducir si el disco está en uso o retirado.')
      } else {
        status = STATUS_WORDS.find(([re]) => re.test(e))?.[1]
        if (!status) issues.push(`Estado no reconocido: «${e}»`)
      }
    }
    // Ingreso de discos nuevos (suma existencias)
    if (status === 'disponible') {
      const qtyTxt = g('cantidad')
      const qty = qtyTxt ? Number(qtyTxt) : Number.NaN
      const date = parseDate(g('fecha_ingreso'))
      if (!refTxt) issues.push('Sin referencia')
      if (!date) issues.push('Sin fecha de ingreso (no se inventa)')
      if (!Number.isInteger(qty) || qty < 1) issues.push(qtyTxt ? `Cantidad no válida: «${qtyTxt}»` : 'Sin cantidad')
      if (issues.length) return { i, raw: r, status: 'revision', issues, notes }
      const sup = s.catalogs.suppliers.find((l) => l.name.toLowerCase() === g('proveedor').toLowerCase())?.id
      if (g('proveedor') && !sup)
        notes.push(`Proveedor «${g('proveedor')}» no está en el catálogo: se conserva en observaciones (agrégalo en Configuración si lo necesitas)`)
      return { i, raw: r, status: 'nuevo', issues, notes, plan: { kind: 'stock', reference: reference!, qty, date, supplier: sup } }
    }
    // Disco ya entregado (en uso, retirado o eliminado): una fila = un disco físico
    const number = g('numero') ? normalizeNumber(g('numero')) : undefined
    const deliveredAt = parseDate(g('fecha_entrega')) || undefined
    const finishedAt = parseDate(g('fecha_final')) || undefined
    if (g('fecha_entrega') && !deliveredAt) issues.push(`Fecha de inicio no reconocida: «${g('fecha_entrega')}»`)
    if (g('fecha_final') && !finishedAt) issues.push(`Fecha final no reconocida: «${g('fecha_final')}»`)
    if (deliveredAt && finishedAt && finishedAt < deliveredAt)
      issues.push(`La fecha final (${fdate(finishedAt)}) es anterior a la fecha de inicio (${fdate(deliveredAt)})`)
    if (status === 'en_uso' && finishedAt) issues.push('Tiene fecha final pero el estado es «en uso»')
    if (g('cantidad') && Number(g('cantidad')) !== 1) issues.push('En hojas de salida cada fila debe corresponder a un solo disco')
    if (number && numbersInFile.has(number)) issues.push(`El número ${number} aparece en varias filas con datos distintos`)
    if (number) numbersInFile.add(number)
    if (!refTxt && !number) issues.push('Sin referencia ni número de disco: no se puede identificar')
    if (issues.length) return { i, raw: r, status: 'revision', issues, notes }
    const area = s.catalogs.areas.find((a) => a.name.toLowerCase().startsWith(g('area').toLowerCase().slice(0, 4)) && g('area'))?.id
    if (!number) notes.push(`Sin número: quedará «${PENDING_NUMBER}»`)
    if (!deliveredAt) notes.push('Sin fecha de inicio: se deja vacía')
    if ((status === 'retirado' || status === 'eliminado') && !finishedAt) notes.push('Retirado sin fecha final: se deja vacía')
    const existing = number ? findDisc(s, number) : undefined
    if (existing) {
      if (existing.status === 'disponible')
        return {
          i,
          raw: r,
          status: 'revision',
          issues: [`${number} figura en el inventario disponible del aplicativo; regístralo como entrega desde Inventario`],
          notes,
        }
      if (existing.status !== 'en_uso' && existing.status !== status)
        return {
          i,
          raw: r,
          status: 'revision',
          issues: [`${number} ya está ${DISC_STATUS_LABEL[existing.status].toLowerCase()} en el aplicativo; la hoja dice «${g('estado')}»`],
          notes,
        }
      if (existing.status === status && (existing.finishedAt ?? '') === (finishedAt ?? existing.finishedAt ?? ''))
        return { i, raw: r, status: 'duplicado', issues: [`${number} ya está registrado con el mismo estado`], notes }
      if (existing.status === status && existing.finishedAt && finishedAt && existing.finishedAt.slice(0, 10) !== finishedAt)
        return {
          i,
          raw: r,
          status: 'revision',
          issues: [
            `${number} ya está ${DISC_STATUS_LABEL[existing.status].toLowerCase()} con fecha final ${fdate(existing.finishedAt)}; la hoja indica ${fdate(finishedAt)}. Corrige el movimiento si corresponde.`,
          ],
          notes,
        }
      if (existing.deliveredAt && deliveredAt && existing.deliveredAt.slice(0, 10) !== deliveredAt)
        notes.push(`La hoja indica inicio ${fdate(deliveredAt)}; se conserva el registrado en el aplicativo (${fdate(existing.deliveredAt)})`)
      if (finishedAt && existing.deliveredAt && finishedAt < existing.deliveredAt.slice(0, 10))
        return {
          i,
          raw: r,
          status: 'revision',
          issues: [`La fecha final es anterior al inicio registrado en el aplicativo (${fdate(existing.deliveredAt)})`],
          notes,
        }
      const uses = [
        ...s.records.filter((x) => x.discId === existing.id && !x.voided).map((x) => (x.milledAt ?? x.registeredAt).slice(0, 10)),
        ...s.reprocesses.filter((x) => x.discId === existing.id && !x.voided).map((x) => x.date.slice(0, 10)),
      ].sort((a, b) => a.localeCompare(b))
      const lastUse = uses[uses.length - 1],
        firstUse = uses[0]
      if (finishedAt && lastUse && finishedAt < lastUse)
        return { i, raw: r, status: 'revision', issues: [`Tiene fresados registrados hasta ${fdate(lastUse)}, después de la fecha final de la hoja`], notes }
      if (!existing.deliveredAt && deliveredAt && firstUse && firstUse < deliveredAt)
        return {
          i,
          raw: r,
          status: 'revision',
          issues: [`Tiene trabajos registrados desde ${fdate(firstUse)}, antes de la fecha de inicio de la hoja (${fdate(deliveredAt)})`],
          notes,
        }
      notes.push(`Se vincula al disco existente ${number} (no se duplica; sus fresados se conservan)`)
      return {
        i,
        raw: r,
        status: 'vincula',
        issues,
        notes,
        plan: {
          kind: 'disc',
          reference,
          number,
          status: status!,
          deliveredAt: existing.deliveredAt?.slice(0, 10) ?? deliveredAt,
          finishedAt,
          area,
          recipient: g('recibe') || undefined,
          existing: existing.id,
        },
      }
    }
    return {
      i,
      raw: r,
      status: 'nuevo',
      issues,
      notes,
      plan: { kind: 'disc', reference, number, status: status!, deliveredAt, finishedAt, area, recipient: g('recibe') || undefined },
    }
  })
}

export interface ImportCommit {
  discs: Disc[]
  updates: { id: string; patch: Partial<Disc> }[]
  movements: Omit<InventoryMovement, 'id' | 'at' | 'by'>[]
  /** Discos nuevos que suman existencias. */
  units: number
  /** Discos históricos creados (no suman existencias). */
  created: number
  /** Discos existentes completados (no se duplican). */
  linked: number
}

/** Cantidad de ids internos que hacen falta para importar las filas válidas (con holgura). */
export const idsNeeded = (rows: Row[]) => {
  const ok = importableRows(rows)
  return ok.filter((r) => r.plan!.kind === 'stock').reduce((a, r) => a + (r.plan as Extract<Plan, { kind: 'stock' }>).qty, 0) + ok.length + 5
}

const importableRows = (rows: Row[]) => rows.filter((r) => (r.status === 'nuevo' || r.status === 'vincula') && r.plan)

/** Arma los discos, actualizaciones y movimientos de la importación a partir de las filas ya validadas. `ids`: unidades internas libres. */
export function buildImportCommit(s: AppState, rows: Row[], ids: string[], sheetFile: string, now: string, today: string): ImportCommit {
  const ok = importableRows(rows)
  const stockRows = ok.filter((r) => r.plan!.kind === 'stock')
  let k = 0
  const discs: Disc[] = []
  const updates: ImportCommit['updates'] = []
  const movements: ImportCommit['movements'] = []
  const orig = (r: Row) =>
    'Valores originales: ' +
    Object.entries(r.raw)
      .filter(([, v]) => v)
      .map(([h, v]) => `${h}: ${v}`)
      .join(' · ')
  const src = (r: Row) => `${sheetFile} · fila ${r.i + 2}`
  // Ingresos: suman existencias de la referencia (sin facturas)
  for (const r of stockRows) {
    const p = r.plan as Extract<Plan, { kind: 'stock' }>
    const unitIds = ids.slice(k, k + p.qty)
    k += p.qty
    const ref = s.catalogs.references.find((x) => x.id === p.reference)!
    unitIds.forEach((id) =>
      discs.push({
        id,
        material: ref.material,
        brand: ref.brand,
        color: ref.color,
        thickness: ref.thickness,
        area: '',
        reference: ref.id,
        type: ref.type,
        diameter: ref.diameter,
        status: 'disponible',
        origin: 'ingreso',
        supplier: p.supplier,
        receivedAt: p.date,
        notes: `${src(r)}. ${orig(r)}`,
        createdAt: now,
      }),
    )
    movements.push({
      date: p.date,
      type: 'ingreso',
      discIds: unitIds,
      reference: ref.id,
      qty: p.qty,
      fromStatus: null,
      toStatus: 'disponible',
      supplier: p.supplier,
      notes: `Importado · ${src(r)}`,
    })
  }
  for (const r of ok.filter((x) => x.plan!.kind === 'disc')) {
    const p = r.plan as Extract<Plan, { kind: 'disc' }>
    const ref = s.catalogs.references.find((x) => x.id === p.reference)
    const note = `${src(r)}. ${orig(r)}`
    if (p.existing) {
      const d = s.discs.find((x) => x.id === p.existing)!
      const patch: Partial<Disc> = { status: p.status }
      if (!d.reference && ref) Object.assign(patch, { reference: ref.id, type: ref.type, diameter: ref.diameter })
      if (p.finishedAt) patch.finishedAt = p.finishedAt
      if (!d.deliveredAt && p.deliveredAt) patch.deliveredAt = p.deliveredAt
      if (!d.deliveredTo && p.recipient) patch.deliveredTo = p.recipient
      patch.notes = [d.notes, note].filter(Boolean).join(' | ')
      updates.push({ id: d.id, patch })
      movements.push({
        date: p.finishedAt ?? today,
        type: 'importacion',
        discIds: [d.id],
        reference: ref?.id ?? d.reference,
        qty: 1,
        fromStatus: d.status,
        toStatus: p.status,
        number: d.number,
        notes: `Vinculado desde ${src(r)}`,
      })
    } else {
      const id = ids[k++]
      discs.push({
        id,
        number: p.number,
        material: ref?.material ?? '',
        brand: ref?.brand ?? '',
        color: ref?.color ?? '',
        thickness: ref?.thickness ?? '',
        area: p.area ?? '',
        reference: ref?.id,
        type: ref?.type,
        diameter: ref?.diameter,
        status: p.status,
        origin: 'historico',
        deliveredAt: p.deliveredAt,
        deliveredTo: p.recipient,
        finishedAt: p.finishedAt,
        notes: note,
        createdAt: now,
      })
      movements.push({
        date: p.deliveredAt ?? p.finishedAt ?? today,
        type: 'importacion',
        discIds: [id],
        reference: ref?.id,
        qty: 1,
        fromStatus: null,
        toStatus: p.status,
        number: p.number,
        area: p.area,
        recipient: p.recipient,
        notes: `Disco histórico importado (no suma existencias) · ${src(r)}`,
      })
    }
  }
  return {
    discs,
    updates,
    movements,
    units: stockRows.reduce((a, r) => a + (r.plan as Extract<Plan, { kind: 'stock' }>).qty, 0),
    created: discs.filter((d) => d.status !== 'disponible').length,
    linked: updates.length,
  }
}
