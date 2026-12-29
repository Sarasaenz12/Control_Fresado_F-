import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { SessionContext } from '../../auth/role'
import { OrderDetailFromApi, OrdersFromApi } from '.'
import type { AuditEntryApi } from '../../services/queries/audit'

vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast: vi.fn() }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const proc = (id: string, workType: string, pieces: number, authorization = 'AUTHORIZED', extra: object = {}) => ({
  id,
  workType,
  pieces,
  teeth: null,
  color: null,
  authorization,
  price: { status: 'NO_PRICE', units: pieces, unitPrice: null, amount: null },
  quote: null,
  ...extra,
})
const base = () => ({
  id: 'o1',
  number: '00027',
  client: 'Consultorio Demo',
  clientId: null as string | null,
  technicianId: 't1' as string | null,
  area: 'LAB',
  priority: 'PRIME',
  paymentStatus: 'PENDING',
  balance: { paid: 0, due: 0, toHalf: 0, toReturn: 0, totalIsFinal: true, reported: false },
  receivedAt: '2026-12-15T14:00:00.000Z',
  dueDate: '2000-01-01',
  procedures: [
    proc('p1', 'Puente', 3, 'AUTHORIZED', { teeth: '11,21', color: 'A2' }),
    proc('p2', 'Carilla', 1, 'PENDING_QUOTE', { price: { status: 'TO_QUOTE', units: 1, unitPrice: null, amount: null } }),
  ],
  pricing: { subtotal: 0, prime: 0, discount: null, total: 0, toQuote: 1, unpriced: 1 },
  countablePieces: 4,
  pendingQuote: true,
  missingInfo: null as string | null,
  cancellation: null as { at: string; reason: string } | null,
})

/** Servidor simulado con una orden que cambia con cada PUT; `fail` hace fallar los PUT con ese error. */
function server(fail?: { status: number; code: string; message: string }, tracking: object = { stage: 'PENDING', procedures: [] }) {
  const order = base()
  const puts: { path: string; body: unknown; method?: string }[] = []
  // Bitácora: lo que el servidor registra de la orden y de sus procedimientos.
  const audit: AuditEntryApi[] = [
    {
      id: 'a1',
      occurredAt: '2026-12-15T14:00:00.000Z',
      actorId: null,
      actorName: null,
      action: 'ORDER_CREATED',
      entity: 'Order',
      entityId: 'o1',
      before: null,
      after: null,
      reason: null,
    },
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      // Estados de la orden: «Falta información», cancelar (desde producción) y reabrir.
      if (path.endsWith('/missing-info') || path.endsWith('/cancel') || path.endsWith('/reopen')) {
        const body = req.method === 'DELETE' ? null : ((await req.json()) as { note?: string; reason?: string })
        puts.push({ method: req.method, path, body })
        if (fail) return json(fail.status, { status: fail.status, code: fail.code, message: fail.message })
        if (path.endsWith('/missing-info')) order.missingInfo = req.method === 'DELETE' ? null : body!.note!
        if (path.endsWith('/reopen')) order.cancellation = null
        if (path.endsWith('/cancel')) {
          order.cancellation = { at: '2026-12-22T15:00:00.000Z', reason: body!.reason! }
          return new Response(null, { status: 204 })
        }
        return json(200, order)
      }
      if (path === '/api/order-stages/orders/o1') return json(200, tracking)
      if (path === '/api/production/technicians') return json(200, [{ id: 't1', name: 'Edgar' }])
      if (path === '/api/clients') return json(200, [{ id: 'c1', name: 'Dra. Demo', type: 'DOCTOR', active: true }])
      if (req.method === 'PUT') {
        const body = (await req.json()) as { authorization?: string; area?: string; clientId?: string }
        puts.push({ path, body })
        if (body.clientId && !fail) order.clientId = body.clientId
        if (fail) return json(fail.status, { status: fail.status, code: fail.code, message: fail.message })
        if (body.area) {
          audit.push({
            ...audit[0],
            id: 'a2',
            occurredAt: '2026-12-16T10:00:00.000Z',
            actorId: 'u1',
            actorName: 'Camila',
            action: 'ORDER_AREA_CHANGED',
            before: { area: order.area },
            after: { area: body.area },
          })
          order.area = body.area
        }
        const p = order.procedures.find((x) => path.includes(`/procedures/${x.id}/`))
        if (p && body.authorization) p.authorization = body.authorization
        return json(200, order)
      }
      if (path === '/api/orders/o1/documents')
        return json(200, [{ id: 'd1', kind: 'WORK_ORDER', name: '00027.pdf', size: 2048, status: 'LINKED', uploadedAt: '2026-12-15T14:00:00.000Z' }])
      if (path === '/api/order-documents/d1/file') return json(404, { status: 404, code: 'DOCUMENT_NOT_FOUND', message: 'El archivo ya no está.' })
      if (path.endsWith('/verification-status'))
        return json(200, {
          status: 'PENDING',
          lines: [],
          progress: { requested: 0, valid: 0, physical: 0, verifiedLines: 0, totalLines: 0, percent: 0 },
        })
      if (path.endsWith('/verifications') || path === '/api/discs' || path === '/api/users') return json(200, [])
      if (path === '/api/audit') {
        const id = new URL(req.url).searchParams.get('entityId')
        const items = audit.filter((e) => e.entityId === id)
        return json(200, { items, total: items.length })
      }
      if (path === '/api/orders/o1/invoices') return json(200, [])
      if (path === '/api/orders/o1/brief') return json(200, { observations: null, files: [] })
      if (path === '/api/orders/o1/request') return json(200, { observations: null, paymentMethod: null, patient: null, consent: null })
      if (path === '/api/orders/o1/payments' || path === '/api/orders/o1/client-receipts') return json(200, [])
      if (path === '/api/orders/o1') return json(200, order)
      if (path === '/api/orders/zz') return json(404, { status: 404, code: 'ORDER_NOT_FOUND', message: 'La orden no existe.' })
      return json(200, { items: [order], total: 1 })
    }),
  )
  return puts
}

afterEach(() => vi.unstubAllGlobals())

describe('OrderDetailFromApi', () => {
  it('abre con la información: datos y precio, y arriba el resumen', async () => {
    server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    expect(screen.getByText('Cargando la orden…')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Orden 00027' })).toBeInTheDocument()
    expect(screen.getByText('1 pieza(s) en cotización')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Pagos de la orden' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Precio de la orden' })).toBeInTheDocument()
    expect(screen.getByText('Cotización pendiente')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Procedimientos' }))
    expect(within(screen.getByRole('group', { name: 'Puente' })).getByText('Dientes 11,21 · color A2')).toBeInTheDocument()
    expect(screen.getByLabelText('Autorización de Carilla')).toHaveValue('PENDING_QUOTE')
  })

  it('una pestaña que no existe abre la información', async () => {
    server()
    renderWithQueries(<OrderDetailFromApi id="o1" tab="nada" />)
    expect(await screen.findByRole('region', { name: 'Precio de la orden' })).toBeInTheDocument()
  })

  it('«Verificar fresados» lleva a su pantalla', async () => {
    server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Verificar fresados' }))
    expect(location.hash).toBe('#/ordenes/o1/verificar')
  })

  it('los documentos de la orden se ven y se descargan', async () => {
    server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" tab="documentos" />)
    expect(await screen.findByText('00027.pdf')).toBeInTheDocument()
    expect(screen.getByText(/Orden de trabajo · 2 KB/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Descargar 00027.pdf' }))
    expect(await screen.findByText('El archivo ya no está.')).toBeInTheDocument()
  })

  it('rechazar un procedimiento lo guarda y saca sus piezas del conteo', async () => {
    const puts = server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" tab="procedimientos" />)
    await user.selectOptions((await screen.findAllByLabelText('Autorización de Puente'))[0], 'REJECTED')
    expect(await screen.findByText('1 pieza(s) en cotización · 3 rechazada(s)')).toBeInTheDocument()
    expect(puts).toEqual([{ path: '/api/orders/o1/procedures/p1/authorization', body: { authorization: 'REJECTED' } }])
  })

  it('un trabajo por cotizar no ofrece «Autorizado»: se autoriza con la respuesta de su cotización', async () => {
    server()
    renderWithQueries(<OrderDetailFromApi id="o1" tab="procedimientos" />)
    const options = (select: HTMLElement) =>
      within(select)
        .getAllByRole('option')
        .map((x) => x.textContent)
    expect(options((await screen.findAllByLabelText('Autorización de Carilla'))[0])).toEqual(['Pendiente de cotización', 'Rechazado'])
    expect(options(screen.getAllByLabelText('Autorización de Puente')[0])).toContain('Autorizado')
  })

  it('si el servidor rechaza el cambio, lo dice', async () => {
    server({ status: 403, code: 'FORBIDDEN', message: 'Sin permiso' })
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" tab="procedimientos" />)
    await user.selectOptions((await screen.findAllByLabelText('Autorización de Puente'))[0], 'REJECTED')
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument()
  })

  it('cambiar el área pide confirmación y se puede cancelar', async () => {
    const puts = server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Cambiar a clínica' }))
    let dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cambiar a clínica' }))
    dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/Los reportes contarán sus piezas en el área nueva/)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cambiar a clínica' }))
    expect(await screen.findByRole('button', { name: 'Cambiar a laboratorio' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(puts).toEqual([{ path: '/api/orders/o1/area', body: { area: 'CLINIC' } }])
  })

  it('el historial de la orden muestra el cambio de área: antes, después, quién y cuándo', async () => {
    server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" tab="historial" />)
    await screen.findByRole('region', { name: 'Historial de la orden' })
    const history = () => screen.getByRole('region', { name: 'Historial de la orden' })
    expect(await within(history()).findByText('Orden creada')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Cambiar a clínica' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cambiar a clínica' }))
    expect(await within(history()).findByText('Área de la orden cambiada')).toBeInTheDocument()
    expect(within(history()).getByText('Camila')).toBeInTheDocument()
    expect(within(history()).getByText('Laboratorio')).toBeInTheDocument()
    expect(within(history()).getByText('Clínica')).toBeInTheDocument()
  })

  it('un error al cambiar el área se ve en el diálogo', async () => {
    server({ status: 422, code: 'AREA_UNCHANGED', message: 'La orden ya está en esa área.' })
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Cambiar a clínica' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cambiar a clínica' }))
    expect(await within(screen.getByRole('dialog')).findByText('La orden ya está en esa área.')).toBeInTheDocument()
  })

  it('una orden por revisar lo avisa, y un trabajo entregado se devuelve a producción con motivo', async () => {
    const puts = server(undefined, {
      stage: 'REVIEW',
      procedures: [
        { procedureId: 'p1', delivered: true, withDisc: 0 },
        { procedureId: 'p2', delivered: false, withDisc: 0 },
      ],
    })
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    expect(await screen.findByText('Por revisar:')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Devolver a producción: Carilla' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Devolver a producción: Puente' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Motivo'), 'Se entregó por error')
    await user.click(within(dialog).getByRole('button', { name: 'Reabrir orden' }))
    await waitFor(() =>
      expect(puts.at(-1)).toEqual({
        path: '/api/production/orders/o1/procedures/p1/state',
        body: { state: 'READY', reason: 'Se entregó por error' },
      }),
    )
  })

  it('una orden pendiente no muestra el aviso', async () => {
    server()
    renderWithQueries(<OrderDetailFromApi id="o1" />)
    await screen.findByText('Orden 00027')
    expect(screen.queryByText('Por revisar:')).not.toBeInTheDocument()
  })

  it('une con su cliente una orden que solo trae el nombre, y desde ahí se abre su ficha', async () => {
    const puts = server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Unir con un cliente' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('La orden 00027 dice «Consultorio Demo».')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Guardar' })).toBeDisabled()
    await user.type(within(dialog).getByLabelText('Cliente'), 'demo')
    await user.click(await within(dialog).findByRole('option', { name: /Dra. Demo/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(puts.at(-1)).toEqual({ path: '/api/orders/o1/client', body: { clientId: 'c1' } })
    await user.click(await screen.findByRole('button', { name: 'Consultorio Demo' }))
    expect(window.location.hash).toBe('#/clientes/c1')
  })

  it('recepción ve la orden y puede avisar o cancelar, sin las decisiones de Camila', async () => {
    server(undefined, { stage: 'REVIEW', procedures: [{ procedureId: 'p1', delivered: true, withDisc: 0 }] })
    const { user } = renderWithQueries(
      <SessionContext.Provider value={{ id: 'u3', name: 'Leidy', email: 'l@lab.test', role: 'RECEPTION' }}>
        <OrderDetailFromApi id="o1" />
      </SessionContext.Provider>,
    )
    expect(await screen.findByRole('button', { name: 'Falta información' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancelar orden' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cambiar a/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Devolver a producción/ })).not.toBeInTheDocument()
    for (const tab of ['Verificación', 'Documentos', 'Discrepancias', 'Reprocesos', 'Historial', 'Verificar fresados'])
      expect(screen.queryByRole('button', { name: tab })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Procedimientos' }))
    expect(screen.queryByRole('combobox', { name: /Autorización de/ })).not.toBeInTheDocument()
    expect(screen.getAllByText('Autorizado').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Verificar|reproceso/ })).not.toBeInTheDocument()
  })

  it('dice quién hace la orden', async () => {
    server()
    renderWithQueries(<OrderDetailFromApi id="o1" />)
    await vi.waitFor(() => expect(screen.getByRole('combobox', { name: 'Técnico de la orden 00027' })).toHaveValue('t1'))
  })

  it('una orden que no existe lo dice', async () => {
    server()
    renderWithQueries(<OrderDetailFromApi id="zz" />)
    expect(await screen.findByText('La orden no existe.')).toBeInTheDocument()
  })

  it('desde la lista, tocar una orden abre su ficha', async () => {
    server()
    const { user } = renderWithQueries(<OrdersFromApi />)
    await user.click((await screen.findAllByText('00027'))[0])
    expect(location.hash).toContain('/ordenes/o1')
  })
})

describe('OrderDetailFromApi — estados de la orden', () => {
  it('Camila marca qué falta: se ve el aviso y lo puede quitar', async () => {
    const puts = server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Falta información' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Qué falta'), 'falta el STL del 22')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText('falta el STL del 22')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Quitar aviso' }))
    await waitFor(() => expect(screen.queryByText('falta el STL del 22')).not.toBeInTheDocument())
    expect(puts).toEqual([
      { method: 'PUT', path: '/api/orders/o1/missing-info', body: { note: 'falta el STL del 22' } },
      { method: 'DELETE', path: '/api/orders/o1/missing-info', body: null },
    ])
  })

  // El tablero guarda sus datos 30 s: sin pedirlo de nuevo, las tarjetas mostrarían la orden como estaba antes.
  it('marcar y quitar el aviso vuelven a pedir el tablero', async () => {
    server()
    const { user, client } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    const boardRefreshes = () => invalidate.mock.calls.filter(([filters]) => filters?.queryKey?.[0] === 'production').length
    await user.click(await screen.findByRole('button', { name: 'Falta información' }))
    await user.type(screen.getByLabelText('Qué falta'), 'falta el STL')
    await user.click(screen.getByRole('button', { name: 'Guardar' }))
    await user.click(await screen.findByRole('button', { name: 'Quitar aviso' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Quitar aviso' })).not.toBeInTheDocument())
    expect(boardRefreshes()).toBe(2)
  })

  it('un texto muy corto no se envía', async () => {
    const puts = server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Falta información' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Qué falta'), 'x')
    await user.click(within(dialog).getByRole('button', { name: 'Guardar' }))
    expect(within(dialog).getByText('Escribe de 3 a 200 caracteres.')).toBeInTheDocument()
    expect(puts).toEqual([])
  })

  it('cancelar pide motivo; la orden queda cancelada y se puede reabrir con motivo', async () => {
    const puts = server()
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Cancelar orden' }))
    let dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText(/sus trabajos salen del tablero/)).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Motivo'), 'El doctor desistió')
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar orden' }))
    expect(await screen.findByText(/Orden cancelada/)).toBeInTheDocument()
    expect(screen.getByText('El doctor desistió')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Falta información' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reabrir orden' }))
    dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Motivo'), 'Fue un error')
    await user.click(within(dialog).getByRole('button', { name: 'Reabrir orden' }))
    await waitFor(() => expect(screen.queryByText(/Orden cancelada/)).not.toBeInTheDocument())
    expect(puts).toEqual([
      { method: 'POST', path: '/api/production/orders/o1/cancel', body: { reason: 'El doctor desistió' } },
      { method: 'POST', path: '/api/orders/o1/reopen', body: { note: 'Fue un error' } },
    ])
  })

  it('si ya hay algo entregado, el servidor no deja cancelar y el diálogo lo dice', async () => {
    server({ status: 422, code: 'ORDER_HAS_DELIVERIES', message: 'La orden ya tiene trabajos entregados: rechaza los pendientes en lugar de cancelarla.' })
    const { user } = renderWithQueries(<OrderDetailFromApi id="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Cancelar orden' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText('Motivo'), 'El doctor desistió')
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar orden' }))
    expect(await within(dialog).findByText(/rechaza los pendientes/)).toBeInTheDocument()
  })
})
