// ===== Lo que pide el cliente además de los trabajos: observaciones, medio de pago, paciente y archivos (puro) =====
// El paciente es dato de salud: solo lo ven Camila y Leidy, y guardarlo exige que el doctor tenga su autorización. El
// técnico recibe las observaciones y los archivos, con un nombre que no dice de quién son (Sara, 26-dic-2026).
import { PAYMENT_METHOD_LABEL } from './paymentsApi'
import { fileSize } from './reviewDocsApi'

/** Los dos medios de pago del formulario. Es lo que el cliente eligió al pedir, no un abono. */
export type ChosenMethodApi = 'TRANSFER' | 'CASH'
export const CHOSEN_METHOD_OPTIONS = (['TRANSFER', 'CASH'] as const).map((value) => ({ value, label: PAYMENT_METHOD_LABEL[value] }))

export interface OrderRequestApi {
  observations: string | null
  paymentMethod: ChosenMethodApi | null
  patient: { name: string | null; identification: string | null } | null
  /** Quién declaró la autorización del paciente; null si no hay paciente o llegó del formulario. */
  consent: { by: string; at: string } | null
}

export interface OrderFileApi {
  id: string
  /** «Archivo 1», «Archivo 2»… No cambia aunque se quiten otros. */
  position: number
  /** null en los enlaces al Drive. */
  name: string | null
  size: number | null
  /** Enlace al Drive del formulario; null si está guardado en Vantia. */
  url: string | null
  uploadedBy: string | null
  uploadedAt: string
}

/** Lo que recibe el técnico. */
export interface OrderBriefApi {
  observations: string | null
  files: OrderFileApi[]
}

export interface RequestDraft {
  observations: string
  paymentMethod: ChosenMethodApi | ''
  patientName: string
  patientIdentification: string
  consent: boolean
}
export const emptyRequestDraft = (): RequestDraft => ({ observations: '', paymentMethod: '', patientName: '', patientIdentification: '', consent: false })

export const toRequestDraft = (r: OrderRequestApi): RequestDraft => ({
  observations: r.observations ?? '',
  paymentMethod: r.paymentMethod ?? '',
  patientName: r.patient?.name ?? '',
  patientIdentification: r.patient?.identification ?? '',
  consent: false,
})

const patientKey = (d: RequestDraft) => `${d.patientName.trim()}|${d.patientIdentification.trim()}`

/** Hay paciente y no es el que ya estaba guardado: hay que declarar su autorización. */
export const needsConsent = (d: RequestDraft, saved: RequestDraft = emptyRequestDraft()) => patientKey(d) !== '|' && patientKey(d) !== patientKey(saved)

export const requestBody = (d: RequestDraft) => {
  const name = d.patientName.trim() || null
  const identification = d.patientIdentification.trim() || null
  return {
    observations: d.observations.trim() || null,
    paymentMethod: d.paymentMethod || null,
    patient: name || identification ? { name, identification } : null,
    consent: d.consent,
  }
}
export type RequestBody = ReturnType<typeof requestBody>

/** Sin nada escrito no hay qué guardar. */
export const isEmptyRequest = (d: RequestDraft) => {
  const { observations, paymentMethod, patient } = requestBody(d)
  return !observations && !paymentMethod && !patient
}

export const CONSENT_ERROR = 'Marca la casilla para guardar los datos del paciente.'
export const consentError = (d: RequestDraft, saved?: RequestDraft) => (needsConsent(d, saved) && !d.consent ? CONSENT_ERROR : null)

/** Tamaño máximo por defecto del servidor (`MAX_ORDER_FILE_BYTES`). */
const MAX_FILE_BYTES = 100 * 1024 * 1024
const EXTENSIONS = ['stl', 'ply', 'obj', 'zip', 'pdf', 'jpg', 'jpeg', 'png', 'webp', 'heic']
export const ORDER_FILE_ACCEPT = EXTENSIONS.map((e) => `.${e}`).join(',')

/** Para avisar antes de enviar; el servidor vuelve a revisar. */
export function orderFileError(file: { name: string; size: number }): string | null {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!EXTENSIONS.includes(extension)) return `«${file.name}» no se puede subir: se aceptan STL, PLY, OBJ, ZIP, PDF y fotos.`
  if (file.size === 0) return `«${file.name}» está vacío.`
  return file.size > MAX_FILE_BYTES ? `«${file.name}» pesa ${fileSize(file.size)}; el máximo es 100 MB.` : null
}

/** El primer problema de varios archivos, o null si todos sirven. */
export const orderFilesError = (files: { name: string; size: number }[]) => files.map(orderFileError).find((e) => e !== null) ?? null

/** «Paciente.stl · 2 MB»; de un enlace solo se sabe que está en Drive. */
export const fileDetail = (f: OrderFileApi) => (f.url ? 'En el Drive del formulario' : `${f.name} · ${fileSize(f.size ?? 0)}`)

export const fileReasonError = (reason: string) => {
  const { length } = reason.trim()
  return length < 3 || length > 200 ? 'Escribe el motivo, de 3 a 200 caracteres.' : null
}
