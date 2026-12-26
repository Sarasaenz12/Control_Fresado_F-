import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { OrdersFromApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const order = (n: number, extra: object = {}) => ({
  id: `o${n}`,
  number: String(n).padStart(5, '0'),
  client: `Cliente ${n}`,
  area: 'LAB',
  priority: 'NORMAL',
  paymentStatus: 'PENDING',
  balance: { paid: 0, due: 0, toHalf: 0, toReturn: 0, totalIsFinal: true, reported: false },
  receivedAt: '2026-12-15T14:00:00.000Z',
  dueDate: '2099-12-31',
  procedures: [],
  countablePieces: 2,
  pendingQuote: false,
  missingInfo: null,
  cancellation: null,
  ...extra,
})

/** Servidor simulado: devuelve una página de `total` órdenes y guarda los parámetros de cada consulta. */
function server(total: number) {
  const calls: Record<string, string>[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const params = Object.fromEntries(new URL(req.url).searchParams)
      calls.push(params)
      const offset = Number(params.offset)
      const items = Array.from({ length: Math.max(0, Math.min(50, total - offset)) }, (_, i) =>
        order(
          offset + i + 1,
          offset + i === 0
            ? { priority: 'PRIME', pendingQuote: true, paymentStatus: 'PARTIAL', dueDate: '2000-01-01', area: 'CLINIC' }
            : offset + i === 1
              ? { cancellation: { at: '2026-12-22T15:00:00.000Z', reason: 'El doctor desistió' } }
              : offset + i === 2
                ? { missingInfo: 'falta el STL' }
                : {},
        ),
      )
      return json(200, { items, total })
    }),
  )
  return calls
}

afterEach(() => vi.unstubAllGlobals())

describe('OrdersFromApi', () => {
  it('pide solo las de una etapa, y dice qué significa que esté vacía', async () => {
    const urls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (req: Request) => {
        urls.push(new URL(req.url).pathname)
        return json(200, { items: [], total: 0 })
      }),
    )
    renderWithQueries(<OrdersFromApi stage="REVIEW" />)
    expect(await screen.findByText('Nada por revisar')).toBeInTheDocument()
    expect(urls).toEqual(['/api/order-stages/REVIEW/orders'])
  })

  it('lista la primera página con lo que da el servidor', async () => {
    server(3)
    renderWithQueries(<OrdersFromApi />)
    expect(screen.getByText('Cargando órdenes…')).toBeInTheDocument()
    expect(await screen.findByText('1–3 de 3 órdenes')).toBeInTheDocument()
    expect(screen.getAllByText('00001').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Clínica').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Cotización').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Cancelada').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Falta información').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Pago parcial').length).toBeGreaterThan(0)
    expect(screen.queryByLabelText('Página siguiente')).not.toBeInTheDocument()
  })

  it('pagina contra el servidor', async () => {
    const calls = server(120)
    const { user } = renderWithQueries(<OrdersFromApi />)
    expect(await screen.findByText('1–50 de 120 órdenes')).toBeInTheDocument()
    expect(screen.getByLabelText('Página anterior')).toBeDisabled()
    await user.click(screen.getByLabelText('Página siguiente'))
    expect(await screen.findByText('51–100 de 120 órdenes')).toBeInTheDocument()
    expect(calls.at(-1)).toMatchObject({ offset: '50', limit: '50' })
    await user.click(screen.getByLabelText('Página anterior'))
    expect(await screen.findByText('1–50 de 120 órdenes')).toBeInTheDocument()
  })

  it('busca por número o cliente, filtra y limpia; un filtro vuelve a la primera página', async () => {
    const calls = server(120)
    const { user } = renderWithQueries(<OrdersFromApi />)
    await user.click(await screen.findByLabelText('Página siguiente'))
    await screen.findByText('51–100 de 120 órdenes')
    await user.type(screen.getByPlaceholderText('N.º de orden o cliente…'), '26')
    await vi.waitFor(() => expect(calls.at(-1)).toMatchObject({ number: '26', offset: '0' }))
    await user.selectOptions(screen.getByLabelText('Área'), 'CLINIC')
    await user.selectOptions(screen.getByLabelText('Prioridad'), 'PRIME')
    await user.click(screen.getByLabelText('Por cotizar'))
    await user.selectOptions(screen.getByLabelText('Orden'), 'urgency')
    await vi.waitFor(() =>
      expect(calls.at(-1)).toMatchObject({ number: '26', area: 'CLINIC', priority: 'PRIME', quote: 'WAITING', sort: 'urgency', offset: '0' }),
    )
    await user.click(screen.getByRole('button', { name: 'Limpiar' }))
    await vi.waitFor(() => expect(calls.at(-1)).toEqual({ limit: '50', offset: '0' }))
  })

  it('sin órdenes o sin coincidencias lo dice', async () => {
    server(0)
    const { user } = renderWithQueries(<OrdersFromApi />)
    expect(await screen.findByText('Aún no hay órdenes')).toBeInTheDocument()
    await user.type(screen.getByPlaceholderText('N.º de orden o cliente…'), 'zz')
    expect(await screen.findByText('Ninguna orden coincide')).toBeInTheDocument()
  })
})
