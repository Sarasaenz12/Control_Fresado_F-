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
    usesGeneralMin: false,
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
    usesGeneralMin: false,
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
    usesGeneralMin: false,
    lowStock: true,
  },
]
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** Servidor simulado: existencias, catálogos de material y color, y referencias con su tamaño. Guarda cada consulta de existencias. */
function server(stock: StockRow[] = rows, failFirst = false) {
  const queries: Record<string, string>[] = []
  let fail = failFirst
  const fetchMock = vi.fn(async (req: Request) => {
    const url = new URL(req.url)
    if (url.pathname === '/api/inventory/stock') {
      if (fail) {
        fail = false
        return json(403, { status: 403, code: 'FORBIDDEN', message: 'x' })
      }
      queries.push(Object.fromEntries(url.searchParams))
      return json(200, stock)
    }
    if (url.pathname.endsWith('/materials'))
      return json(200, [
        { id: 'm1', name: 'Zirconio', active: true },
        { id: 'm2', name: 'PMMA', active: true },
      ])
    if (url.pathname.endsWith('/colors')) return json(200, [{ id: 'c1', name: 'A2', active: true }])
    if (url.pathname === '/api/inventory/references')
      return json(200, [
        { id: 'r1', diameter: 98, height: 18 },
        { id: 'r2', diameter: 98, height: 14 },
      ])
    return json(200, [])
  })
  vi.stubGlobal('fetch', fetchMock)
  return queries
}

afterEach(() => vi.unstubAllGlobals())

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => r.querySelector('b')?.textContent)

describe('StockFromApi', () => {
  it('muestra cargando y luego una fila por referencia con su estado', async () => {
    server()
    renderWithQueries(<StockFromApi />)

    expect(screen.getByText('Cargando existencias…')).toBeInTheDocument()
    expect((await screen.findAllByText('98×18 A2')).length).toBeGreaterThan(0)
    expect(screen.getByText('4 discos disponibles en 3 referencias')).toBeInTheDocument()
    expect(screen.getAllByText('Stock bajo').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Agotado').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Disponible').length).toBeGreaterThan(0)
  })

  it('sin referencias muestra el estado vacío', async () => {
    server([])
    renderWithQueries(<StockFromApi />)
    expect(await screen.findByText('Aún no hay referencias')).toBeInTheDocument()
  })

  it('si falla muestra el error en español y al reintentar carga los datos', async () => {
    const queries = server(rows, true)
    const { user } = renderWithQueries(<StockFromApi />)

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para hacer esto.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect((await screen.findAllByText('98×18 A2')).length).toBeGreaterThan(0)
    expect(queries).toHaveLength(1)
  })

  it('con la opción de reposición pide solo las que la necesitan, de menos a más existencias', async () => {
    const queries = server(rows.slice(1))
    renderWithQueries(<StockFromApi onlyLow />)
    await screen.findAllByText('98×14 A3')
    expect(queries[0]).toEqual({ onlyLow: 'true' })
    expect(names()).toEqual(['95×20 B1', '98×14 A3'])
  })

  it('filtra en el servidor por material, tamaño y color', async () => {
    const queries = server()
    const { user } = renderWithQueries(<StockFromApi />)
    await screen.findAllByText('98×18 A2')
    await user.selectOptions(await screen.findByLabelText('Material'), 'Zirconio')
    await user.selectOptions(await screen.findByLabelText('Tamaño'), '98 × 18 mm')
    await user.selectOptions(await screen.findByLabelText('Color'), 'A2')
    await vi.waitFor(() => expect(queries.at(-1)).toEqual({ materialId: 'm1', diameter: '98', height: '18', colorId: 'c1' }))
    await user.click(screen.getByRole('button', { name: 'Limpiar' }))
    await vi.waitFor(() => expect(queries.at(-1)).toEqual({}))
  })

  it('la búsqueda de la página filtra por referencia, material, marca o tipo', async () => {
    server()
    renderWithQueries(<StockFromApi q="marca y" />)
    await screen.findAllByText('98×14 A3')
    expect(names()).toEqual(['98×14 A3'])
  })
})
