import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import type { OrderFileApi, OrderRequestApi } from '../../domain/requestApi'
import { api } from '../../services/api'
import { ApiError } from '../../services/api/errors'
import type { OrderApi } from '../../services/queries/orders'
import { OrderBriefModal, OrderFiles, OrderRequest } from '.'

const saveBlob = vi.hoisted(() => vi.fn())
vi.mock('../../services/download', () => ({ saveBlob }))
const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const order = (over: Partial<OrderApi> = {}) => ({ id: 'o1', number: 'D001', cancellation: null, ...over }) as OrderApi
const file = (over: Partial<OrderFileApi> = {}): OrderFileApi => ({
  id: 'f1',
  position: 1,
  name: 'demo.stl',
  size: 2048,
  url: null,
  uploadedBy: 'Leidy',
  uploadedAt: '2026-12-26T15:00:00.000Z',
  ...over,
})
const EMPTY: OrderRequestApi = { observations: null, paymentMethod: null, patient: null, consent: null }

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
let request: OrderRequestApi
let files: OrderFileApi[]
let sent: unknown[]
let fail: boolean

beforeEach(() => {
  request = EMPTY
  files = []
  sent = []
  fail = false
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const { pathname } = new URL(req.url)
      if (req.method === 'GET') {
        if (pathname.endsWith('/file'))
          return fail ? json(404, { status: 404, code: 'ORDER_FILE_NOT_FOUND', message: 'El archivo no existe en esa orden.' }) : new Response('solid')
        return json(200, pathname.endsWith('/brief') ? { observations: request.observations, files } : request)
      }
      const body = await req.json()
      sent.push(body)
      if (fail) return json(409, { status: 409, code: 'X', message: 'Ese archivo ya se quitó.' })
      if (pathname.endsWith('/remove')) {
        files = []
        return json(204)
      }
      request = { ...body, consent: body.consent ? { by: 'Leidy', at: '2026-12-26T15:00:00.000Z' } : null }
      return json(200, request)
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  toast.mockReset()
  saveBlob.mockReset()
})

describe('OrderRequest', () => {
  it('escribir el paciente exige marcar la autorización, y luego dice quién la marcó', async () => {
    const { user } = renderWithQueries(<OrderRequest o={order()} />)
    await user.click(await screen.findByRole('button', { name: 'Editar paciente y observaciones' }))
    const modal = within(screen.getByRole('dialog'))
    expect(modal.queryByRole('checkbox')).not.toBeInTheDocument()
    await user.type(modal.getByLabelText('Paciente'), 'Paciente Demo')
    await user.selectOptions(modal.getByLabelText('Medio de pago'), 'CASH')
    await user.type(modal.getByLabelText('Observaciones para el laboratorio'), 'Ajustar oclusión')
    await user.click(modal.getByRole('button', { name: 'Guardar' }))
    expect(modal.getByText(/Marca la casilla/)).toBeInTheDocument()
    expect(sent).toHaveLength(0)
    await user.click(modal.getByRole('checkbox'))
    // Cambiar el paciente desmarca la casilla: la autorización es de cada uno.
    await user.type(modal.getByLabelText('Identificación del paciente'), '000')
    expect(modal.getByRole('checkbox')).not.toBeChecked()
    await user.click(modal.getByRole('checkbox'))
    await user.click(modal.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText(/la marcó Leidy/)).toBeInTheDocument()
    expect(sent).toEqual([
      { observations: 'Ajustar oclusión', paymentMethod: 'CASH', patient: { name: 'Paciente Demo', identification: '000' }, consent: true },
    ])
    expect(screen.getByText('Efectivo')).toBeInTheDocument()
  })

  it('dice cuándo el paciente llegó del formulario, y una cancelada no se edita', async () => {
    request = { ...EMPTY, patient: { name: 'Paciente Demo', identification: null } }
    renderWithQueries(<OrderRequest o={order({ cancellation: { at: '2026-12-26T15:00:00.000Z', reason: 'Prueba' } })} />)
    expect(await screen.findByText(/llegó del formulario/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Editar/ })).not.toBeInTheDocument()
  })

  it('si no se pudo guardar, lo dice', async () => {
    fail = true
    const { user } = renderWithQueries(<OrderRequest o={order()} />)
    await user.click(await screen.findByRole('button', { name: 'Editar paciente y observaciones' }))
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('Ese archivo ya se quitó.')).toBeInTheDocument()
  })
})

describe('OrderFiles', () => {
  const choose = (...names: string[]) =>
    fireEvent.change(screen.getByLabelText('Archivos de la orden'), { target: { files: names.map((n) => new File(['solid'], n)) } })

  it('sube varios, uno tras otro', async () => {
    const upload = vi.spyOn(api, 'upload').mockImplementation(async (_method, _path, form, onProgress) => {
      onProgress?.(50)
      files = [...files, file({ id: `f${files.length + 1}`, position: files.length + 1, name: (form.get('file') as File).name })]
      return files.at(-1) as never
    })
    renderWithQueries(<OrderFiles o={order()} />)
    expect(await screen.findByText('Sin archivos')).toBeInTheDocument()
    choose('uno.stl', 'dos.jpg')
    expect(await screen.findByText('Archivo 2')).toBeInTheDocument()
    expect(upload.mock.calls.map((c) => c[1])).toEqual(['/api/orders/o1/files', '/api/orders/o1/files'])
    expect(screen.getByText(/dos\.jpg/)).toBeInTheDocument()
  })

  it('no envía uno que no sirve, y dice por qué lo rechazó el servidor', async () => {
    const upload = vi.spyOn(api, 'upload').mockRejectedValue(new ApiError(422, 'ORDER_FILE_DAMAGED', 'El archivo está dañado o incompleto.'))
    renderWithQueries(<OrderFiles o={order()} />)
    await screen.findByText('Sin archivos')
    choose('programa.exe')
    expect(await screen.findByText(/no se puede subir/)).toBeInTheDocument()
    expect(upload).not.toHaveBeenCalled()
    choose('roto.stl')
    expect(await screen.findByText(/dañado o incompleto/)).toBeInTheDocument()
  })

  it('descarga los de Vantia y abre los del formulario en Drive', async () => {
    files = [file(), file({ id: 'f2', position: 2, name: null, size: null, url: 'https://drive.google.com/open?id=demo' })]
    const { user } = renderWithQueries(<OrderFiles o={order()} />)
    await user.click(await screen.findByRole('button', { name: 'Descargar Archivo 1' }))
    await vi.waitFor(() => expect(saveBlob.mock.calls[0]?.[1]).toBe('demo.stl'))
    expect(screen.getByRole('link', { name: 'Abrir Archivo 2 en Drive' })).toHaveAttribute('href', 'https://drive.google.com/open?id=demo')
    fail = true
    await user.click(screen.getByRole('button', { name: 'Descargar Archivo 1' }))
    expect(await screen.findByText('El archivo no existe en esa orden.')).toBeInTheDocument()
  })

  it('quitar uno pide motivo; si ya se había quitado lo dice', async () => {
    files = [file()]
    const { user } = renderWithQueries(<OrderFiles o={order()} />)
    await user.click(await screen.findByRole('button', { name: 'Quitar Archivo 1' }))
    const modal = within(screen.getByRole('dialog'))
    await user.click(modal.getByRole('button', { name: 'Quitar archivo' }))
    expect(modal.getByText(/Escribe el motivo/)).toBeInTheDocument()
    await user.type(modal.getByLabelText('Motivo'), 'Era de otro caso')
    fail = true
    await user.click(modal.getByRole('button', { name: 'Quitar archivo' }))
    expect(await modal.findByText('Ese archivo ya se quitó.')).toBeInTheDocument()
    fail = false
    await user.click(modal.getByRole('button', { name: 'Quitar archivo' }))
    expect(await screen.findByText('Sin archivos')).toBeInTheDocument()
    expect(sent.at(-1)).toEqual({ reason: 'Era de otro caso' })
  })

  it('en una orden cancelada no se sube, pero sí se puede quitar', async () => {
    files = [file()]
    renderWithQueries(<OrderFiles o={order({ cancellation: { at: '2026-12-26T15:00:00.000Z', reason: 'Prueba' } })} />)
    expect(await screen.findByRole('button', { name: 'Quitar Archivo 1' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Subir archivos' })).not.toBeInTheDocument()
  })
})

describe('OrderBriefModal', () => {
  it('muestra observaciones y archivos, sin poder quitarlos', async () => {
    request = { ...EMPTY, observations: 'Ajustar oclusión' }
    files = [file({ name: 'D001-archivo-1.stl' })]
    renderWithQueries(<OrderBriefModal orderId="o1" orderNumber="D001" onClose={() => {}} />)
    expect(await screen.findByText('Ajustar oclusión')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Descargar Archivo 1' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Quitar/ })).not.toBeInTheDocument()
  })

  it('dice cuando no hay nada', async () => {
    renderWithQueries(<OrderBriefModal orderId="o1" orderNumber="D001" onClose={() => {}} />)
    expect(await screen.findByText('Ninguna')).toBeInTheDocument()
    expect(screen.getByText('Ninguno')).toBeInTheDocument()
  })
})
