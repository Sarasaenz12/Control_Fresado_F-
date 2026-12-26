// ===== Configuración: uso de cada opción de catálogo, validaciones de catálogos, stock mínimo y contraseña (puros) =====
import type { AppState, CatalogKey, Catalogs, Disc } from '../models/types'
import { referenceFull } from './inventory'

export type SettingsTab = 'catalogos' | 'usuarios' | 'papeles' | 'general' | 'integraciones' | 'importaciones'
const TABS: SettingsTab[] = ['catalogos', 'general', 'integraciones', 'importaciones']

/** Pestaña de configuración pedida por la ruta; si no existe, catálogos. «Usuarios» y «Papeles» solo con el servidor (`api`). */
export const settingsTab = (x?: string, api = false): SettingsTab =>
  [...TABS, ...(api ? (['usuarios', 'papeles'] as const) : [])].includes(x as SettingsTab) ? (x as SettingsTab) : 'catalogos'

type Reference = Catalogs['references'][number]
const REF_FIELDS = ['material', 'brand', 'type', 'diameter', 'thickness', 'color'] as const

/** Campo del disco (y de la referencia) que guarda cada característica. */
const DISC_FIELD: Partial<Record<CatalogKey, keyof Disc>> = {
  materials: 'material',
  brands: 'brand',
  colors: 'color',
  thicknesses: 'thickness',
  areas: 'area',
  discTypes: 'type',
  diameters: 'diameter',
  references: 'reference',
}
const IN_REFERENCES: CatalogKey[] = ['materials', 'brands', 'colors', 'thicknesses', 'discTypes', 'diameters']

/** Cuántos registros usan una opción del catálogo (por eso no se borra, solo se desactiva). */
export function catalogUsage(s: AppState, key: CatalogKey, id: string): number {
  if (key === 'procedures') return s.orders.reduce((a, o) => a + o.lines.filter((l) => l.procedure === id).length, 0)
  if (key === 'reasons') return s.reprocesses.filter((r) => r.reason === id).length
  if (key === 'retireReasons') return s.discs.filter((d) => d.retireReason === id).length
  if (key === 'suppliers') return s.discs.filter((d) => d.supplier === id).length
  if (key === 'locations') return s.discs.filter((d) => d.location === id).length
  const field = DISC_FIELD[key]
  if (!field) return 0
  const refs = IN_REFERENCES.includes(key) ? s.catalogs.references.filter((r) => (r as unknown as Record<string, unknown>)[field] === id).length : 0
  return s.discs.filter((d) => d[field] === id).length + refs
}

/** Opción nueva y vacía del catálogo: los procedimientos requieren fresado por defecto; las referencias traen sus características. */
export function newCatalogItem(key: CatalogKey) {
  return {
    id: '',
    name: '',
    active: true,
    ...(key === 'procedures' ? { requiresMilling: true } : {}),
    ...(key === 'references' ? { material: '', brand: '', type: '', diameter: '', thickness: '', color: '', code: '' } : {}),
  }
}

/** Stock mínimo escrito por la usuaria: entero ≥ 0 (los decimales se truncan). Vacío significa «usar el general», salvo que se exija un valor. */
export function parseMinStock(v: string | number | undefined | null, required = false): { ok: true; value?: number } | { ok: false } {
  if (v === '' || v === undefined || v === null) return required ? { ok: false } : { ok: true, value: undefined }
  const n = Math.floor(+v)
  return Number.isFinite(n) && n >= 0 ? { ok: true, value: n } : { ok: false }
}

/** Una referencia necesita las seis características y no puede repetir la combinación de otra. */
export function validateReference(s: AppState, d: Partial<Reference>): string | null {
  if (REF_FIELDS.some((k) => !d[k])) return 'Completa material, marca, tipo, diámetro, altura y color.'
  const dup = s.catalogs.references.find((r) => r.id !== d.id && REF_FIELDS.every((k) => r[k] === d[k]))
  return dup ? `Ya existe la referencia ${referenceFull(s, dup.id)}.` : null
}

/** Nombre de una opción: obligatorio y sin repetir otro del mismo catálogo (sin distinguir mayúsculas). */
export function validateCatalogName(s: AppState, key: CatalogKey, d: { id: string; name?: string }): { error: string } | { name: string } {
  const name = String(d.name ?? '').trim()
  if (!name) return { error: 'Escribe un nombre.' }
  const list = s.catalogs[key] as { id: string; name: string }[]
  if (list.some((x) => x.name.toLowerCase() === name.toLowerCase() && x.id !== d.id)) return { error: 'Ya existe una opción con ese nombre.' }
  return { name }
}

/** Cambio de contraseña: la actual, una nueva de al menos 8 caracteres con un número, y su confirmación igual. */
export function validatePasswordChange(current: string, next: string, confirm: string): string | null {
  if (!current) return 'Escribe tu contraseña actual.'
  if (next.length < 8 || !/\d/.test(next)) return 'La nueva contraseña debe tener al menos 8 caracteres y un número.'
  if (next !== confirm) return 'Las contraseñas no coinciden.'
  return null
}
