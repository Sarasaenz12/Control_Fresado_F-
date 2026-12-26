import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { DiscDetailFromApi, DiscListFromApi, HistoricalDiscModal } from '.'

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
    const a2 = await screen.findByRole('button', { name: /98×18 A2.*Zirconio · Aidite · ST.*3 discos.*2 con número · 1 por numerar/ })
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
    historical: null,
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
    const life = within(await screen.findByRole('list', { name: 'Ciclo de vida' }))
    expect(life.getByText('Proveedor Demo')).toBeInTheDocument()
    expect(life.getByText('En uso')).toBeInTheDocument()
    expect(screen.getByText('En bodega: 1 día')).toBeInTheDocument()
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

  it('muestra las características de su referencia', async () => {
    server({
      'GET /api/discs/d1': disc('d1', '#228', 'IN_USE'),
      'GET /api/discs/d1/history': history,
      'GET /api/discs/d1/milling': { verifications: [], reprocesses: [] },
      'GET /api/inventory/references/r1': {
        id: 'r1',
        name: '98×18 A2',
        material: 'Zirconio',
        brand: 'Aidite',
        discType: 'ST',
        color: 'A2',
        diameter: 98,
        height: 18,
        code: 'Z-1',
      },
    })
    renderWithQueries(<DiscDetailFromApi id="d1" />)
    const specs = (await screen.findByText('Material')).closest('dl')!
    expect([...specs.querySelectorAll('dd')].map((x) => x.textContent)).toEqual(['Zirconio', 'Aidite', 'ST', 'A2', '98 mm', '18 mm', 'Z-1'])
  })

  it('un disco histórico dice lo que se conoce y lo que no', async () => {
    server({
      'GET /api/discs/d3': disc('d3', '#160', 'RETIRED'),
      'GET /api/discs/d3/history': {
        intake: null,
        historical: { area: 'CLINIC', deliveredOn: '2026-10-01', endedOn: null, notes: 'Estaba en la fresadora' },
        uses: [],
      },
      'GET /api/discs/d3/milling': { verifications: [], reprocesses: [] },
    })
    renderWithQueries(<DiscDetailFromApi id="d3" />)
    expect(await screen.findByText('Se usó antes de Vantia')).toBeInTheDocument()
    const about = (label: string) => screen.getAllByText(label).find((e) => e.tagName === 'DT')?.nextElementSibling?.textContent
    expect(about('Compra')).toBe('No documentada')
    expect(about('Área')).toBe('Clínica')
    expect(about('Entrega')).toMatch(/2026/)
    expect(about('Fecha final')).toBe('No se conoce')
    expect(about('Observaciones')).toBe('Estaba en la fresadora')
  })

  it('un disco que no existe muestra el error', async () => {
    server({})
    renderWithQueries(<DiscDetailFromApi id="nope" />)
    expect(await screen.findByText('No existe.')).toBeInTheDocument()
  })
})

describe('HistoricalDiscModal', () => {
  const zr = { id: 'r1', name: '98×18 A2', material: 'Zirconio', brand: 'Aidite', discType: 'ST' }

  it('pide lo que falta y registra el disco sin inventar fechas', async () => {
    const fetchMock = server({ 'GET /api/inventory/references': [zr], 'POST /api/discs/historical': disc('d9', '#160', 'RETIRED') })
    const onClose = vi.fn()
    const { user } = renderWithQueries(<HistoricalDiscModal onClose={onClose} />)
    const save = screen.getByRole('button', { name: 'Registrar disco' })
    await user.click(save)
    expect(screen.getByText('Escribe el número o el código que tiene el disco.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([r]) => r.method === 'POST')).toBe(false)

    let sent: unknown
    const answer = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation(async (req) => {
      if (req.method === 'POST') sent = await req.clone().json()
      return answer(req)
    })
    await user.type(screen.getByLabelText('Número o código'), '160')
    await screen.findByRole('option', { name: '98×18 A2 · Zirconio · Aidite · ST' })
    await user.selectOptions(screen.getByLabelText('Referencia'), 'r1')
    await user.selectOptions(screen.getByLabelText('Área'), 'LAB')
    expect(screen.queryByLabelText('Fecha final, si se conoce')).toBeNull()
    await user.selectOptions(screen.getByLabelText('Estado'), 'RETIRED')
    expect(screen.getByLabelText('Fecha final, si se conoce')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Observaciones'), 'Sin factura')
    await user.click(save)
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent).toEqual({
      number: { series: 'NUMERIC', sequence: 160 },
      code: null,
      referenceId: 'r1',
      area: 'LAB',
      status: 'RETIRED',
      deliveredOn: null,
      endedOn: null,
      notes: 'Sin factura',
    })
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Disco #160 registrado' }))
    expect(location.hash).toContain('/discos/d9')
  })

  it('si el número ya existe muestra el motivo y no cierra', async () => {
    server({
      'GET /api/inventory/references': [zr],
      'POST /api/discs/historical': json(409, { status: 409, code: 'NUMBER_TAKEN', message: 'Ese número ya es de otro disco.' }),
    })
    const onClose = vi.fn()
    const { user } = renderWithQueries(<HistoricalDiscModal onClose={onClose} />)
    await user.type(screen.getByLabelText('Número o código'), '160')
    await screen.findByRole('option', { name: /Aidite/ })
    await user.selectOptions(screen.getByLabelText('Referencia'), 'r1')
    await user.selectOptions(screen.getByLabelText('Área'), 'CLINIC')
    await user.click(screen.getByRole('button', { name: 'Registrar disco' }))
    expect(await screen.findByText('Ese número ya es de otro disco.')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('una referencia que no está se crea ahí mismo y queda elegida', async () => {
    const options = (id: string, name: string) => [{ id, name, active: true }]
    const routes: Record<string, unknown> = {
      'GET /api/inventory/references': [],
      'GET /api/inventory/catalogs/materials': options('m', 'Zirconio'),
      'GET /api/inventory/catalogs/brands': options('b', 'Aidite'),
      'GET /api/inventory/catalogs/disc-types': options('t', 'ST'),
      'GET /api/inventory/catalogs/colors': options('c', 'A2'),
      'POST /api/inventory/references': zr,
    }
    const fetchMock = server(routes)
    const answer = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation(async (req) => {
      const res = await answer(req)
      if (req.method === 'POST') routes['GET /api/inventory/references'] = [zr]
      return res
    })
    const { user } = renderWithQueries(<HistoricalDiscModal onClose={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'No está: crear la referencia' }))
    for (const [label, id] of [
      ['Material', 'm'],
      ['Marca', 'b'],
      ['Tipo de disco', 't'],
      ['Color', 'c'],
    ]) {
      await vi.waitFor(() => expect(within(screen.getByLabelText(label)).getAllByRole('option').length).toBeGreaterThan(1))
      await user.selectOptions(screen.getByLabelText(label), id)
    }
    const dialog = within(screen.getAllByRole('dialog').at(-1)!)
    const fill = async (name: RegExp, value: string) => {
      const input = dialog.getByLabelText(name)
      await user.clear(input)
      await user.type(input, value)
    }
    await fill(/Diámetro/, '98')
    await fill(/Altura/, '18')
    await user.click(dialog.getByRole('button', { name: 'Guardar' }))
    await vi.waitFor(() => expect(screen.getByLabelText('Referencia')).toHaveValue('r1'))
  })
})
