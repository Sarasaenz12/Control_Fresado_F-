// ===== Selector de disco: búsqueda, discos sin número y registro rápido de un disco sin ingreso documentado (puros) =====
import type { AppState, Catalogs, Disc } from '../models/types'
import { NUMBER_RE, findDisc, normalizeNumber } from './inventory'
import type { NewDisc } from './millingOps'
import { nm } from './names'

const STATUS_ORDER = { en_uso: 0, retirado: 1, eliminado: 2, disponible: 3 } as const

/** Hasta 8 discos que se pueden usar (no disponibles), por número, referencia o marca; primero los en uso y del material sugerido. */
export function discMatches(s: AppState, q: string, material?: string): Disc[] {
  const t = q.trim().toLowerCase().replace(/x/g, '×')
  return s.discs
    .filter((d) => d.status !== 'disponible')
    .filter((d) => {
      if (!t) return true
      const ref = s.catalogs.references.find((r) => r.id === d.reference)
      return [d.number ?? '', d.id, ref?.name ?? '', nm(s.catalogs.brands, d.brand)].join(' ').toLowerCase().includes(t)
    })
    .sort(
      (a, b) =>
        STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
        (a.material === material ? -1 : 0) - (b.material === material ? -1 : 0) ||
        (a.number ?? 'zz').localeCompare(b.number ?? 'zz'),
    )
    .slice(0, 8)
}

/** Discos entregados que aún no tienen número (se les puede asignar el tecleado). */
export const discsWithoutNumber = (s: AppState) => s.discs.filter((d) => d.status === 'en_uso' && !d.number)

/** Borrador del registro rápido de un disco. */
export interface QuickDisc {
  id: string
  material: string
  brand: string
  color: string
  thickness: string
  area: string
  notes: string
  reference: string
  type: string
  diameter: string
  deliveredAt: string
  status: 'en_uso' | 'retirado'
  finishedAt: string
}

/** Borrador con el número tecleado, el material sugerido y el área por defecto. */
export const newQuickDisc = (s: AppState, id?: string, material?: string): QuickDisc => ({
  id: id ?? '',
  material: material ?? '',
  brand: '',
  color: '',
  thickness: '',
  area: s.settings.inventory.defaultArea,
  notes: '',
  reference: '',
  type: '',
  diameter: '',
  deliveredAt: '',
  status: 'en_uso',
  finishedAt: '',
})

/** Elegir una referencia completa sus características; quitarla las conserva. */
export function applyReference(c: Catalogs, d: QuickDisc, refId: string): QuickDisc {
  const r = c.references.find((x) => x.id === refId)
  return r
    ? { ...d, reference: refId, material: r.material, brand: r.brand, color: r.color, thickness: r.thickness, type: r.type, diameter: r.diameter }
    : { ...d, reference: '' }
}

/** Errores por campo del registro rápido (vacío = válido). `full`: registro desde Discos, con estado y fecha final. */
export function validateQuickDisc(s: AppState, d: QuickDisc, full: boolean, day: string): Record<string, string> {
  const e: Record<string, string> = {}
  const id = normalizeNumber(d.id)
  if (!NUMBER_RE.test(id)) e.id = 'Usa un número entero (ej. 252) o el identificador histórico del disco (ej. ZR-00160).'
  else if (findDisc(s, id)) e.id = 'Ya existe un disco con ese número. El número de disco es único.'
  ;(['material', 'brand', 'color', 'thickness', 'area'] as const).forEach((k) => {
    if (!d[k]) e[k] = 'Requerido'
  })
  if (d.deliveredAt && d.deliveredAt > day) e.deliveredAt = 'No puede ser futura.'
  if (full && d.status === 'retirado' && d.finishedAt && d.deliveredAt && d.finishedAt < d.deliveredAt) e.finishedAt = 'No puede ser anterior a la entrega.'
  return e
}

/** Disco a crear: el registro rápido entra en uso y como manual; el completo (histórico) conserva su estado y fecha final. */
export function quickDiscInput(d: QuickDisc, full: boolean): NewDisc {
  const id = normalizeNumber(d.id)
  return {
    id,
    number: id,
    material: d.material,
    brand: d.brand,
    color: d.color,
    thickness: d.thickness,
    area: d.area,
    notes: d.notes || undefined,
    reference: d.reference || undefined,
    type: d.type || undefined,
    diameter: d.diameter || undefined,
    deliveredAt: d.deliveredAt || undefined,
    origin: full ? 'historico' : 'manual',
    status: full ? d.status : 'en_uso',
    finishedAt: full && d.status === 'retirado' ? d.finishedAt || undefined : undefined,
  }
}
