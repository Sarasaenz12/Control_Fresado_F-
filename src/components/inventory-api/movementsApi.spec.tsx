import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { MovementsFromApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const report = {
  total: 3,
  byType: { INTAKE: 5, DELIVERY: 1, RETURN: 1 },
  items: [
    { date: '2026-12-01', type: 'INTAKE', discNumber: null, reference: '98×18 A2', material: 'Zirconio', quantity: 5, detail: 'Dental Sur · F-121' },
    { date: '2026-12-05', type: 'DELIVERY', discNumber: '#228', reference: '98×18 A2', material: 'Zirconio', quantity: 1, detail: 'Edgar' },
    { date: '2026-12-09', type: 'RETURN', discNumber: '#228', reference: '98×18 A2', material: 'Zirconio', quantity: 1, detail: 'Agotado' },
  ],
}

afterEach(() => vi.unstubAllGlobals())

describe('MovementsFromApi', () => {
  it('pide el periodo elegido y lista los movimientos, el más reciente primero', async () => {
    const fetchMock = vi.fn(async () => json(200, report))
    vi.stubGlobal('fetch', fetchMock)
    renderWithQueries(<MovementsFromApi f={{ from: '2026-11-19', to: '2026-12-19' }} />)
    expect(screen.getByText('Cargando movimientos…')).toBeInTheDocument()
    expect(await screen.findByText('3 movimiento(s) · 5 disco(s) ingresados · 1 entregados · 1 devueltos')).toBeInTheDocument()
    const url = new URL((fetchMock.mock.calls[0] as unknown as [Request])[0].url)
    expect([url.searchParams.get('from'), url.searchParams.get('to')]).toEqual(['2026-11-19', '2026-12-19'])
    const details = screen.getAllByText(/^(Agotado|Edgar|Dental Sur · F-121)$/).map((e) => e.textContent)
    expect(details.indexOf('Agotado')).toBeLessThan(details.indexOf('Dental Sur · F-121'))
    expect(screen.getAllByText('Devolución').length).toBeGreaterThan(0)
  })

  it('sin movimientos muestra el estado vacío', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(200, { total: 0, byType: { INTAKE: 0, DELIVERY: 0, RETURN: 0 }, items: [] })),
    )
    renderWithQueries(<MovementsFromApi f={{}} />)
    expect(await screen.findByText('Sin movimientos en el periodo')).toBeInTheDocument()
  })
})
