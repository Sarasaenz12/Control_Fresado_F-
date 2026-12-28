// ===== Papeles de una orden y datos de VANTIA que salen en ellos (puro) =====
// Factura en carta para el cliente, ticket de precios de 80 mm para el laboratorio y orden de trabajo de 80 mm para el
// técnico, sin precios (Sara, 26-dic-2026).
import { formatPrice } from './productsApi'

export interface InvoiceApi {
  id: string
  /** 1, 2, 3… dentro de la orden. */
  version: number
  /** Total que se le dijo al cliente, en pesos. */
  total: number
  /** Salió con trabajos sin precio. */
  mayChange: boolean
  issuedBy: string
  /** ISO 8601. */
  issuedAt: string
}

export type TicketKind = 'price-ticket' | 'work-order'
const TICKET_FILE: Record<TicketKind, string> = { 'price-ticket': 'Ticket-precios', 'work-order': 'Orden-trabajo' }

export const ticketFileName = (kind: TicketKind, orderNumber: string) => `${TICKET_FILE[kind]}-${orderNumber}.pdf`

export const invoiceFileName = (orderNumber: string, version: number) => `Factura-${orderNumber}${version === 1 ? '' : `-v${version}`}.pdf`

/** El total de la orden ya no es el de la última factura; null = sigue igual o no se ha sacado ninguna. */
export function outdatedInvoice(invoices: InvoiceApi[], total: number): string | null {
  const last = invoices.at(-1)
  if (!last || last.total === total) return null
  return `La última factura dice ${formatPrice(last.total)} y la orden ahora vale ${formatPrice(total)}. Saca otra para el cliente.`
}

/** Lo que no se sabe va nulo y no sale en el papel. */
export interface LabProfileApi {
  name: string
  phone: string | null
  email: string | null
  address: string | null
  /** Nota al pie de la factura del cliente. */
  footerNote: string | null
  /** Llave o cuenta a la que transfieren los clientes. */
  transferKey: string | null
  hasLogo: boolean
  hasTransferQr: boolean
}
/** Imágenes de VANTIA, con el nombre que tienen en el servidor. */
export type LabImage = 'logo' | 'transfer-qr'
export type LabProfileDraft = Record<Exclude<keyof LabProfileApi, 'hasLogo' | 'hasTransferQr'>, string>

export const toLabProfileDraft = (p: LabProfileApi): LabProfileDraft => ({
  name: p.name,
  phone: p.phone ?? '',
  email: p.email ?? '',
  address: p.address ?? '',
  footerNote: p.footerNote ?? '',
  transferKey: p.transferKey ?? '',
})

const MAX: LabProfileDraftLimits = { name: 60, phone: 40, email: 120, address: 160, footerNote: 300, transferKey: 120 }
type LabProfileDraftLimits = Record<keyof LabProfileDraft, number>

/** Lo mismo que revisa el servidor, para avisar en el campo. */
export function labProfileErrors(d: LabProfileDraft): Partial<Record<keyof LabProfileDraft, string>> {
  const errors: Partial<Record<keyof LabProfileDraft, string>> = {}
  for (const field of Object.keys(MAX) as (keyof LabProfileDraft)[]) {
    if (d[field].trim().length > MAX[field]) errors[field] = `Máximo ${MAX[field]} caracteres.`
  }
  if (!d.name.trim()) errors.name = 'Escribe el nombre.'
  return errors
}

export const labProfileBody = (d: LabProfileDraft) => ({
  name: d.name.trim(),
  phone: d.phone.trim() || null,
  email: d.email.trim() || null,
  address: d.address.trim() || null,
  footerNote: d.footerNote.trim() || null,
  transferKey: d.transferKey.trim() || null,
})
export type LabProfileBody = ReturnType<typeof labProfileBody>
