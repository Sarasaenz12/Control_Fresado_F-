// ===== Registrar un disco histórico (puro) =====
// Los que ya estaban en la fresadora o retirados antes de Vantia: sin ingreso, no suman existencias. Lo que no se sabe
// queda vacío. El servidor vuelve a validar y decide si el número está libre.
import type { DiscSeries } from './deliveryDraft'
import type { OrderAreaApi } from './orderListApi'

export type HistoricalStatusApi = 'IN_USE' | 'RETIRED'

export interface HistoricalDraft {
  /** Como está escrito en el disco: `160`, `PM05`, `ZR-00160`. */
  tag: string
  referenceId: string
  area: OrderAreaApi | ''
  status: HistoricalStatusApi
  deliveredOn: string
  endedOn: string
  notes: string
}

export interface HistoricalBody {
  number: { series: DiscSeries; sequence: number } | null
  code: string | null
  referenceId: string
  area: OrderAreaApi
  status: HistoricalStatusApi
  deliveredOn: string | null
  endedOn: string | null
  notes: string | null
}

export type HistoricalErrors = Partial<Record<keyof HistoricalDraft, string>>

export const emptyHistoricalDraft = (): HistoricalDraft => ({ tag: '', referenceId: '', area: '', status: 'IN_USE', deliveredOn: '', endedOn: '', notes: '' })

/** El número de una serie si lo es; lo demás (`ZR-00160`, `#053`, `191JG`) es un código antiguo. */
export function readDiscTag(raw: string): Pick<HistoricalBody, 'number' | 'code'> {
  const tag = raw.trim().toUpperCase()
  const m = /^(?:#?([1-9]\d{0,5})|(PM|J)0*([1-9]\d{0,5}))$/.exec(tag)
  if (!m) return { number: null, code: tag || null }
  const series = (m[2] ?? 'NUMERIC') as DiscSeries
  return { number: { series, sequence: Number(m[1] ?? m[3]) }, code: null }
}

export function historicalBody(d: HistoricalDraft, today: string): { ok: true; body: HistoricalBody } | { ok: false; errors: HistoricalErrors } {
  const errors: HistoricalErrors = {}
  const endedOn = d.status === 'RETIRED' ? d.endedOn : ''
  const notes = d.notes.trim()
  if (!d.tag.trim()) errors.tag = 'Escribe el número o el código que tiene el disco.'
  else if (d.tag.trim().length > 40) errors.tag = 'Máximo 40 caracteres.'
  if (!d.referenceId) errors.referenceId = 'Elige la referencia, o créala si no está.'
  if (!d.area) errors.area = 'Elige laboratorio o clínica.'
  if (d.deliveredOn > today) errors.deliveredOn = 'No puede ser futura.'
  if (endedOn > today) errors.endedOn = 'No puede ser futura.'
  else if (endedOn && endedOn < d.deliveredOn) errors.endedOn = 'No puede ser anterior a la entrega.'
  if (notes.length > 500) errors.notes = 'Máximo 500 caracteres.'
  if (Object.keys(errors).length) return { ok: false, errors }
  return {
    ok: true,
    body: {
      ...readDiscTag(d.tag),
      referenceId: d.referenceId,
      area: d.area as OrderAreaApi,
      status: d.status,
      deliveredOn: d.deliveredOn || null,
      endedOn: endedOn || null,
      notes: notes || null,
    },
  }
}
