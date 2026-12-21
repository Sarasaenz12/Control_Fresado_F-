import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithQueries } from '../../test/render'
import { CatalogsFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const conflict = (message: string) => json(409, { status: 409, code: 'DUPLICATE', message })

type Item = { id: string; name: string; active: boolean }

/** Servidor simulado de catálogos y referencias, con su estado en memoria; guarda cada petición de escritura. */
function server() {
  const catalogs: Record<string, Item[]> = {
    materials: [{ id: 'm1', name: 'Zirconio', active: true }],
    brands: [
      { id: 'b1', name: 'Ivoclar', active: true },
      { id: 'b2', name: 'Vieja', active: false },
    ],
    'disc-types': [{ id: 't1', name: 'ST', active: true }],
    colors: [{ id: 'c1', name: 'A2', active: true }],
    suppliers: [],
  }
  const references = [{ id: 'r1', name: '98×18 A2', material: 'Zirconio', brand: 'Ivoclar', discType: 'ST', minStock: 3, code: null, active: true }]
  const writes: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      const [, , , kindOrRefs, a, b] = path.split('/') // /api/inventory/catalogs/:kind/:id | /api/inventory/references/:id
      if (req.method === 'GET') return json(200, kindOrRefs === 'references' ? references : catalogs[a])
      const body = await req.json()
      writes.push({ method: req.method, path, body })
      if (kindOrRefs === 'references') {
        if (req.method === 'POST') {
          const ref = { id: 'r2', name: `${body.diameter}×${body.height} A2`, material: 'Zirconio', brand: 'Ivoclar', discType: 'ST', active: true, ...body }
          references.push(ref)
          return json(201, ref)
        }
        Object.assign(
          references.find((r) => r.id === a)!,
          body,
        )
        return json(200, {})
      }
      const list = catalogs[a]
      if (req.method === 'POST') {
        if (list.some((i) => i.name.toLowerCase() === body.name.toLowerCase())) return conflict('Ya existe una opción con ese nombre.')
        list.push({ id: 'n' + list.length, name: body.name, active: true })
        return json(201, list.at(-1))
      }
      Object.assign(
        list.find((i) => i.id === b)!,
        body,
      )
      return json(200, {})
    }),
  )
  return { writes, catalogs }
}

afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
})

const row = (name: string) => screen.getByText(name).closest('[data-row]') as HTMLElement

describe('CatalogsFromApi', () => {
  it('muestra cada catálogo del servidor, con las opciones desactivadas marcadas', async () => {
    server()
    const user = userEvent.setup()
    renderWithQueries(<CatalogsFromApi />)
    expect(await screen.findByText('Zirconio')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Marcas' }))
    expect(await screen.findByText('Ivoclar')).toBeInTheDocument()
    expect(within(row('Vieja')).getByText('Desactivado')).toBeInTheDocument()
  })

  it('agrega una opción, valida el nombre y muestra el error del servidor', async () => {
    const { writes } = server()
    const user = userEvent.setup()
    renderWithQueries(<CatalogsFromApi />)
    await user.click(await screen.findByRole('button', { name: 'Marcas' }))
    await screen.findByText('Ivoclar')
    await user.click(screen.getByRole('button', { name: 'Agregar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText('Escribe un nombre.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Nombre'), 'ivoclar')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Ya existe una opción con ese nombre.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Nombre'))
    await user.type(screen.getByLabelText('Nombre'), 'Amann Girrbach')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Amann Girrbach')).toBeInTheDocument()
    expect(writes.at(-1)).toEqual({ method: 'POST', path: '/api/inventory/catalogs/brands', body: { name: 'Amann Girrbach' } })
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Opción creada' }))
  })

  it('renombra y desactiva una opción', async () => {
    const { writes } = server()
    const user = userEvent.setup()
    renderWithQueries(<CatalogsFromApi />)
    await screen.findByText('Zirconio')
    await user.click(within(row('Zirconio')).getByRole('button', { name: 'Editar' }))
    await user.clear(screen.getByLabelText('Nombre'))
    await user.type(screen.getByLabelText('Nombre'), 'Zirconia')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Zirconia')).toBeInTheDocument()
    expect(writes.at(-1)).toEqual({ method: 'PATCH', path: '/api/inventory/catalogs/materials/m1', body: { name: 'Zirconia' } })
    await user.click(within(row('Zirconia')).getByRole('switch'))
    await vi.waitFor(() => expect(writes.at(-1)).toEqual({ method: 'PATCH', path: '/api/inventory/catalogs/materials/m1', body: { active: false } }))
    expect(await within(row('Zirconia')).findByText('Desactivado')).toBeInTheDocument()
  })

  it('referencias: crea una con sus características y edita su mínimo', async () => {
    const { writes } = server()
    const user = userEvent.setup()
    renderWithQueries(<CatalogsFromApi />)
    await user.click(await screen.findByRole('button', { name: 'Referencias de discos' }))
    expect(await screen.findByText('98×18 A2')).toBeInTheDocument()
    expect(screen.getByText(/mínimo 3/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Agregar' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getAllByText('Elige una opción.')).toHaveLength(4)
    await user.selectOptions(await screen.findByLabelText('Material'), 'Zirconio')
    await user.selectOptions(screen.getByLabelText('Marca'), 'Ivoclar')
    expect(within(screen.getByLabelText('Marca')).queryByText('Vieja')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Tipo de disco'), 'ST')
    await user.selectOptions(screen.getByLabelText('Color'), 'A2')
    await user.type(screen.getByLabelText(/Diámetro/), '98')
    await user.type(screen.getByLabelText(/Altura/), '14')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('98×14 A2')).toBeInTheDocument()
    expect(writes.at(-1)).toMatchObject({ method: 'POST', body: { diameter: 98, height: 14, minStock: null, code: null } })

    await user.click(within(row('98×18 A2')).getByRole('button', { name: 'Editar' }))
    expect(screen.queryByLabelText('Material')).not.toBeInTheDocument()
    await user.clear(screen.getByLabelText(/Stock mínimo/))
    await user.type(screen.getByLabelText(/Stock mínimo/), '5')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(writes.at(-1)).toEqual({ method: 'PATCH', path: '/api/inventory/references/r1', body: { minStock: 5, code: null } }))
    expect(await screen.findByText(/mínimo 5/)).toBeInTheDocument()
  })
})
