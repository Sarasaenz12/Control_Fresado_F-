import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderWithQueries } from '../test/render'
import { AlertsBellFromApi } from './AlertsBellFromApi'
import { GlobalSearchFromApi } from './GlobalSearchFromApi'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const EMPTY_BOARD = { RECEIVED: [], IN_PRODUCTION: [], READY: [], DELIVERED: [] }

/** Servidor simulado: responde por ruta; lo que no está en `routes` es una lista vacía. */
function server(routes: Record<string, (params: URLSearchParams) => Response>) {
  const calls: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const url = new URL(req.url)
      calls.push(url.pathname + url.search)
      return routes[url.pathname]?.(url.searchParams) ?? json(200, [])
    }),
  )
  return calls
}
afterEach(() => vi.unstubAllGlobals())

describe('AlertsBellFromApi', () => {
  it('cuenta los avisos reales y lleva a donde se resuelven', async () => {
    server({
      '/api/production/board': () => json(200, EMPTY_BOARD),
      '/api/order-stages': () => json(200, { PENDING: 1, REVIEW: 2 }),
      '/api/inventory/stock': () => json(200, [{ referenceId: 'r1', name: '98×18 A2', material: 'Zirconio', brand: 'X', available: 0, lowStock: true }]),
    })
    const { user } = renderWithQueries(<AlertsBellFromApi />)
    await user.click(await screen.findByRole('button', { name: 'Avisos: 2' }))
    expect(screen.getByRole('link', { name: /Agotado: Zirconio 98×18 A2/ })).toHaveAttribute('href', '#/inventario?ingreso=r1')
    await user.click(screen.getByRole('link', { name: /2 órdenes por revisar/ }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('«nada pendiente» solo se dice si todo respondió', async () => {
    const ok = { '/api/production/board': () => json(200, EMPTY_BOARD), '/api/order-stages': () => json(200, { PENDING: 0, REVIEW: 0 }) }
    server(ok)
    const first = renderWithQueries(<AlertsBellFromApi />)
    await first.user.click(screen.getByRole('button', { name: 'Avisos' }))
    expect(await screen.findByText('Nada pendiente por ahora.')).toBeInTheDocument()
    first.unmount()

    server({ ...ok, '/api/inventory/stock': () => json(500, { status: 500, code: 'X', message: 'x' }) })
    const second = renderWithQueries(<AlertsBellFromApi />)
    await second.user.click(screen.getByRole('button', { name: 'Avisos' }))
    expect(await screen.findByText('No se pudieron cargar todos los avisos.')).toBeInTheDocument()
    expect(screen.queryByText('Nada pendiente por ahora.')).not.toBeInTheDocument()
  })
})

describe('GlobalSearchFromApi', () => {
  const routes = {
    '/api/clients': () => json(200, [{ id: 'c1', name: 'Dra. Laura Demo', type: 'DOCTOR', active: true, address: null, phone: null, email: null }]),
    '/api/discs': () => json(200, [{ id: 'd1', number: '#229', status: 'IN_USE', historicalCode: null, referenceId: 'r1', reference: '98×16 A1' }]),
    '/api/orders': (p: URLSearchParams) =>
      json(200, {
        items:
          p.get('client') || p.get('number')?.includes('29')
            ? [{ id: 'o29', number: '00029', client: 'Dra. Laura Demo', receivedAt: '2026-12-22T14:00:00Z' }]
            : [],
        total: 1,
      }),
  }

  it('por nombre encuentra al cliente y sus órdenes', async () => {
    server(routes)
    const onPick = vi.fn()
    const { user } = renderWithQueries(<GlobalSearchFromApi onPick={onPick} />)
    await user.type(screen.getByLabelText('Búsqueda global'), 'laura')
    expect(await screen.findByText('Orden 00029')).toBeInTheDocument()
    expect(screen.queryByText('Discos')).not.toBeInTheDocument()
    fireEvent.mouseDown(screen.getByText('Dra. Laura Demo'))
    expect(location.hash).toBe('#/clientes/c1')
    expect(onPick).toHaveBeenCalled()
  })

  it('por número encuentra la orden y el disco, sin preguntar por cada letra', async () => {
    const calls = server(routes)
    const { user } = renderWithQueries(<GlobalSearchFromApi />)
    await user.type(screen.getByLabelText('Búsqueda global'), '229')
    expect(await screen.findByText('#229')).toBeInTheDocument()
    expect(await screen.findByText('Orden 00029')).toBeInTheDocument()
    expect(calls.filter((c) => c.startsWith('/api/orders')).length).toBeLessThanOrEqual(2)
    fireEvent.mouseDown(screen.getByText('#229'))
    expect(location.hash).toBe('#/discos/d1')
  })

  it('sin coincidencias lo dice', async () => {
    server({ ...routes, '/api/orders': () => json(200, { items: [], total: 0 }) })
    const { user } = renderWithQueries(<GlobalSearchFromApi />)
    await user.type(screen.getByLabelText('Búsqueda global'), 'zzz')
    expect(await screen.findByText('Sin resultados para «zzz»')).toBeInTheDocument()
  })
})
