import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { CatalogsFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** Servidor simulado: recalcula el mínimo que vale y el aviso como el de verdad. */
function server({ fail = false } = {}) {
  let general: number | null = null
  const refs = [
    { referenceId: 'r1', name: '98×18 A2', available: 1, own: null as number | null },
    { referenceId: 'r2', name: '98×20 B1', available: 5, own: 3 as number | null },
  ]
  const row = ({ own, ...r }: (typeof refs)[number]) => {
    const minStock = own ?? general
    return {
      ...r,
      material: 'Zirconio',
      brand: 'Aidite',
      discType: 'ST',
      inUse: 0,
      retired: 0,
      minStock,
      usesGeneralMin: own === null && general !== null,
      lowStock: minStock !== null && r.available < minStock,
    }
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (req.method !== 'GET' && fail) return json(500, { status: 500, code: 'INTERNAL', message: 'Falló el servidor.' })
      if (req.method === 'PUT') general = (await req.json()).minStock
      if (req.method === 'PATCH') refs.find((r) => path.endsWith(r.referenceId))!.own = (await req.json()).minStock
      if (path.endsWith('/stock/minimum')) return json(200, { minStock: general })
      return json(200, path.endsWith('/stock') ? refs.map(row) : [])
    }),
  )
}

beforeEach(() => toast.mockReset())
afterEach(() => vi.unstubAllGlobals())

const open = async () => {
  const { user } = renderWithQueries(<CatalogsFromApi />)
  await user.click(screen.getByRole('button', { name: 'Stock mínimo' }))
  return user
}
const item = (name: string) => screen.getByText(name).closest('li')!
const save = (scope: HTMLElement) => within(scope).getByRole('button', { name: 'Guardar' })

describe('MinStockFromApi', () => {
  it('el general vale para las que no tienen uno propio', async () => {
    server()
    const user = await open()
    expect(await screen.findByText(/1 disponibles · sin mínimo/)).toBeInTheDocument()
    const general = await screen.findByLabelText('Stock mínimo general')
    await user.type(general, '2')
    await user.click(save(general.parentElement!))
    expect(await screen.findByText(/1 disponibles · usa el general \(2\)/)).toBeInTheDocument()
    expect(within(item('98×18 A2')).getByText('Stock bajo')).toBeInTheDocument()
    expect(within(item('98×20 B1')).getByText(/mínimo propio/)).toBeInTheDocument()
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Mínimo general: 2' }))
  })

  it('una referencia toma un mínimo propio, y vacío lo quita', async () => {
    server()
    const user = await open()
    const input = () => screen.getByLabelText(/Stock mínimo de 98×20 B1/)
    await vi.waitFor(() => expect(input()).toHaveValue(3))
    expect(save(item('98×20 B1'))).toBeDisabled()
    await user.clear(input())
    await user.type(input(), '-1')
    await user.click(save(item('98×20 B1')))
    expect(screen.getByText('Un número entero igual o mayor que 0.')).toBeInTheDocument()
    await user.clear(input())
    await user.type(input(), '9')
    await user.click(save(item('98×20 B1')))
    expect(await within(item('98×20 B1')).findByText('Stock bajo')).toBeInTheDocument()
    await user.clear(input())
    await user.click(save(item('98×20 B1')))
    expect(await within(item('98×20 B1')).findByText(/sin mínimo/)).toBeInTheDocument()
  })

  it('si no se pudo guardar lo dice', async () => {
    server({ fail: true })
    const user = await open()
    const general = await screen.findByLabelText('Stock mínimo general')
    await user.type(general, '2')
    await user.click(save(general.parentElement!))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'bad', title: 'No se pudo guardar' })))
  })
})
