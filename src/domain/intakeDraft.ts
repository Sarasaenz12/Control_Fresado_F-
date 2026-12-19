// ===== Ingreso de discos contra el servidor: borrador, validación inmediata y cuerpo de la petición (puros) =====
// Las reglas reflejan las del backend (`createIntakeSchema` y `findItemsProblem`): el servidor sigue siendo la autoridad.

export interface IntakeLine {
  referenceId: string
  quantity: number
}

export interface IntakeDraft {
  supplier: string
  invoiceNumber: string
  /** Día de la compra, `AAAA-MM-DD`. */
  date: string
  lines: IntakeLine[]
}

/** Tope por línea del servidor: evita crear miles de discos de golpe. */
export const MAX_QUANTITY_PER_LINE = 1000

/** Borrador nuevo: fecha del día y una línea (con la referencia sugerida, si la hay). */
export const emptyIntake = (day: string, referenceId = ''): IntakeDraft => ({
  supplier: '',
  invoiceNumber: '',
  date: day,
  lines: [{ referenceId, quantity: 1 }],
})

const textError = (value: string, missing: string, max: number) => {
  const v = value.trim()
  if (!v) return missing
  return v.length > max ? `Máximo ${max} caracteres.` : ''
}

/** Errores por campo (`supplier`, `invoiceNumber`, `date`, `lines`, `lines.<i>.referenceId|quantity`); vacío si es válido. */
export function intakeErrors(d: IntakeDraft, today: string): Record<string, string> {
  const e: Record<string, string> = {}
  const set = (k: string, msg: string) => {
    if (msg) e[k] = msg
  }
  set('supplier', textError(d.supplier, 'Escribe el proveedor.', 60))
  set('invoiceNumber', textError(d.invoiceNumber, 'Escribe el número de factura.', 40))
  if (!d.date) e.date = 'Elige la fecha de compra.'
  else if (d.date > today) e.date = 'La fecha no puede ser futura.'
  if (!d.lines.length) e.lines = 'El ingreso necesita al menos una referencia.'
  d.lines.forEach((l, i) => {
    if (!l.referenceId) e[`lines.${i}.referenceId`] = 'Elige la referencia.'
    if (!Number.isInteger(l.quantity) || l.quantity < 1 || l.quantity > MAX_QUANTITY_PER_LINE)
      e[`lines.${i}.quantity`] = `Entre 1 y ${MAX_QUANTITY_PER_LINE} unidades.`
  })
  const refs = d.lines.map((l) => l.referenceId).filter(Boolean)
  if (new Set(refs).size !== refs.length) e.lines = 'Una referencia solo puede aparecer una vez en el ingreso.'
  return e
}

/** Cuerpo de `POST /api/inventory/intakes`. */
export const intakeRequest = (d: IntakeDraft) => ({
  supplier: d.supplier.trim(),
  invoiceNumber: d.invoiceNumber.trim(),
  date: d.date,
  items: d.lines,
})

/** Unidades del ingreso (un disco por unidad). */
export const intakeUnits = (lines: IntakeLine[]) => lines.reduce((a, l) => a + l.quantity, 0)
