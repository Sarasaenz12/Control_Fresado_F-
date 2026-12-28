import { describe, expect, it } from 'vitest'
import { invoiceFileName, labProfileBody, labProfileErrors, outdatedInvoice, ticketFileName, toLabProfileDraft, type InvoiceApi } from './papersApi'

const invoice = (version: number, total: number): InvoiceApi => ({
  id: `f${version}`,
  version,
  total,
  mayChange: false,
  issuedBy: 'Leidy',
  issuedAt: '2026-12-26T15:00:00Z',
})
const profile = { name: 'VANTIA', phone: null, email: null, address: null, footerNote: 'Nota', transferKey: null, hasLogo: false, hasTransferQr: false }

describe('papeles de la orden', () => {
  it('nombra cada archivo con el número de la orden', () => {
    expect(invoiceFileName('D001', 1)).toBe('Factura-D001.pdf')
    expect(invoiceFileName('D001', 2)).toBe('Factura-D001-v2.pdf')
    expect(ticketFileName('price-ticket', 'D001')).toBe('Ticket-precios-D001.pdf')
    expect(ticketFileName('work-order', '00033')).toBe('Orden-trabajo-00033.pdf')
  })

  it('avisa solo si el total cambió después de la última factura', () => {
    expect(outdatedInvoice([], 300000)).toBeNull()
    expect(outdatedInvoice([invoice(1, 100000), invoice(2, 300000)], 300000)).toBeNull()
    expect(outdatedInvoice([invoice(1, 300000), invoice(2, 100000)], 300000)).toMatch(/100\.000.*300\.000/)
  })
})

describe('datos de VANTIA', () => {
  it('el nombre es obligatorio y los textos tienen un máximo', () => {
    const draft = toLabProfileDraft(profile)
    expect(labProfileErrors(draft)).toEqual({})
    expect(labProfileErrors({ ...draft, name: ' ', phone: '1'.repeat(41) })).toEqual({ name: 'Escribe el nombre.', phone: 'Máximo 40 caracteres.' })
  })

  it('lo vacío se envía como nulo', () => {
    expect(labProfileBody({ ...toLabProfileDraft(profile), phone: ' 300 ', footerNote: ' ' })).toEqual({
      name: 'VANTIA',
      phone: '300',
      email: null,
      address: null,
      footerNote: null,
      transferKey: null,
    })
  })
})
