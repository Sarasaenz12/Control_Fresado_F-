import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { IntakeFormApi, IntakesFromApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const references = [
  { id: 'r1', name: '98×18 A2', material: 'Zirconio', brand: 'Marca X', discType: 'Multicapa', minStock: null, code: null, active: true },
  { id: 'r2', name: '98×14 A3', material: 'PMMA', brand: 'Marca Y', discType: 'Monocapa', minStock: 2, code: null, active: true },
  { id: 'r3', name: 'Vieja', material: 'PMMA', brand: 'Marca Y', discType: 'Monocapa', minStock: null, code: null, active: false },
]
const suppliers = [{ id: 's1', name: 'Dental Sur', active: true }]
const intakes = [
  { id: 'i1', supplier: 'Dental Sur', invoiceNumber: 'F-120', date: '2026-12-18', total: 3 },
  { id: 'i2', supplier: 'Otro', invoiceNumber: 'F-7', date: '2026-12-01', total: 2 },
]

/** Servidor simulado: responde según la ruta; el POST de ingresos usa `onPost`. */
function server(onPost: (body: unknown) => Response = (b) => json(201, { id: 'n1', ...(b as object), total: 3, items: [], attachment: null })) {
  const fetchMock = vi.fn(async (req: Request) => {
    const path = new URL(req.url).pathname
    if (req.method === 'POST' && path === '/api/inventory/intakes') return onPost(await req.json())
    if (path === '/api/inventory/references') return json(200, references)
    if (path === '/api/inventory/catalogs/suppliers') return json(200, suppliers)
    if (path === '/api/inventory/intakes') return json(200, intakes)
    return json(404, { status: 404, code: 'NOT_FOUND', message: 'No existe.' })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => vi.unstubAllGlobals())

describe('IntakesFromApi', () => {
  it('lista los ingresos con su total de discos', async () => {
    server()
    renderWithQueries(<IntakesFromApi f={{}} />)
    expect(screen.getByText('Cargando ingresos…')).toBeInTheDocument()
    expect((await screen.findAllByText('F-120')).length).toBeGreaterThan(0)
    expect(screen.getByText('2 ingreso(s) · 5 discos recibidos en el periodo')).toBeInTheDocument()
  })

  it('sin ingresos muestra el estado vacío', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(200, [])),
    )
    renderWithQueries(<IntakesFromApi f={{}} />)
    expect(await screen.findByText('Aún no hay ingresos')).toBeInTheDocument()
  })

  it('aplica el periodo elegido a los ingresos del servidor', async () => {
    server()
    renderWithQueries(<IntakesFromApi f={{ from: '2026-12-10' }} />)
    expect(await screen.findByText('1 ingreso(s) · 3 discos recibidos en el periodo')).toBeInTheDocument()
    expect(screen.queryAllByText('F-7')).toHaveLength(0)
  })
})

describe('IntakeFormApi', () => {
  it('cerrado no muestra nada', () => {
    server()
    renderWithQueries(<IntakeFormApi open={false} onClose={vi.fn()} onDone={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('valida al instante, envía el ingreso y avisa al terminar', async () => {
    const fetchMock = server()
    const onDone = vi.fn()
    const { user } = renderWithQueries(<IntakeFormApi open onClose={vi.fn()} onDone={onDone} />)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('option', { name: /98×18 A2/ })
    expect(within(dialog).queryByRole('option', { name: /Vieja/ })).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Registrar 1 disco' }))
    expect(within(dialog).getByText('Escribe el proveedor.')).toBeInTheDocument()
    expect(within(dialog).getByText('Elige la referencia.')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText(/^Proveedor/), 'Dental Sur')
    await user.type(within(dialog).getByLabelText(/^Número de factura/), 'F-121')
    await user.selectOptions(dialog.querySelectorAll('select')[0], 'r1')
    const qty = within(dialog).getByLabelText('Cantidad de la referencia 1')
    await user.clear(qty)
    await user.type(qty, '2')
    await user.click(within(dialog).getByRole('button', { name: 'Agregar otra referencia' }))
    await user.selectOptions(dialog.querySelectorAll('select')[1], 'r1')
    await user.click(within(dialog).getByRole('button', { name: 'Registrar 3 discos' }))
    expect(within(dialog).getByText('Una referencia solo puede aparecer una vez en el ingreso.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Quitar la referencia 2' }))

    await user.click(within(dialog).getByRole('button', { name: 'Registrar 2 discos' }))
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
    const post = fetchMock.mock.calls.map(([r]) => r as Request).find((r) => r.method === 'POST')!
    expect(new URL(post.url).pathname).toBe('/api/inventory/intakes')
  })

  it('arranca con la referencia sugerida y muestra el error del servidor', async () => {
    server(() => json(409, { status: 409, code: 'INTAKE_DUPLICATE', message: 'Esa factura ya está registrada para ese proveedor.' }))
    const { user } = renderWithQueries(<IntakeFormApi open initialRef="r2" onClose={vi.fn()} onDone={vi.fn()} />)
    const dialog = await screen.findByRole('dialog')
    await within(dialog).findByRole('option', { name: /98×14 A3/ })
    expect(dialog.querySelectorAll('select')[0]).toHaveValue('r2')
    await user.type(within(dialog).getByLabelText(/^Proveedor/), 'Dental Sur')
    await user.type(within(dialog).getByLabelText(/^Número de factura/), 'F-120')
    await user.click(within(dialog).getByRole('button', { name: 'Registrar 1 disco' }))
    expect(await within(dialog).findByText('Esa factura ya está registrada para ese proveedor.')).toBeInTheDocument()
  })

  it('si no cargan las referencias lo dice', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(403, { status: 403, code: 'FORBIDDEN', message: 'x' })),
    )
    renderWithQueries(<IntakeFormApi open onClose={vi.fn()} onDone={vi.fn()} />)
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument()
  })
})
