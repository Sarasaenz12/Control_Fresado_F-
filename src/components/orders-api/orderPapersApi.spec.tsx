import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import type { InvoiceApi } from '../../domain/papersApi'
import type { OrderApi } from '../../services/queries/orders'
import { OrderPapers } from './OrderPapers'

const saveBlob = vi.hoisted(() => vi.fn())
vi.mock('../../services/download', () => ({ saveBlob }))

const order = (over: Partial<OrderApi> = {}) =>
  ({
    id: 'o1',
    number: 'D001',
    cancellation: null,
    pricing: { subtotal: 300000, prime: 0, discount: null, total: 300000, toQuote: 0, unpriced: 0 },
    ...over,
  }) as OrderApi
const invoice = (over: Partial<InvoiceApi> = {}): InvoiceApi => ({
  id: 'f1',
  version: 1,
  total: 300000,
  mayChange: false,
  issuedBy: 'Leidy',
  issuedAt: '2026-12-26T15:00:00.000Z',
  ...over,
})

function server(invoices: InvoiceApi[] = [], { issueStatus = 201 } = {}) {
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (req.method === 'POST') {
        if (issueStatus !== 201) return json(issueStatus, { status: issueStatus, code: 'INVOICE_VERSION_TAKEN', message: 'Otra persona sacó una factura.' })
        const next = invoice({ id: `f${invoices.length + 1}`, version: invoices.length + 1 })
        invoices = [...invoices, next]
        return json(201, next)
      }
      return path.endsWith('/invoices') ? json(200, invoices) : new Response('%PDF')
    }),
  )
}
afterEach(() => {
  vi.unstubAllGlobals()
  saveBlob.mockReset()
})
const saved = () => saveBlob.mock.calls.map((c) => c[1] as string)

describe('OrderPapers', () => {
  it('saca la factura, la descarga y la deja guardada', async () => {
    server()
    const { user } = renderWithQueries(<OrderPapers o={order()} />)
    expect(await screen.findByText('Sin facturas')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sacar factura' }))
    expect(await screen.findByText(/la sacó Leidy/)).toBeInTheDocument()
    await vi.waitFor(() => expect(saved()).toEqual(['Factura-D001.pdf']))
    expect(screen.getByRole('button', { name: 'Sacar otra factura' })).toBeInTheDocument()
  })

  it('muestra todas, la más nueva primero, y avisa si la orden cambió de valor', async () => {
    server([invoice(), invoice({ id: 'f2', version: 2, total: 200000, mayChange: true })])
    const { user } = renderWithQueries(<OrderPapers o={order()} />)
    expect(await screen.findByText(/La última factura dice/)).toBeInTheDocument()
    const rows = screen.getAllByText(/la sacó Leidy/).map((e) => e.closest('li')!)
    expect(rows[0]).toHaveTextContent('versión 2')
    expect(within(rows[0]).getByText('Con trabajos sin precio')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Descargar factura · versión 2' }))
    await vi.waitFor(() => expect(saved()).toEqual(['Factura-D001-v2.pdf']))
  })

  it('descarga los dos tickets', async () => {
    server()
    const { user } = renderWithQueries(<OrderPapers o={order()} />)
    await user.click(await screen.findByRole('button', { name: 'Descargar ticket de precios' }))
    await user.click(screen.getByRole('button', { name: 'Descargar orden de trabajo' }))
    await vi.waitFor(() => expect(saved().sort()).toEqual(['Orden-trabajo-D001.pdf', 'Ticket-precios-D001.pdf']))
  })

  it('si otra persona la sacó al tiempo lo dice y no descarga nada', async () => {
    server([], { issueStatus: 409 })
    const { user } = renderWithQueries(<OrderPapers o={order()} />)
    await user.click(await screen.findByRole('button', { name: 'Sacar factura' }))
    expect(await screen.findByText('Otra persona sacó una factura.')).toBeInTheDocument()
    expect(saveBlob).not.toHaveBeenCalled()
  })

  it('de una orden cancelada solo se ven las que ya salieron', async () => {
    server([invoice({ total: 100000 })])
    renderWithQueries(<OrderPapers o={order({ cancellation: { at: '2026-12-26T15:00:00.000Z', reason: 'Prueba' } })} />)
    expect(await screen.findByRole('button', { name: 'Descargar factura' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sacar/ })).not.toBeInTheDocument()
    expect(screen.queryByText(/La última factura dice/)).not.toBeInTheDocument()
  })
})
