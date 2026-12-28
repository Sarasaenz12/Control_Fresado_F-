import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import type { ClientApi } from '../../domain/clientsApi'
import { SessionContext } from '../../auth/role'
import { Modal } from '../ui'
import { ClientDetailFromApi, ClientPicker, ClientsFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const base = { code: 'CD001', rethus: null, address: null, phone: null, email: null, active: true }

const ORDER = {
  id: 'o31',
  number: '00031',
  client: 'Dra. Ana Pérez',
  clientId: 'c1',
  area: 'LAB',
  priority: 'NORMAL',
  paymentStatus: 'PENDING',
  balance: { paid: 0, due: 0, toHalf: 0, toReturn: 0, totalIsFinal: true, reported: false },
  receivedAt: '2026-12-22T14:00:00.000Z',
  dueDate: '2099-12-31',
  procedures: [],
  countablePieces: 2,
  pendingQuote: false,
  missingInfo: null,
  cancellation: null,
}

let clients: ClientApi[]
let orderQueries: Record<string, string>[]
let writes: { method: string; path: string; body: unknown }[]

beforeEach(() => {
  writes = []
  orderQueries = []
  clients = [
    { ...base, id: 'c1', name: 'Dra. Ana Pérez', type: 'DOCTOR', address: 'Calle 1 # 2-3' },
    { ...base, id: 'c2', code: 'CT001', name: 'Luis Gómez', type: 'DENTAL_TECHNICIAN' },
    { ...base, id: 'c3', name: 'Pérez Apagado', type: 'DOCTOR', active: false },
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const { pathname: path, searchParams } = new URL(req.url)
      if (path === '/api/orders') {
        orderQueries.push(Object.fromEntries(searchParams))
        return json(200, { items: [ORDER], total: 1 })
      }
      if (req.method === 'GET') return json(200, clients)
      const body = await req.json()
      writes.push({ method: req.method, path, body })
      if (body.email === 'repetido@prueba.test') return json(409, { status: 409, code: 'CLIENT_EMAIL_EXISTS', message: 'Ya hay un cliente con ese correo.' })
      if (req.method === 'POST') {
        const created = { ...base, ...body, id: 'c9' }
        clients = [...clients, created]
        return json(201, created)
      }
      clients = clients.map((c) => (path.endsWith(c.id) ? { ...c, ...body } : c))
      return json(200, clients[0])
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
})

describe('ClientsFromApi', () => {
  it('busca mientras se escribe', async () => {
    const { user } = renderWithQueries(<ClientsFromApi />)
    expect((await screen.findAllByText('Luis Gómez')).length).toBeGreaterThan(0)
    await user.type(screen.getByPlaceholderText('Buscar por nombre, código, dirección, celular o correo'), 'perez')
    expect(screen.queryByText('Luis Gómez')).not.toBeInTheDocument()
    expect(screen.getAllByText('Dra. Ana Pérez').length).toBeGreaterThan(0)
  })

  it('agrega un cliente sin pedir el ReTHUS: ese lo escribe el cliente en el catálogo', async () => {
    const { user } = renderWithQueries(<ClientsFromApi />)
    await user.click(screen.getByRole('button', { name: 'Nuevo cliente' }))
    await user.type(screen.getByLabelText(/^Nombre/), 'Marta Sol')
    await user.selectOptions(screen.getByLabelText(/^Tipo/), 'DOCTOR')
    expect(screen.queryByLabelText(/^ReTHUS/)).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(/^Tipo/), 'DENTAL_TECHNICIAN')
    await user.click(screen.getByRole('button', { name: 'Guardar cliente' }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toEqual({
      method: 'POST',
      path: '/api/clients',
      body: { name: 'Marta Sol', type: 'DENTAL_TECHNICIAN', rethus: null, address: null, phone: null, email: null },
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('al tocar un cliente se abre su ficha', async () => {
    const { user } = renderWithQueries(<ClientsFromApi />)
    await user.click((await screen.findAllByText('Dra. Ana Pérez'))[0])
    expect(window.location.hash).toBe('#/clientes/c1')
  })
})

describe('ClientDetailFromApi', () => {
  it('muestra sus datos y sus órdenes, y filtra por fecha', async () => {
    const { user } = renderWithQueries(<ClientDetailFromApi id="c1" />)
    expect(await screen.findByRole('heading', { name: 'Dra. Ana Pérez' })).toBeInTheDocument()
    expect(screen.getByText('Calle 1 # 2-3')).toBeInTheDocument()
    expect((await screen.findAllByText('00031')).length).toBeGreaterThan(0)
    expect(orderQueries.at(-1)).toMatchObject({ clientId: 'c1' })
    // Todas son del mismo cliente: la columna sobra.
    expect(screen.queryByRole('columnheader', { name: 'Cliente' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-01' } })
    await waitFor(() => expect(orderQueries.at(-1)).toMatchObject({ clientId: 'c1', from: '2026-12-01' }))
    await user.click(screen.getByRole('button', { name: 'Limpiar' }))
    await waitFor(() => expect(screen.getByLabelText('Desde')).toHaveValue(''))
  })

  it('edita y apaga un cliente; un correo repetido se avisa sin cerrar', async () => {
    const { user } = renderWithQueries(<ClientDetailFromApi id="c1" />)
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    await user.type(screen.getByLabelText(/^Correo/), 'repetido@prueba.test')
    await user.click(screen.getByRole('button', { name: 'Guardar cliente' }))
    expect(await screen.findByText('Ya hay un cliente con ese correo.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText(/^Correo/))
    await user.click(screen.getByRole('switch', { name: 'Cliente activo' }))
    await user.type(screen.getByLabelText(/^ReTHUS/), '1234567')
    await user.click(screen.getByRole('button', { name: 'Guardar cliente' }))
    await waitFor(() => expect(writes).toHaveLength(2))
    expect(writes[1]).toMatchObject({ method: 'PATCH', path: '/api/clients/c1', body: { active: false, email: null, rethus: '1234567' } })
  })

  it('recepción edita los datos, pero no apaga al cliente', async () => {
    const { user } = renderWithQueries(
      <SessionContext.Provider value={{ id: 'u3', name: 'Leidy', email: 'l@lab.test', role: 'RECEPTION' }}>
        <ClientDetailFromApi id="c1" />
      </SessionContext.Provider>,
    )
    await user.click(await screen.findByRole('button', { name: 'Editar datos' }))
    expect(screen.queryByRole('switch', { name: 'Cliente activo' })).not.toBeInTheDocument()
    // El tipo y el ReTHUS deciden los precios: los corrige solo Camila.
    expect(screen.queryByText('Tipo')).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/^ReTHUS/)).not.toBeInTheDocument()
    await user.type(screen.getByLabelText(/^Celular/), '300')
    await user.click(screen.getByRole('button', { name: 'Guardar cliente' }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0].body).not.toHaveProperty('active')
  })
})

describe('ClientPicker', () => {
  const picked = vi.fn()
  function Host() {
    const [id, setId] = useState('')
    return (
      <ClientPicker
        value={id}
        onChange={(v) => {
          picked(v)
          setId(v)
        }}
      />
    )
  }
  afterEach(() => void picked.mockReset())
  const input = () => screen.getByRole('combobox', { name: 'Cliente' })

  it('va mostrando opciones al escribir, sin los apagados, y se elige con el mouse', async () => {
    const { user } = renderWithQueries(<Host />)
    await user.type(input(), 'perez')
    expect(await screen.findByRole('option', { name: /Dra. Ana Pérez/ })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Apagado/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('option', { name: /Dra. Ana Pérez/ }))
    expect(picked).toHaveBeenLastCalledWith('c1')
    expect(input()).toHaveValue('Dra. Ana Pérez')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })

  it('se elige con el teclado, y cambiar el texto quita lo elegido', async () => {
    const { user } = renderWithQueries(<Host />)
    await user.click(input())
    await screen.findAllByRole('option')
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}')
    expect(picked).toHaveBeenLastCalledWith('c2')
    await user.type(input(), 'x')
    expect(picked).toHaveBeenLastCalledWith('')
  })

  it('Esc cierra solo la lista, no el diálogo de la orden', async () => {
    const onClose = vi.fn()
    const { user } = renderWithQueries(
      <Modal open onClose={onClose} title="Orden">
        <Host />
      </Modal>,
    )
    await user.click(input())
    await screen.findByRole('listbox')
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('si no existe se agrega ahí mismo, con el nombre ya escrito, y queda elegido', async () => {
    const { user } = renderWithQueries(<Host />)
    await user.type(input(), 'Marta Sol')
    await user.click(await screen.findByRole('option', { name: 'Agregar «Marta Sol» como cliente nuevo' }))
    expect(screen.getByLabelText(/^Nombre/)).toHaveValue('Marta Sol')
    // El foco pasa al formulario, y con Tab se sigue al tipo.
    expect(screen.getByLabelText(/^Nombre/)).toHaveFocus()
    await user.tab()
    expect(screen.getByLabelText(/^Tipo/)).toHaveFocus()
    await user.selectOptions(screen.getByLabelText(/^Tipo/), 'DENTAL_TECHNICIAN')
    await user.click(screen.getByRole('button', { name: 'Agregar cliente' }))
    await waitFor(() => expect(picked).toHaveBeenLastCalledWith('c9'))
    await waitFor(() => expect(input()).toHaveValue('Marta Sol'))
  })
})
