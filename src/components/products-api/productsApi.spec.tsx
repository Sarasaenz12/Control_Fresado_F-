import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { installFakeXhr } from '../../test/fakeXhr'
import type { ProductApi } from '../../domain/productsApi'
import { NewProductFromApi, ProductDetailFromApi, ProductsFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const text = { summary: '', description: '', note: null, facts: [], active: true }

let product: ProductApi
let writes: { method: string; path: string; body: unknown }[]
/** Respuesta forzada para una escritura (`PUT /ruta`), p. ej. un nombre repetido. */
let failing: Record<string, Response>

function server() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const { pathname: path, searchParams } = new URL(req.url)
      if (req.method === 'GET') {
        if (path === '/api/products') return json(200, [product])
        if (path === '/api/products/p1') return json(200, product)
        if (path === '/api/products/p1/photo') return new Response(new Blob(['x']), { status: 200 })
        if (path === '/api/audit' && searchParams.get('action') === 'PRODUCT_PRICE_CHANGED' && searchParams.get('entityId') === 'p1')
          return json(200, {
            total: 1,
            items: [
              {
                id: 'a1',
                occurredAt: '2026-12-22T15:00:00Z',
                actorName: 'Camila',
                action: 'PRODUCT_PRICE_CHANGED',
                before: { audience: 'DOCTOR', price: 240000 },
                after: { audience: 'DOCTOR', price: 255000 },
              },
            ],
          })
        return json(404, { status: 404, code: 'NOT_FOUND', message: 'No existe.' })
      }
      if (req.method === 'DELETE') {
        writes.push({ method: 'DELETE', path, body: null })
        product = { ...product, hasPhoto: false }
        return new Response(null, { status: 204 })
      }
      const body = await req.json()
      writes.push({ method: req.method, path, body })
      const forced = failing[`${req.method} ${path}`]
      if (forced) return forced
      if (path.endsWith('/versions/doctor')) product = { ...product, versions: { ...product.versions, DOCTOR: { ...body, quoteOnly: body.price === null } } }
      return json(req.method === 'POST' ? 201 : 200, product)
    }),
  )
}

beforeEach(() => {
  writes = []
  failing = {}
  window.location.hash = ''
  product = {
    id: 'p1',
    category: 'CROWN',
    questions: 'CROWN',
    material: 'Zirconio',
    aestheticLevel: 4,
    hasPhoto: false,
    versions: {
      DOCTOR: { ...text, name: 'Corona en zirconio', price: 255000, quoteOnly: false },
      DENTAL_TECHNICIAN: { ...text, name: 'Corona base', price: null, quoteOnly: true },
      PUBLIC: null,
    },
  }
  server()
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
})

const section = (name: string) => within(screen.getByRole('region', { name }))
const NOTICE = 'El formulario de pedidos todavía no usa estos precios'

describe('ProductsFromApi', () => {
  it('muestra los dos precios, avisa que todavía no se cobran y busca', async () => {
    const { user } = renderWithQueries(<ProductsFromApi />)
    expect((await screen.findAllByText('Corona en zirconio')).length).toBeGreaterThan(0)
    expect(screen.getAllByText('$255.000').length).toBeGreaterThan(0)
    expect(screen.getAllByText('A cotizar').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/★★★★/).length).toBeGreaterThan(0)
    expect(screen.getByText(NOTICE)).toBeInTheDocument()
    await user.type(screen.getByPlaceholderText('Buscar por nombre o material'), 'carilla')
    expect(await screen.findByText('Ningún producto coincide')).toBeInTheDocument()
  })

  it('abre la ficha y el producto nuevo', async () => {
    const { user } = renderWithQueries(<ProductsFromApi />)
    await user.click((await screen.findAllByText('Corona en zirconio'))[0])
    expect(window.location.hash).toBe('#/productos/p1')
    await user.click(screen.getByRole('button', { name: 'Nuevo producto' }))
    expect(window.location.hash).toBe('#/productos/nuevo')
  })
})

describe('ProductDetailFromApi', () => {
  const openProduct = async () => {
    const r = renderWithQueries(<ProductDetailFromApi id="p1" />)
    await screen.findByRole('heading', { name: 'Corona en zirconio' })
    return r
  }

  it('cambia el precio del doctor sin tocar al técnico', async () => {
    const { user } = await openProduct()
    expect(screen.getByText(NOTICE)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled()
    const price = section('Doctor').getByLabelText(/Precio/)
    await user.clear(price)
    await user.type(price, '270.000')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Producto guardado' })))
    expect(writes).toEqual([
      {
        method: 'PUT',
        path: '/api/products/p1/versions/doctor',
        body: { name: 'Corona en zirconio', summary: '', description: '', note: null, facts: [], active: true, price: 270000 },
      },
    ])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled())
  })

  it('un precio olvidado no se guarda; «A cotizar» se marca a propósito', async () => {
    const { user } = await openProduct()
    await user.clear(section('Doctor').getByLabelText(/Precio/))
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(section('Doctor').getByText(/Escribe el precio en pesos/)).toBeInTheDocument()
    expect(writes).toEqual([])
    await user.click(section('Doctor').getByRole('checkbox', { name: /A cotizar/ }))
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(writes).toMatchObject([{ body: { price: null } }]))
  })

  it('si una versión falla lo dice y solo ella queda pendiente', async () => {
    failing['PUT /api/products/p1/versions/dental-technician'] = json(409, {
      status: 409,
      code: 'PRODUCT_NAME_EXISTS',
      message: 'Ya existe un producto con ese nombre.',
    })
    const { user } = await openProduct()
    await user.type(section('Doctor').getByLabelText(/Nombre/), ' plus')
    await user.type(section('Técnico').getByLabelText(/Nombre/), ' plus')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByText('Versión técnico: Ya existe un producto con ese nombre.')).toBeInTheDocument()
    await screen.findByRole('heading', { name: 'Corona en zirconio plus' })
    delete failing['PUT /api/products/p1/versions/dental-technician']
    writes = []
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(writes.map((w) => w.path)).toEqual(['/api/products/p1/versions/dental-technician']))
  })

  it('en un producto que ya existe las preguntas al cliente solo cambian si se eligen', async () => {
    const { user } = await openProduct()
    const questions = screen.getByLabelText(/Qué se le pregunta al cliente/)
    await user.selectOptions(screen.getByLabelText(/Categoría/), 'VENEER')
    expect(questions).toHaveValue('CROWN')
    await user.selectOptions(questions, 'PER_TOOTH')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toMatchObject({ path: '/api/products/p1', body: { category: 'VENEER', questions: 'PER_TOOTH' } })
  })

  it('la versión pública no pide precio', async () => {
    const { user } = await openProduct()
    await user.click(section('Público').getByRole('switch'))
    expect(section('Público').getByLabelText(/Nombre/)).toBeInTheDocument()
    expect(section('Público').queryByLabelText(/Precio/)).toBeNull()
  })

  it('muestra quién cambió el precio, el antes y el después', async () => {
    await openProduct()
    const history = within(await screen.findByRole('list', { name: 'Historial de precios' }))
    expect(history.getByText('$240.000')).toBeInTheDocument()
    expect(history.getByText('$255.000')).toBeInTheDocument()
    expect(history.getByText(/Camila/)).toBeInTheDocument()
  })

  it('pregunta antes de salir con cambios sin guardar', async () => {
    const { user } = await openProduct()
    window.location.hash = '#/productos/p1'
    await user.type(section('Doctor').getByLabelText(/Nombre/), ' x')
    await user.click(screen.getByRole('button', { name: 'Productos' }))
    expect(window.location.hash).toBe('#/productos/p1')
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Salir sin guardar' }))
    expect(window.location.hash).toBe('#/productos')
  })

  it('sube la foto, rechaza lo que no es foto y la quita con confirmación', async () => {
    const sent = installFakeXhr(() => {
      product = { ...product, hasPhoto: true }
      return { status: 204 }
    })
    const { user } = await openProduct()
    const input = screen.getByLabelText('Archivo de la foto')
    fireEvent.change(input, { target: { files: [new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })] } })
    expect(await screen.findByText('Solo se aceptan fotos PNG o JPG.')).toBeInTheDocument()
    expect(sent).toHaveLength(0)
    fireEvent.change(input, { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } })
    expect(await screen.findByRole('img', { name: 'Foto de Corona en zirconio' })).toBeInTheDocument()
    expect(sent[0]).toMatchObject({ method: 'PUT', url: expect.stringMatching(/\/api\/products\/p1\/photo$/) })
    await user.click(screen.getByRole('button', { name: 'Quitar' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Quitar foto' }))
    expect(await screen.findByText('Sin foto')).toBeInTheDocument()
    expect(writes).toEqual([{ method: 'DELETE', path: '/api/products/p1/photo', body: null }])
  })
})

describe('NewProductFromApi', () => {
  it('pide al menos una versión y crea solo las encendidas', async () => {
    const { user } = renderWithQueries(<NewProductFromApi />)
    // Las preguntas al cliente siguen a la categoría mientras el producto es nuevo.
    await user.selectOptions(screen.getByLabelText(/^Categoría/), 'PROVISIONAL')
    expect(screen.getByLabelText(/^Qué se le pregunta al cliente/)).toHaveValue('PROVISIONAL')
    await user.selectOptions(screen.getByLabelText(/^Qué se le pregunta al cliente/), 'PER_TOOTH')
    await user.type(screen.getByLabelText('Material'), 'PMMA')
    await user.selectOptions(screen.getByLabelText(/Nivel estético/), '★★★')
    await user.click(screen.getByRole('button', { name: 'Crear producto' }))
    expect(screen.getByText(/Enciende al menos una versión/)).toBeInTheDocument()
    await user.click(section('Doctor').getByRole('switch'))
    await user.type(section('Doctor').getByLabelText(/Nombre/), 'Provisional')
    await user.type(section('Doctor').getByLabelText(/Precio/), '45.000')
    await user.click(screen.getByRole('button', { name: 'Crear producto' }))
    await waitFor(() => expect(window.location.hash).toBe('#/productos/p1'))
    expect(writes).toEqual([
      {
        method: 'POST',
        path: '/api/products',
        body: {
          category: 'PROVISIONAL',
          questions: 'PER_TOOTH',
          material: 'PMMA',
          aestheticLevel: 3,
          versions: { DOCTOR: { name: 'Provisional', summary: '', description: '', note: null, facts: [], active: true, price: 45000 } },
        },
      },
    ])
  })
})
