import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { ProductionHistoryFromApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const change = (id: string, from: string, to: string, over: object = {}) => ({
  id,
  changedAt: '2026-12-19T15:30:00.000Z',
  orderId: 'o1',
  orderNumber: '00026',
  procedureId: 'p1',
  workType: 'Corona',
  pieces: 2,
  from,
  to,
  reason: null,
  changedById: 'u2',
  changedByName: 'Edgar',
  ...over,
})

/** Servidor simulado: usuarios y el historial del día pedido; guarda cada consulta del historial. */
function server(changes: unknown[]) {
  const queries: URLSearchParams[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const url = new URL(req.url)
      if (url.pathname === '/api/users')
        return json(200, [
          { id: 'u1', name: 'Camila', email: 'c@lab.test', role: 'ADMIN', active: true },
          { id: 'u2', name: 'Edgar', email: 'e@lab.test', role: 'TECHNICIAN', active: true },
        ])
      queries.push(url.searchParams)
      return json(200, { date: url.searchParams.get('date'), userId: null, changes, byState: {}, reopened: 0 })
    }),
  )
  return queries
}

afterEach(() => vi.unstubAllGlobals())

const row = (text: string) => screen.getByText(text).closest('li') as HTMLElement

describe('ProductionHistoryFromApi', () => {
  it('muestra el resumen del día y cada cambio, marcando retrocesos y reaperturas con su motivo', async () => {
    server([
      change('a', 'READY', 'DELIVERED', { pieces: 3 }),
      change('b', 'READY', 'IN_PRODUCTION', { workType: 'Puente' }),
      change('c', 'DELIVERED', 'READY', { workType: 'Carilla', reason: 'Faltó pulir', changedByName: 'Camila' }),
    ])
    renderWithQueries(<ProductionHistoryFromApi />)
    expect(await screen.findByText('Lista → Entregada')).toBeInTheDocument()
    expect(screen.getByText('3 piezas entregadas')).toBeInTheDocument()
    expect(within(row('Lista → En producción')).getByText('Retroceso')).toBeInTheDocument()
    expect(within(row('Entregada → Lista')).getByText('Reapertura')).toBeInTheDocument()
    expect(within(row('Entregada → Lista')).getByText('Motivo: Faltó pulir')).toBeInTheDocument()
    expect(within(row('Entregada → Lista')).getByText(/Camila/)).toBeInTheDocument()
  })

  it('consulta el día elegido y la persona elegida', async () => {
    const queries = server([])
    const { user } = renderWithQueries(<ProductionHistoryFromApi />)
    expect(await screen.findByText('Sin cambios ese día')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Día'), { target: { value: '2026-12-01' } })
    await vi.waitFor(() => expect(queries.at(-1)?.get('date')).toBe('2026-12-01'))
    await user.selectOptions(await screen.findByLabelText('Persona'), 'Edgar')
    await vi.waitFor(() => expect(queries.at(-1)?.get('userId')).toBe('u2'))
  })
})
