import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithQueries } from '../test/render'
import { StockFromApi } from './StockFromApi'
import type { StockRow } from '../services/queries/inventory'

const rows: StockRow[] = [
  {
    referenceId: 'r1',
    name: '98×18 A2',
    material: 'Zirconio',
    brand: 'Marca X',
    discType: 'Multicapa',
    available: 3,
    inUse: 1,
    retired: 0,
    minStock: null,
    lowStock: false,
  },
  {
    referenceId: 'r2',
    name: '98×14 A3',
    material: 'PMMA',
    brand: 'Marca Y',
    discType: 'Monocapa',
    available: 1,
    inUse: 0,
    retired: 2,
    minStock: 2,
    lowStock: true,
  },
  {
    referenceId: 'r3',
    name: '95×20 B1',
    material: 'Zirconio',
    brand: 'Marca X',
    discType: 'Multicapa',
    available: 0,
    inUse: 2,
    retired: 1,
    minStock: 1,
    lowStock: true,
  },
]
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

afterEach(() => vi.unstubAllGlobals())

describe('StockFromApi', () => {
  it('muestra cargando y luego una fila por referencia con su estado', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(200, rows)),
    )
    renderWithQueries(<StockFromApi />)

    expect(screen.getByText('Cargando existencias…')).toBeInTheDocument()
    expect((await screen.findAllByText('98×18 A2')).length).toBeGreaterThan(0)
    expect(screen.getByText('4 discos disponibles en 3 referencias')).toBeInTheDocument()
    expect(screen.getAllByText('Stock bajo').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Agotado').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Disponible').length).toBeGreaterThan(0)
  })

  it('sin referencias muestra el estado vacío', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(200, [])),
    )
    renderWithQueries(<StockFromApi />)
    expect(await screen.findByText('Aún no hay referencias')).toBeInTheDocument()
  })

  it('si falla muestra el error en español y al reintentar carga los datos', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(403, { status: 403, code: 'FORBIDDEN', message: 'x' }))
      .mockResolvedValue(json(200, rows))
    vi.stubGlobal('fetch', fetchMock)
    const { user } = renderWithQueries(<StockFromApi />)

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para hacer esto.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect((await screen.findAllByText('98×18 A2')).length).toBeGreaterThan(0)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('con la opción de reposición pide solo las que la necesitan', async () => {
    const fetchMock = vi.fn(async () => json(200, rows.slice(1)))
    vi.stubGlobal('fetch', fetchMock)
    renderWithQueries(<StockFromApi onlyLow />)
    await screen.findAllByText('98×14 A3')
    const req = (fetchMock.mock.calls[0] as unknown as [Request])[0]
    expect(new URL(req.url).searchParams.get('onlyLow')).toBe('true')
  })
})
