import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { DiscDetailFromApi, DiscListFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const disc = (id: string, number: string | null, status: string, over: object = {}) => ({
  id,
  number,
  status,
  historicalCode: null,
  referenceId: 'r1',
  reference: '98×18 A2',
  ...over,
})
const milling = (id: string, kind: 'v' | 'r', pieces: number, over: object = {}) => ({
  id,
  orderId: `o-${id}`,
  procedureId: 'p1',
  discId: 'd1',
  pieces,
  ...(kind === 'v' ? { verifiedAt: '2026-12-19T15:00:00.000Z' } : { createdAt: '2026-12-19T16:00:00.000Z', reason: 'Se fracturó' }),
  revertedAt: null,
  revertReason: null,
  orderNumber: `000${id}`,
  client: 'Clínica Demo',
  area: 'LAB',
  workType: 'Corona',
  ...over,
})

/** Servidor simulado: `ruta → cuerpo` (o una respuesta ya hecha); lo demás responde 404. */
function server(routes: Record<string, unknown>) {
  const fetchMock = vi.fn(async (req: Request) => {
    const key = `${req.method} ${new URL(req.url).pathname}`
    const body = routes[key]
    if (body === undefined) return json(404, { status: 404, code: 'NOT_FOUND', message: 'No existe.' })
    return body instanceof Response ? body : json(200, body)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  toast.mockReset()
})

describe('DiscListFromApi', () => {
  const reference = (id: string, name: string) => ({ id, name, material: 'Zirconio', brand: 'Aidite', discType: 'ST' })

  it('cada referencia se abre y muestra sus discos; el disco lleva a su ficha', async () => {
    server({
      'GET /api/discs': [
        disc('a', '#230', 'IN_USE'),
        disc('b', '#228', 'RETIRED', { historicalCode: 'ZR-00175' }),
        disc('c', null, 'AVAILABLE'),
        disc('d', '#300', 'IN_USE', { referenceId: 'r2', reference: '98×20 B1' }),
      ],
      'GET /api/inventory/references': [reference('r1', '98×18 A2'), reference('r2', '98×20 B1'), reference('r3', '98×25 C1')],
    })
    const { user } = renderWithQueries(<DiscListFromApi />)
    expect(screen.getByText('Cargando discos…')).toBeInTheDocument()
    const a2 = await screen.findByRole('button', { name: /98×18 A2.*Zirconio · Aidite · ST.*2 discos.*1 sin número/ })
    expect(screen.queryByText('#230')).not.toBeInTheDocument()
    await user.click(a2)
    const inside = within(screen.getByRole('list', { name: 'Discos de 98×18 A2' }))
    expect(inside.getAllByRole('link').map((l) => l.textContent)).toEqual(['#228antes ZR-00175Retirado', '#230En uso'])
    expect(inside.getByRole('link', { name: /#230/ })).toHaveAttribute('href', '#/discos/a')
    await user.click(screen.getByRole('button', { name: /98×25 C1/ }))
    expect(screen.getByText(/Aún no tiene discos numerados/)).toBeInTheDocument()
  })

  it('al buscar o filtrar por estado, lo que coincide sale abierto', async () => {
    server({ 'GET /api/discs': [disc('a', '#230', 'IN_USE'), disc('b', '#228', 'RETIRED')], 'GET /api/inventory/references': [reference('r1', '98×18 A2')] })
    const { user } = renderWithQueries(<DiscListFromApi />)
    await user.type(await screen.findByPlaceholderText(/Número/), '228')
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('link', { name: /#228/ })).toBeInTheDocument()
    await user.clear(screen.getByPlaceholderText(/Número/))
    await user.click(screen.getByRole('button', { name: 'En uso 1' }))
    expect(screen.getByRole('link', { name: /#230/ })).toBeInTheDocument()
    await user.type(screen.getByPlaceholderText(/Número/), 'zzz')
    expect(screen.getByText('Ningún disco coincide')).toBeInTheDocument()
  })

  it('sin referencias lo dice', async () => {
    server({ 'GET /api/discs': [], 'GET /api/inventory/references': [] })
    renderWithQueries(<DiscListFromApi />)
    expect(await screen.findByText('Aún no hay referencias')).toBeInTheDocument()
  })
})

describe('DiscDetailFromApi', () => {
  const history = {
    intake: { id: 'i1', supplier: 'Proveedor Demo', invoiceNumber: 'FV-10', date: '2026-12-01' },
    uses: [
      { deliveredAt: '2026-12-15T14:00:00.000Z', recipient: 'Edgar', deliveredBy: 'Camila', endedOn: null, outcome: null, returnedBy: null },
      {
        deliveredAt: '2026-12-02T14:00:00.000Z',
        recipient: 'Edgar',
        deliveredBy: 'Camila',
        endedOn: '2026-12-10',
        outcome: 'REUSABLE',
        returnedBy: 'Camila',
      },
    ],
  }

  it('muestra el disco, su ingreso, sus entregas y sus fresados; lo revertido no suma', async () => {
    // Solo se fija la fecha (no los temporizadores): la duración del uso en curso se cuenta hasta hoy.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-21T12:00:00'))
    server({
      'GET /api/discs/d1': disc('d1', '#228', 'IN_USE', { historicalCode: 'ZR-00175' }),
      'GET /api/discs/d1/history': history,
      'GET /api/discs/d1/milling': {
        verifications: [milling('1', 'v', 2), milling('2', 'v', 3, { revertedAt: '2026-12-19T17:00:00.000Z', revertReason: 'Disco equivocado' })],
        reprocesses: [milling('3', 'r', 1)],
      },
    })
    const { user } = renderWithQueries(<DiscDetailFromApi id="d1" />)
    expect(await screen.findByRole('heading', { name: /#228/ })).toBeInTheDocument()
    expect(screen.getByText(/código histórico ZR-00175/)).toBeInTheDocument()
    expect(await screen.findByText('Proveedor Demo')).toBeInTheDocument()
    expect(screen.getByText('FV-10')).toBeInTheDocument()
    expect(screen.getByText('Sigue en uso')).toBeInTheDocument()
    expect(screen.getByText(/Devuelto el .* · Reutilizable · registró Camila/)).toBeInTheDocument()
    // Cada periodo de uso numerado desde el primero, con su duración, y el total.
    expect(screen.getByText('Periodos de uso')).toBeInTheDocument()
    expect(screen.getByText('2 usos · 14 días en uso')).toBeInTheDocument()
    expect(screen.getByText('Uso 2 de 2 · lleva 6 días')).toBeInTheDocument()
    expect(screen.getByText('Uso 1 de 2 · 8 días')).toBeInTheDocument()
    vi.useRealTimers()
    expect((await screen.findAllByText(/Revertido: Disco equivocado/)).length).toBeGreaterThan(0)
    const stat = (label: string) => screen.getByText(label).nextElementSibling?.textContent
    expect(stat('Fresados vigentes')).toBe('1')
    expect(stat('Piezas válidas')).toBe('2')
    expect(stat('Piezas rehechas')).toBe('1')
    await user.click(screen.getAllByText('0003')[0])
    expect(location.hash).toContain('/ordenes/o-3')
  })

  it('registra la devolución de un disco en uso desde su ficha', async () => {
    const fetchMock = server({
      'GET /api/discs/d1': disc('d1', '#228', 'IN_USE'),
      'GET /api/discs/d1/history': history,
      'GET /api/discs/d1/milling': { verifications: [], reprocesses: [] },
      'POST /api/discs/d1/return': { discId: 'd1', number: '#228', status: 'RETIRED', outcome: 'EXHAUSTED', endDate: '2026-12-19' },
    })
    const { user } = renderWithQueries(<DiscDetailFromApi id="d1" />)
    expect(await screen.findByText('Este disco aún no tiene fresados')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Registrar devolución' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByText(/Agotado/))
    await user.click(within(dialog).getByRole('button', { name: /Registrar/ }))
    await vi.waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Devolución registrada' })))
    expect(fetchMock.mock.calls.some(([r]) => (r as Request).method === 'POST')).toBe(true)
  })

  it('un disco sin entregas lo dice y, si no está en uso, no ofrece devolución', async () => {
    server({
      'GET /api/discs/d2': disc('d2', '#231', 'AVAILABLE'),
      'GET /api/discs/d2/history': { ...history, uses: [] },
      'GET /api/discs/d2/milling': { verifications: [], reprocesses: [] },
    })
    renderWithQueries(<DiscDetailFromApi id="d2" />)
    expect(await screen.findByText('Aún no se ha entregado')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Registrar devolución' })).toBeNull()
  })

  it('un disco que no existe muestra el error', async () => {
    server({})
    renderWithQueries(<DiscDetailFromApi id="nope" />)
    expect(await screen.findByText('No existe.')).toBeInTheDocument()
  })
})
