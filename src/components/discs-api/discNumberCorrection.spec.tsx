import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { DiscDetailFromApi } from '.'

const toast = vi.fn()
vi.mock('../../store/store', async (original) => ({ ...(await original<typeof import('../../store/store')>()), useApp: () => ({ toast }) }))

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const fmt = (series: string, n: number) => (series === 'NUMERIC' ? `#${n}` : `${series}${String(n).padStart(2, '0')}`)

let number: string
let audit: object[]
let puts: { series: string; sequence: number; reason: string }[]
/** Ocupados y quemados del servidor simulado. */
const TAKEN = new Set(['#229'])
const BURNED = new Set(['#227'])

beforeEach(() => {
  number = '#228'
  audit = []
  puts = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const url = new URL(req.url)
      const path = `${req.method} ${url.pathname}`
      const q = url.searchParams
      if (path === 'GET /api/discs/d1') return json(200, { id: 'd1', number, status: 'IN_USE', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' })
      if (path === 'GET /api/discs/d1/history')
        return json(200, { intake: { id: 'i1', supplier: 'Proveedor Demo', invoiceNumber: 'FV-10', date: '2026-12-01' }, uses: [] })
      if (path === 'GET /api/discs/d1/milling') return json(200, { verifications: [], reprocesses: [] })
      if (path === 'GET /api/discs/next-number') {
        const s = q.get('series')!
        const n = s === 'NUMERIC' ? 230 : s === 'PM' ? 10 : 1
        return json(200, { series: s, sequence: n, number: fmt(s, n) })
      }
      if (path === 'GET /api/discs/number-availability') {
        const n = fmt(q.get('series')!, Number(q.get('sequence')))
        const reason = TAKEN.has(n) ? 'TAKEN' : BURNED.has(n) ? 'BURNED' : null
        return json(200, { series: q.get('series'), sequence: Number(q.get('sequence')), number: n, available: !reason, reason })
      }
      if (path === 'PUT /api/discs/d1/number/correction') {
        const body = (await req.json()) as { series: string; sequence: number; reason: string }
        puts.push(body)
        const before = number
        number = fmt(body.series, body.sequence)
        audit = [
          {
            id: 'a1',
            occurredAt: '2026-12-21T15:00:00.000Z',
            actorName: 'Camila',
            action: 'DISC_NUMBER_CORRECTED',
            entity: 'Disc',
            entityId: 'd1',
            before: { series: 'NUMERIC', sequence: Number(before.slice(1)) },
            after: { series: body.series, sequence: body.sequence },
            reason: body.reason,
          },
        ]
        return json(200, { id: 'd1', number, status: 'IN_USE', historicalCode: null, referenceId: 'r1', reference: '98×18 A2' })
      }
      if (path === 'GET /api/audit') {
        expect(q.get('entity')).toBe('Disc')
        expect(q.get('entityId')).toBe('d1')
        return json(200, { items: audit, total: audit.length, limit: 200, offset: 0 })
      }
      return json(404, { status: 404, code: 'NOT_FOUND', message: 'No existe.' })
    }),
  )
})
afterEach(() => {
  vi.unstubAllGlobals()
  toast.mockReset()
})

async function openForm() {
  const r = renderWithQueries(<DiscDetailFromApi id="d1" />)
  await r.user.click(await screen.findByRole('button', { name: 'Corregir número' }))
  const dialog = await screen.findByRole('dialog')
  return { ...r, dialog: within(dialog) }
}

describe('corregir el número de un disco', () => {
  it('propone el siguiente libre de la serie y valida en vivo el que se escribe', async () => {
    const { user, dialog } = await openForm()
    const input = dialog.getByLabelText(/Número nuevo/)
    await vi.waitFor(() => expect(input).toHaveValue(230))
    expect(await dialog.findByText('#230 está libre.')).toBeInTheDocument()

    await user.clear(input)
    await user.type(input, '229')
    expect(await dialog.findByText('#229 ya es de otro disco.')).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, '227')
    expect(await dialog.findByText('#227 quedó quemado por una corrección y no se reutiliza.')).toBeInTheDocument()
    await user.clear(input)
    await user.type(input, '228')
    expect(dialog.getByText('Es el número actual del disco.')).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Corregir' })).toBeDisabled()

    // Al cambiar de serie propone el siguiente de esa serie.
    await user.selectOptions(dialog.getByLabelText('Serie'), 'PMMA (PM)')
    await vi.waitFor(() => expect(input).toHaveValue(10))
    expect(await dialog.findByText('PM10 está libre.')).toBeInTheDocument()
  })

  it('exige el motivo, guarda y el historial del disco muestra la corrección', async () => {
    const { user, dialog } = await openForm()
    expect(await dialog.findByText('#230 está libre.')).toBeInTheDocument()
    expect(dialog.getByRole('button', { name: 'Corregir' })).toBeDisabled()
    await user.type(dialog.getByLabelText(/Motivo/), 'Se escribió mal en el disco')
    await user.click(dialog.getByRole('button', { name: 'Corregir' }))

    await vi.waitFor(() => expect(puts).toEqual([{ series: 'NUMERIC', sequence: 230, reason: 'Se escribió mal en el disco' }]))
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Número corregido', body: '#228 → #230' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: /#230/ })).toBeInTheDocument()
    const log = await screen.findByRole('region', { name: 'Historial del disco' })
    expect(await within(log).findByText('Número de disco corregido')).toBeInTheDocument()
    expect(within(log).getByText('Motivo: Se escribió mal en el disco')).toBeInTheDocument()
    expect(within(log).getByText('#228')).toBeInTheDocument()
    expect(within(log).getByText('#230')).toBeInTheDocument()
  })
})
