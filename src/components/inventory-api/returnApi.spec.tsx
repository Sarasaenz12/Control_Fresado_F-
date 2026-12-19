import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { DiscsFromApi, KpisFromApi, ReturnFormApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const inUse = [
  { id: 'd2', number: '#229', status: 'IN_USE', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' },
  { id: 'd1', number: '#228', status: 'IN_USE', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' },
  { id: 'd3', number: 'PM10', status: 'IN_USE', historicalCode: 'ZR-00175', referenceId: 'r2', reference: '98×14 A3' },
]

function server(onReturn: (body: unknown) => Response = (b) => json(201, { discId: 'd1', number: '#228', status: 'RETIRED', ...(b as object) })) {
  const writes: { path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (req.method === 'POST') {
        const body = await req.json()
        writes.push({ path, body })
        return onReturn(body)
      }
      if (path === '/api/discs') return json(200, inUse)
      return json(404, { status: 404, code: 'NOT_FOUND', message: 'No existe.' })
    }),
  )
  return writes
}

afterEach(() => vi.unstubAllGlobals())

describe('DiscsFromApi', () => {
  it('lista los discos en uso y abre la devolución de uno', async () => {
    server()
    const onReturn = vi.fn()
    const { user } = renderWithQueries(<DiscsFromApi status="IN_USE" q="" onReturn={onReturn} />)
    expect(screen.getByText('Cargando discos en utilización…')).toBeInTheDocument()
    expect(await screen.findByText('3 disco(s) en utilización')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Registrar devolución del disco #228' })[0])
    expect(onReturn).toHaveBeenCalledWith(expect.objectContaining({ id: 'd1' }))
  })

  it('filtra por número, código histórico o referencia', async () => {
    server()
    renderWithQueries(<DiscsFromApi status="IN_USE" q="pm" onReturn={vi.fn()} />)
    expect(await screen.findByText('1 disco(s) en utilización')).toBeInTheDocument()
  })

  it('sin discos en uso muestra el estado vacío', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(200, [])),
    )
    renderWithQueries(<DiscsFromApi status="IN_USE" q="" onReturn={vi.fn()} />)
    expect(await screen.findByText('Ningún disco en utilización')).toBeInTheDocument()
  })
})

describe('DiscsFromApi retirados', () => {
  it('pide los retirados y no ofrece devolución', async () => {
    const urls: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn(async (req: Request) => {
        urls.push(req.url)
        return json(200, [{ id: 'd7', number: '#100', status: 'RETIRED', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' }])
      }),
    )
    renderWithQueries(<DiscsFromApi status="RETIRED" q="" />)
    expect(screen.getByText('Cargando discos retirados…')).toBeInTheDocument()
    expect(await screen.findByText('1 disco(s) retirados')).toBeInTheDocument()
    expect(new URL(urls[0]).searchParams.get('status')).toBe('RETIRED')
    expect(screen.queryByRole('button', { name: /Registrar devolución/ })).not.toBeInTheDocument()
  })
})

describe('KpisFromApi', () => {
  it('muestra «—» mientras carga y luego las cifras de las existencias; cada KPI abre su vista', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        json(200, [
          { referenceId: 'r1', name: 'a', material: 'Z', brand: 'X', discType: 'M', available: 3, inUse: 2, retired: 1, minStock: null, lowStock: false },
          { referenceId: 'r2', name: 'b', material: 'Z', brand: 'X', discType: 'M', available: 0, inUse: 1, retired: 4, minStock: 1, lowStock: true },
        ]),
      ),
    )
    const onOpen = vi.fn()
    const { user } = renderWithQueries(<KpisFromApi active="uso" onOpen={onOpen} />)
    expect(screen.getAllByText('—').length).toBe(4)
    expect(await screen.findByText('1 agotada(s) · 0 stock bajo')).toBeInTheDocument()
    const value = (label: string) => screen.getByText(label).parentElement?.parentElement?.textContent
    expect(value('Disponibles')).toContain('3')
    expect(value('En utilización')).toContain('3')
    expect(value('Retirados')).toContain('5')
    await user.click(screen.getByText('Retirados'))
    expect(onOpen).toHaveBeenCalledWith('retirados')
  })
})

describe('ReturnFormApi', () => {
  it('cerrado no muestra nada', () => {
    server()
    renderWithQueries(<ReturnFormApi open={false} onClose={vi.fn()} onDone={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('desde su fila: exige el resultado y registra el disco como agotado', async () => {
    const writes = server()
    const onDone = vi.fn()
    const { user } = renderWithQueries(<ReturnFormApi open disc={inUse[1] as never} onClose={vi.fn()} onDone={onDone} />)
    expect(screen.getByText('Disco #228')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cambiar' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Registrar devolución' }))
    expect(screen.getByText('Elige si el disco se retira o vuelve a existencias.')).toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: /Agotado, retirar/ }))
    await user.click(screen.getByRole('button', { name: 'Registrar devolución' }))
    await vi.waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(writes).toEqual([{ path: '/api/discs/d1/return', body: { endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), outcome: 'EXHAUSTED' } }])
  })

  it('sin disco: lo busca entre los que están en uso, se puede cambiar y muestra el error del servidor', async () => {
    const writes = server(() => json(422, { status: 422, code: 'END_DATE_BEFORE_DELIVERY', message: 'La fecha final no puede ser anterior a la entrega.' }))
    const { user } = renderWithQueries(<ReturnFormApi open onClose={vi.fn()} onDone={vi.fn()} />)
    await user.type(await screen.findByLabelText('Buscar disco'), 'zzz')
    expect(screen.getByText('Ningún disco en uso coincide con «zzz».')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Buscar disco'))
    await user.type(screen.getByLabelText('Buscar disco'), '229')
    await user.click(screen.getByRole('button', { name: /#229/ }))
    await user.click(screen.getByRole('button', { name: 'Cambiar' }))
    await user.click(await screen.findByRole('button', { name: /PM10/ }))
    await user.click(screen.getByRole('radio', { name: /Reutilizable/ }))
    await user.click(screen.getByRole('button', { name: 'Registrar devolución' }))
    expect(await screen.findByText('La fecha final no puede ser anterior a la entrega.')).toBeInTheDocument()
    expect(writes[0]).toMatchObject({ path: '/api/discs/d3/return', body: { outcome: 'REUSABLE' } })
  })

  it('si no cargan los discos en uso lo dice', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json(403, { status: 403, code: 'FORBIDDEN', message: 'x' })),
    )
    renderWithQueries(<ReturnFormApi open onClose={vi.fn()} onDone={vi.fn()} />)
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument()
  })
})
