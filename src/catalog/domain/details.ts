// ===== El paciente (va primero) y los últimos datos del pedido, los mismos del formulario de VANTIA (puro) =====

export type Priority = 'NORMAL' | 'PRIME'
export type PaymentMethod = 'TRANSFER' | 'CASH'
/** Recargo Prime sobre todos los trabajos. El servidor lo vuelve a calcular. */
export const PRIME_PERCENT = 30

export interface OrderDetails {
  patientName: string
  /** Solo se pide para el escaneo al paciente. */
  patientId: string
  /** El cliente declara que tiene la autorización del paciente. */
  patientConsent: boolean
  priority: Priority | null
  paymentMethod: PaymentMethod | null
  observations: string
}

export const EMPTY_DETAILS: OrderDetails = {
  patientName: '',
  patientId: '',
  patientConsent: false,
  priority: null,
  paymentMethod: null,
  observations: '',
}

/** Los datos del paciente no se guardan en el aparato: puede ser un computador compartido. */
export const withoutPatient = (d: OrderDetails): OrderDetails => ({ ...d, patientName: '', patientId: '', patientConsent: false })

export const PRIORITIES: { value: Priority; label: string; detail: string }[] = [
  { value: 'NORMAL', label: 'Normal', detail: '3 días hábiles' },
  { value: 'PRIME', label: 'Prime', detail: `1 día hábil · +${PRIME_PERCENT} %` },
]
export const PAYMENT_METHODS: { value: PaymentMethod; label: string; detail: string }[] = [
  { value: 'TRANSFER', label: 'Transferencia', detail: 'Al enviar te mostramos a dónde' },
  { value: 'CASH', label: 'Efectivo', detail: 'Pagas en la oficina de VANTIA' },
]
export const labelOf = <V extends string>(options: { value: V; label: string }[], value: V | null) => options.find((o) => o.value === value)?.label ?? ''

export type DetailProblems = Partial<Record<keyof OrderDetails, string>>

/** Lo primero que se pregunta: para quién es. */
export function findPatientProblems(d: OrderDetails, needsId: boolean): DetailProblems {
  const problems: DetailProblems = {}
  if (d.patientName.trim().length < 3) problems.patientName = 'Escribe el nombre y el apellido del paciente.'
  if (needsId && !d.patientId.trim()) problems.patientId = 'Para el escaneo al paciente necesitamos su identificación.'
  if (!d.patientConsent) problems.patientConsent = 'Sin la autorización del paciente no podemos recibir el pedido.'
  return problems
}

/** Lo último: qué tan rápido y cómo se paga. */
export function findDetailProblems(d: OrderDetails): DetailProblems {
  const problems: DetailProblems = {}
  if (!d.priority) problems.priority = 'Elige qué tan rápido lo quieres.'
  if (!d.paymentMethod) problems.paymentMethod = 'Elige cómo vas a pagar.'
  return problems
}
