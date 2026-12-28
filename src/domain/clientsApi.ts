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
  address: string | null
  phone: string | null
  email: string | null
  /** Apagado: no se puede elegir en órdenes nuevas. */
  active: boolean
}

export interface ClientDraft {
  name: string
  type: ClientTypeApi | ''
  rethus: string
  address: string
  phone: string
  email: string
}

export const toClientDraft = (c: ClientApi | null, name = ''): ClientDraft => ({
  name: c?.name ?? name,
  type: c?.type ?? '',
  rethus: c?.rethus ?? '',
  address: c?.address ?? '',
  phone: c?.phone ?? '',
  email: c?.email ?? '',
})

const MAX = { name: 100, rethus: 20, address: 200, phone: 40, email: 254 }

/** Lo mismo que revisa el servidor, para avisar en el campo. El correo repetido lo decide él. */
export function clientErrors(d: ClientDraft): Partial<Record<keyof ClientDraft, string>> {
  const errors: Partial<Record<keyof ClientDraft, string>> = {}
  if (!d.name.trim()) errors.name = 'Escribe el nombre.'
  if (!d.type) errors.type = 'Elige doctor o técnico.'
  const digits = d.rethus.replace(/\D/g, '').length
  if (d.type === 'DOCTOR' && d.rethus.trim() && digits < 7) errors.rethus = 'El ReTHUS tiene al menos 7 dígitos.'
  if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) errors.email = 'Revisa el correo.'
  for (const field of Object.keys(MAX) as (keyof typeof MAX)[]) {
    if (d[field].trim().length > MAX[field]) errors[field] = `Máximo ${MAX[field]} caracteres.`
  }
  return errors
}

export const clientBody = (d: ClientDraft) => ({
  name: d.name.trim(),
  type: d.type as ClientTypeApi,
  // Lo escribe el cliente al registrarse en el catálogo; aquí solo se corrige. Es solo de doctores.
  rethus: (d.type === 'DOCTOR' && d.rethus.trim()) || null,
  address: d.address.trim() || null,
  phone: d.phone.trim() || null,
  email: d.email.trim() || null,
})
export type ClientBody = ReturnType<typeof clientBody>

/** Clientes que tienen todas las palabras escritas, en cualquier orden. */
export const filterClients = (clients: ClientApi[], q: string, onlyActive = false) =>
  clients.filter((c) => (c.active || !onlyActive) && matchesWords([c.code, c.name, c.address, c.phone, c.email].filter(Boolean).join(' '), q))

/** Lo que distingue a dos clientes con el mismo nombre. */
export const clientSummary = (c: ClientApi) => [CLIENT_TYPE_LABEL[c.type], c.address, c.phone].filter(Boolean).join(' · ')
