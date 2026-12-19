import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { DeliverFormApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const stock = [
  {
    referenceId: 'r1',
    name: '98×18 A2',
    material: 'Zirconio',
    brand: 'Marca X',
    discType: 'Multicapa',
    available: 2,
    inUse: 0,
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
    retired: 0,
    minStock: null,
    lowStock: false,
  },
  {
    referenceId: 'r3',
    name: 'Agotada',
    material: 'PMMA',
    brand: 'Marca Y',
    discType: 'Monocapa',
    available: 0,
    inUse: 1,
    retired: 0,
    minStock: 1,
    lowStock: true,
  },
]
const discs: Record<string, unknown[]> = {
  r1: [
    { id: 'd2', number: null, status: 'AVAILABLE', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' },
    { id: 'd1', number: '#230', status: 'AVAILABLE', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' },
  ],
  r2: [
    { id: 'd3', number: null, status: 'AVAILABLE', historicalCode: null, referenceId: 'r2', reference: '98×14 A3' },
    { id: 'd4', number: null, status: 'AVAILABLE', historicalCode: null, referenceId: 'r2', reference: '98×14 A3' },
    { id: 'd5', number: null, status: 'AVAILABLE', historicalCode: 'ZR-00175', referenceId: 'r2', reference: '98×14 A3' },
  ],
}
const users = [
  { id: 'u1', name: 'Edgar', email: 'e', role: 'TECHNICIAN', active: true },
  { id: 'u2', name: 'Camila', email: 'c', role: 'ADMIN', active: true },
]

/** Servidor simulado; guarda las escrituras para comprobarlas. */
function server(opts: { users?: unknown[]; deliver?: () => Response } = {}) {
  const writes: { method: string; path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const url = new URL(req.url)
      const path = url.pathname
      if (req.method !== 'GET') {
        writes.push({ method: req.method, path, body: await req.json() })
        if (path.endsWith('/delivery'))
          return opts.deliver?.() ?? json(201, { discId: 'd', number: '#231', status: 'IN_USE', recipient: 'Edgar', deliveredAt: '2026-12-19T10:00:00Z' })
        return json(200, {})
      }
      if (path === '/api/inventory/stock') return json(200, stock)
      if (path === '/api/discs/next-number') {
        const s = url.searchParams.get('series')
        return json(200, s === 'PM' ? { series: 'PM', sequence: 10, number: 'PM10' } : { series: s, sequence: 231, number: '#231' })
      }
      if (path === '/api/discs') return json(200, discs[url.searchParams.get('referenceId') ?? ''] ?? [])
      if (path === '/api/users') return json(200, opts.users ?? users)
      return json(404, { status: 404, code: 'NOT_FOUND', message: 'No existe.' })
    }),
  )
  return writes
}

afterEach(() => vi.unstubAllGlobals())

describe('DeliverFormApi', () => {
  it('cerrado no muestra nada', () => {
    server()
    renderWithQueries(<DeliverFormApi open={false} onClose={vi.fn()} onDone={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('solo ofrece referencias con disponibles y las busca por texto', async () => {
    server()
    const { user } = renderWithQueries(<DeliverFormApi open onClose={vi.fn()} onDone={vi.fn()} />)
    expect(await screen.findByText('98×18 A2')).toBeInTheDocument()
    expect(screen.queryByText('Agotada')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Buscar referencia'), 'pmma')
    expect(screen.queryByText('98×18 A2')).not.toBeInTheDocument()
    await user.clear(screen.getByLabelText('Buscar referencia'))
    await user.type(screen.getByLabelText('Buscar referencia'), 'zzz')
    expect(screen.getByText('Ninguna referencia con disponibles coincide con «zzz».')).toBeInTheDocument()
  })

  it('entrega un disco ya numerado al único técnico, sin pedir número', async () => {
    const writes = server()
    const onDone = vi.fn()
    const { user } = renderWithQueries(<DeliverFormApi open onClose={vi.fn()} onDone={onDone} />)
    await user.click(await screen.findByText('98×18 A2'))
    await user.click(screen.getByRole('button', { name: 'Confirmar entrega' }))
    expect(await screen.findByText('Elige el disco que se entrega.')).toBeInTheDocument()
    await user.click(await screen.findByRole('radio', { name: '#230' }))
    expect(screen.queryByLabelText('Número del disco')).not.toBeInTheDocument()
    expect(await screen.findByRole('option', { name: 'Edgar' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Camila' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirmar entrega' }))
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(writes).toEqual([{ method: 'POST', path: '/api/discs/d1/delivery', body: { recipientId: 'u1' } }])
  })

  it('a un disco sin número le asigna el siguiente de la serie y luego lo entrega', async () => {
    const writes = server()
    const onDone = vi.fn()
    const { user } = renderWithQueries(<DeliverFormApi open initialRef="r2" onClose={vi.fn()} onDone={onDone} />)
    expect(await screen.findByRole('radio', { name: 'ZR-00175' })).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Sin número (2)' }))
    expect(screen.getByLabelText('Serie')).toHaveValue('PM')
    expect(await screen.findByDisplayValue('10')).toBeInTheDocument()
    expect(screen.getByText('Quedará como PM10.')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Serie'), 'J')
    await user.selectOptions(screen.getByLabelText('Persona que recibe'), 'u1')
    const n = screen.getByLabelText('Número del disco')
    await user.clear(n)
    await user.type(n, '5')
    await user.click(screen.getByRole('button', { name: 'Confirmar entrega' }))
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(writes).toEqual([
      { method: 'PUT', path: '/api/discs/d3/number', body: { series: 'J', sequence: 5 } },
      { method: 'POST', path: '/api/discs/d3/delivery', body: { recipientId: 'u1' } },
    ])
  })

  it('con varios técnicos obliga a elegir y muestra el error del servidor', async () => {
    server({
      users: [...users, { id: 'u3', name: 'Ana', email: 'a', role: 'TECHNICIAN', active: true }],
      deliver: () => json(422, { status: 422, code: 'DISC_NOT_AVAILABLE', message: 'Solo se entrega un disco disponible.' }),
    })
    const { user } = renderWithQueries(<DeliverFormApi open initialRef="r1" onClose={vi.fn()} onDone={vi.fn()} />)
    await user.click(await screen.findByRole('radio', { name: '#230' }))
    await screen.findByRole('option', { name: 'Ana' })
    await user.click(screen.getByRole('button', { name: 'Confirmar entrega' }))
    expect(screen.getByText('Elige quién recibe el disco.')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Persona que recibe'), 'u3')
    await user.click(screen.getByRole('button', { name: 'Confirmar entrega' }))
    expect(await screen.findByText('Solo se entrega un disco disponible.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cambiar' }))
    expect(await screen.findByLabelText('Buscar referencia')).toBeInTheDocument()
  })

  it('si no cargan las existencias lo dice', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(403, { status: 403, code: 'FORBIDDEN', message: 'x' })),
    )
    renderWithQueries(<DeliverFormApi open onClose={vi.fn()} onDone={vi.fn()} />)
    const dialog = await screen.findByRole('dialog')
    expect(await within(dialog).findByText('No tienes permiso para hacer esto.')).toBeInTheDocument()
  })
})
