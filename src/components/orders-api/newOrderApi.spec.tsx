import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { NewOrderFromApi } from '.'

const toast = vi.fn()
const go = vi.fn()
vi.mock('../../store/store', async (original) => ({
  ...(await original<typeof import('../../store/store')>()),
  useApp: () => ({ toast }),
  go: (to: string) => go(to),
}))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** Servidor simulado: rechaza el número 00026 por repetido y crea cualquier otro; guarda la última petición. */
function server() {
  const sent: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      if (req.method === 'GET') return json(200, [{ id: 'c1', name: 'Dra. Demo', type: 'DOCTOR', active: true }])
      const body = await req.json()
      sent.push(body)
      if (body.number === '26') return json(409, { status: 409, code: 'ORDER_NUMBER_TAKEN', message: 'Ya existe una orden con ese número.' })
      return json(201, { id: 'o9', number: body.number.padStart(5, '0') })
    }),
  )
  return sent
}

afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
  go.mockReset()
})

describe('NewOrderFromApi', () => {
  it('valida antes de enviar: el área no tiene valor por defecto', async () => {
    const sent = server()
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Crear orden' }))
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

  it('quita un procedimiento, pero siempre deja uno', async () => {
    server()
    const { user } = renderWithQueries(<NewOrderFromApi onClose={() => {}} />)
    expect(screen.queryByRole('button', { name: 'Quitar procedimiento 1' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Agregar procedimiento' }))
    await user.click(screen.getByRole('button', { name: 'Quitar procedimiento 2' }))
    expect(screen.queryByLabelText('Procedimiento 2')).not.toBeInTheDocument()
  })
})
