// ===== Lista de clientes contra el servidor (puro) =====
// Quién pide a VANTIA: un doctor o un técnico que compra (no el técnico del laboratorio). Una ficha por persona; puede no
// tener cuenta en el portal y el correo es opcional. Quien tiene ReTHUS es doctor (Sara, 22-dic-2026).

import { matchesWords } from './search'

export type ClientTypeApi = 'DOCTOR' | 'DENTAL_TECHNICIAN'
export const CLIENT_TYPE_LABEL: Record<ClientTypeApi, string> = { DOCTOR: 'Doctor', DENTAL_TECHNICIAN: 'Técnico' }

export interface ClientApi {
  id: string
  /** `CD001` doctores, `CT001` técnicos: lo asigna Vantia y no cambia. Es lo que ve el técnico en su papel. */
  code: string
  name: string
  type: ClientTypeApi
  /** Lo escribe el cliente al registrarse en el catálogo; nulo = no se sabe. */
  rethus: string | null
  clinic: string | null
  phone: string | null
  email: string | null
  /** Apagado: no se puede elegir en órdenes nuevas. */
  active: boolean
}

export interface ClientDraft {
  name: string
  type: ClientTypeApi | ''
  clinic: string
  phone: string
  email: string
}

export const toClientDraft = (c: ClientApi | null, name = ''): ClientDraft => ({
  name: c?.name ?? name,
  type: c?.type ?? '',
  clinic: c?.clinic ?? '',
  phone: c?.phone ?? '',
  email: c?.email ?? '',
})

const MAX = { name: 100, clinic: 100, phone: 40, email: 254 }

/** Lo mismo que revisa el servidor, para avisar en el campo. El correo repetido lo decide él. */
export function clientErrors(d: ClientDraft): Partial<Record<keyof ClientDraft, string>> {
  const errors: Partial<Record<keyof ClientDraft, string>> = {}
  if (!d.name.trim()) errors.name = 'Escribe el nombre.'
  if (!d.type) errors.type = 'Elige doctor o técnico.'
  if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) errors.email = 'Revisa el correo.'
  for (const field of Object.keys(MAX) as (keyof typeof MAX)[]) {
    if (d[field].trim().length > MAX[field]) errors[field] = `Máximo ${MAX[field]} caracteres.`
  }
  return errors
}

export const clientBody = (d: ClientDraft) => ({
  name: d.name.trim(),
  type: d.type as ClientTypeApi,
  // El ReTHUS lo escribe el cliente al registrarse en el catálogo: aquí no se pide. Es solo de doctores.
  ...(d.type === 'DENTAL_TECHNICIAN' && { rethus: null }),
  clinic: d.clinic.trim() || null,
  phone: d.phone.trim() || null,
  email: d.email.trim() || null,
})
export type ClientBody = ReturnType<typeof clientBody>

/** Clientes que tienen todas las palabras escritas, en cualquier orden. */
export const filterClients = (clients: ClientApi[], q: string, onlyActive = false) =>
  clients.filter((c) => (c.active || !onlyActive) && matchesWords([c.code, c.name, c.clinic, c.phone, c.email].filter(Boolean).join(' '), q))

/** Lo que distingue a dos clientes con el mismo nombre. */
export const clientSummary = (c: ClientApi) => [CLIENT_TYPE_LABEL[c.type], c.clinic, c.phone].filter(Boolean).join(' · ')
