// ===== Catálogos y referencias de disco contra el servidor (puro) =====
// El backend administra cinco catálogos (material, marca, tipo de disco, color y proveedor) y las referencias, que
// combinan los cuatro primeros con diámetro y altura. Aquí se valida igual que el servidor antes de enviar, para
// avisar en el campo; el servidor sigue siendo la autoridad (duplicados, ids inexistentes).

export type CatalogKindApi = 'materials' | 'brands' | 'disc-types' | 'colors' | 'suppliers'

export const CATALOGS_API: { kind: CatalogKindApi; label: string; hint: string }[] = [
  { kind: 'materials', label: 'Materiales', hint: 'Zirconio, PMMA…' },
  { kind: 'brands', label: 'Marcas', hint: '' },
  { kind: 'disc-types', label: 'Tipos de disco', hint: 'ST, DUO ML, HT, XT, 3D, PMMA…' },
  { kind: 'colors', label: 'Colores', hint: 'Se guardan en mayúscula (A2, B1…).' },
  { kind: 'suppliers', label: 'Proveedores', hint: 'Se eligen al registrar un ingreso de discos.' },
]

/** Nombre de una opción: el servidor lo recorta y exige de 1 a 60 caracteres. */
export function catalogNameError(name: string): string | null {
  const n = name.trim()
  if (!n) return 'Escribe un nombre.'
  return n.length > 60 ? 'Máximo 60 caracteres.' : null
}

/** Formulario de una referencia: todo como texto, tal como llega de los campos. */
export interface ReferenceDraft {
  materialId: string
  brandId: string
  discTypeId: string
  colorId: string
  diameter: string
  height: string
  minStock: string
  code: string
}

export type ReferenceField = keyof ReferenceDraft
type Errors = Partial<Record<ReferenceField, string>>
type Result<B> = { ok: true; body: B } | { ok: false; errors: Errors }

export const emptyReferenceDraft = (): ReferenceDraft => ({
  materialId: '',
  brandId: '',
  discTypeId: '',
  colorId: '',
  diameter: '',
  height: '',
  minStock: '',
  code: '',
})

/** Para editar: una referencia existente solo cambia su mínimo y su código (su identidad no cambia). */
export const referenceDraftFrom = (r: { minStock: number | null; code: string | null }): ReferenceDraft => ({
  ...emptyReferenceDraft(),
  minStock: r.minStock === null ? '' : String(r.minStock),
  code: r.code ?? '',
})

// Entero dentro de [min, max]; `null` si el texto no lo es.
function int(text: string, min: number, max: number): number | null {
  const t = text.trim()
  if (!/^-?\d+$/.test(t)) return null
  const n = Number(t)
  return n >= min && n <= max ? n : null
}

/** Un mínimo escrito: vacío = sin mínimo; si no, un entero de 0 en adelante. */
export function minStockDraft(raw: string): { minStock: number | null; error: string | null } {
  if (!raw.trim()) return { minStock: null, error: null }
  const minStock = int(raw, 0, 100_000)
  return { minStock, error: minStock === null ? 'Un número entero igual o mayor que 0.' : null }
}

// Mínimo y código: comunes a crear y editar. Vacíos se envían como `null` (sin mínimo propio, sin código).
function optionalFields(d: ReferenceDraft, errors: Errors) {
  const { minStock, error } = minStockDraft(d.minStock)
  if (error) errors.minStock = error
  const code = d.code.trim() || null
  if (code && code.length > 60) errors.code = 'Máximo 60 caracteres.'
  return { minStock, code }
}

const done = <B>(errors: Errors, body: B): Result<B> => (Object.keys(errors).length ? { ok: false, errors } : { ok: true, body })

export function referenceCreateBody(d: ReferenceDraft) {
  const errors: Errors = {}
  for (const f of ['materialId', 'brandId', 'discTypeId', 'colorId'] as const) if (!d[f]) errors[f] = 'Elige una opción.'
  const diameter = int(d.diameter, 1, 300)
  const height = int(d.height, 1, 100)
  if (diameter === null) errors.diameter = 'Entre 1 y 300 mm.'
  if (height === null) errors.height = 'Entre 1 y 100 mm.'
  const optional = optionalFields(d, errors)
  const { materialId, brandId, discTypeId, colorId } = d
  return done(errors, { materialId, brandId, discTypeId, colorId, diameter: diameter!, height: height!, ...optional })
}

export function referenceUpdateBody(d: ReferenceDraft) {
  const errors: Errors = {}
  return done(errors, optionalFields(d, errors))
}
