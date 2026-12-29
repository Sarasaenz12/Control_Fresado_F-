import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { api } from '../../services/api'
import { ApiError } from '../../services/api/errors'
import { NewOrderFromApi } from '.'

const toast = vi.fn()
const go = vi.fn()
vi.mock('../../store/store', async (original) => ({
  ...(await original<typeof import('../../store/store')>()),
  useApp: () => ({ toast }),
  go: (to: string) => go(to),
}))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

const CLIENTS = [
  { id: 'c1', name: 'Dra. Demo', type: 'DOCTOR', active: true },
  { id: 'c2', name: 'Técnico Demo', type: 'DENTAL_TECHNICIAN', active: true },
]
const COLORS = [
  { id: 'k1', name: 'A2', active: true },
  { id: 'k2', name: 'A1', active: true },
  { id: 'k3', name: 'A9 viejo', active: false },
]
const PRODUCTS = [
  {
    id: 'p1',
    category: 'CROWN',
    material: 'Zirconia',
    aestheticLevel: 3,
    hasPhoto: false,
    versions: {
      DOCTOR: { name: 'Corona Zirconio', active: true, price: 100000 },
      DENTAL_TECHNICIAN: { name: 'Corona base* Zirconio', active: true },
      PUBLIC: null,
    },
  },
]

/** Servidor simulado: rechaza el número 00026 por repetido y crea cualquier otro; guarda la última petición. */
function server() {
  const sent: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const { pathname } = new URL(req.url)
      if (req.method === 'GET') return json(200, pathname.endsWith('/colors') ? COLORS : pathname.endsWith('/products') ? PRODUCTS : CLIENTS)
      const body = await req.json()
      sent.push(body)
      if (body.number === '26') return json(409, { status: 409, code: 'ORDER_NUMBER_TAKEN', message: 'Ya existe una orden con ese número.' })
      return json(201, { id: 'o9', number: body.number?.padStart(5, '0') })
    }),
  )
  return sent
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  toast.mockReset()
  go.mockReset()
})

describe('NewOrderFromApi', () => {
  /** Llena lo obligatorio. */
  const fill = async (user: ReturnType<typeof renderWithQueries>['user']) => {
    await user.type(screen.getByLabelText('Número de orden'), '27')
    await user.type(screen.getByLabelText('Cliente'), 'demo')
    await user.click(await screen.findByRole('option', { name: /Dra. Demo/ }))
    await user.selectOptions(screen.getByLabelText('Área'), 'CLINIC')
    await user.type(screen.getByLabelText('Procedimiento 1'), 'Corona')
  }

  it('guarda el paciente y los archivos después de crear la orden; sin la autorización no la crea', async () => {
    const sent = server()
    const upload = vi.spyOn(api, 'upload').mockResolvedValue(undefined as never)
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    await fill(user)
    await user.type(screen.getByLabelText('Paciente'), 'Paciente Demo')
    await user.upload(screen.getByLabelText('Archivos'), new File(['solid'], 'demo.stl'))
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    expect(screen.getByText(/Marca la casilla/)).toBeInTheDocument()
    expect(sent).toHaveLength(0)
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/ordenes/o9'))
    expect(sent[1]).toMatchObject({ patient: { name: 'Paciente Demo' }, consent: true })
    expect(upload.mock.calls[0][1]).toBe('/api/orders/o9/files')
  })

  it('si un archivo falla, la orden queda creada y lo avisa', async () => {
    server()
    vi.spyOn(api, 'upload').mockRejectedValue(new ApiError(422, 'ORDER_FILE_DAMAGED', 'El archivo está dañado.'))
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    await fill(user)
    await user.upload(screen.getByLabelText('Archivos'), new File(['x'], 'demo.stl'))
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/ordenes/o9'))
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ tone: 'bad', body: expect.stringContaining('dañado') }))
  })

  it('valida antes de enviar: el área no tiene valor por defecto', async () => {
    const sent = server()
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    expect(scroll).toHaveBeenCalled() // el aviso queda arriba y el botón, abajo
    expect(screen.getByText('Elige laboratorio o clínica.')).toBeInTheDocument()
    expect(screen.getByText('Elige el cliente de la lista o agrégalo.')).toBeInTheDocument()
    expect(screen.getByText('Escribe el procedimiento.')).toBeInTheDocument()
    expect(sent).toHaveLength(0)
  })

  it('crea la orden con varios procedimientos, muestra el número repetido y abre la ficha creada', async () => {
    const sent = server()
    const onClose = vi.fn()
    const { user } = renderWithQueries(<NewOrderFromApi onClose={onClose} />)
    await user.type(screen.getByLabelText('Número de orden'), '26')
    await user.type(screen.getByLabelText('Cliente'), 'demo')
    await user.click(await screen.findByRole('option', { name: /Dra. Demo/ }))
    await user.selectOptions(screen.getByLabelText('Área'), 'CLINIC')
    await user.selectOptions(screen.getByLabelText('Prioridad'), 'PRIME')
    await user.type(screen.getByLabelText('Procedimiento 1'), 'Corona')
    await user.clear(screen.getByLabelText('Piezas 1'))
    await user.type(screen.getByLabelText('Piezas 1'), '2')
    await user.type(screen.getByLabelText('Dientes 1'), '22,23')
    await user.click(screen.getByRole('button', { name: 'Agregar procedimiento' }))
    await user.type(screen.getByLabelText('Procedimiento 2'), 'Puente')
    await user.clear(screen.getByLabelText('Piezas 2'))
    await user.type(screen.getByLabelText('Piezas 2'), '3')
    expect(screen.getByText('5 piezas en total')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    expect(await screen.findByText('Ya existe una orden con ese número.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Número de orden'))
    await user.type(screen.getByLabelText('Número de orden'), '27')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/ordenes/o9'))
    expect(sent.at(-1)).toEqual({
      number: '27',
      clientId: 'c1',
      area: 'CLINIC',
      priority: 'PRIME',
      procedures: [
        { workType: 'Corona', pieces: 2, teeth: '22,23' },
        { workType: 'Puente', pieces: 3 },
      ],
    })
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Orden 00027 creada' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('ofrece los procedimientos del catálogo del cliente elegido', async () => {
    const sent = server()
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    const procedure = () => screen.getByLabelText('Procedimiento 1')
    await user.click(procedure())
    expect(screen.getByText('Elige primero el cliente para ver su catálogo.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Cliente'), 'tecnico')
    await user.click(await screen.findByRole('option', { name: /Técnico Demo/ }))
    await user.type(procedure(), 'zirconio')
    expect(await screen.findByRole('option', { name: /Corona base\* Zirconio/ })).toBeInTheDocument()
    await user.keyboard('{ArrowDown}{Enter}')
    expect(procedure()).toHaveValue('Corona base* Zirconio')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Número de orden'), '28')
    await user.selectOptions(screen.getByLabelText('Área'), 'LAB')
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
    await vi.waitFor(() => expect(sent).toHaveLength(1))
    expect(sent[0]).toMatchObject({ clientId: 'c2', procedures: [{ workType: 'Corona base* Zirconio', pieces: 1 }] })
  })

  it('muestra lo que costará cada trabajo y el total, y avisa lo que se cotiza', async () => {
    server()
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    await user.type(screen.getByLabelText('Cliente'), 'demo')
    await user.click(await screen.findByRole('option', { name: /Dra. Demo/ }))
    await user.type(screen.getByLabelText('Procedimiento 1'), 'Corona Zirconio')
    await user.type(screen.getByLabelText('Dientes 1'), '11,12')
    expect(await screen.findByText('2 × $100.000 = $200.000')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Prioridad'), 'PRIME')
    const summary = within(screen.getByRole('region', { name: 'Precio de la orden' }))
    expect(summary.getByText('$260.000')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Agregar procedimiento' }))
    await user.type(screen.getByLabelText('Procedimiento 2'), 'Placa')
    expect(screen.getByText('A cotizar')).toBeInTheDocument()
    expect(summary.getByText(/1 trabajo espera cotización/)).toBeInTheDocument()
  })

  it('ofrece los colores del inventario, sin los apagados, y deja escribir otro', async () => {
    server()
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    const color = () => screen.getByLabelText('Color 1')
    await user.click(color())
    const list = await screen.findByRole('listbox', { name: 'Colores' })
    expect(
      within(list)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(expect.arrayContaining(['A1', 'A2', 'VITA A2']))
    await user.click(screen.getByRole('option', { name: 'A2' }))
    expect(color()).toHaveValue('A2')
    await user.clear(color())
    await user.type(color(), 'Gris especial')
    expect(screen.getByText('No está en la lista: se guarda como lo escribas.')).toBeInTheDocument()
    expect(color()).toHaveValue('Gris especial')
  })

  it('avisa si lo escrito no está en el catálogo, sin impedirlo', async () => {
    server()
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    await user.type(screen.getByLabelText('Cliente'), 'demo')
    await user.click(await screen.findByRole('option', { name: /Dra. Demo/ }))
    await user.type(screen.getByLabelText('Procedimiento 1'), 'Placa')
    expect(await screen.findByText('No está en el catálogo de doctores: se guarda como lo escribas.')).toBeInTheDocument()
  })

  it('quita un procedimiento, pero siempre deja uno', async () => {
    server()
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Quitar procedimiento 1' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Agregar procedimiento' }))
    await user.click(screen.getByRole('button', { name: 'Quitar procedimiento 2' }))
    expect(screen.queryByLabelText('Procedimiento 2')).not.toBeInTheDocument()
  })
})
