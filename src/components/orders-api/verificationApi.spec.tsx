import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { VerificationFromApi } from '.'

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const line = (procedureId: string, workType: string, requested: number, valid: number, status: string, extra: object = {}) => ({
  procedureId,
  workType,
  requested,
  valid,
  reprocessed: 0,
  difference: valid - requested,
  status,
  discrepancy: null,
  ...extra,
})
const verification = (id: string, discId: string, pieces: number, extra: object = {}) => ({
  id,
  orderId: 'o1',
  procedureId: 'p1',
  discId,
  pieces,
  discArea: 'LAB',
  orderArea: 'LAB',
  areaWarning: false,
  verifiedById: 'u1',
  verifiedAt: '2026-12-19T15:00:00.000Z',
  revertedAt: null,
  revertedById: null,
  revertReason: null,
  ...extra,
})
const disc = (id: string, number: string, status: string) => ({ id, number, status, historicalCode: null, referenceId: 'r1', reference: '98×18 A2' })

interface State {
  lines: object[]
  verifications: object[]
  reprocesses?: object[]
  post?: Response
}

const reprocess = (id: string, extra: object = {}) => ({
  id,
  orderId: 'o1',
  procedureId: 'p1',
  originalVerificationId: 'v1',
  discId: 'd1',
  pieces: 1,
  reason: 'Se fracturó',
  createdById: 'u1',
  createdAt: '2026-12-19T15:30:00.000Z',
  revertedAt: null,
  revertedById: null,
  revertReason: null,
  ...extra,
})

/** Servidor simulado de la verificación de la orden o1; guarda los POST. */
function server(state: State) {
  const posts: { path: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (req: Request) => {
      const path = new URL(req.url).pathname
      if (req.method === 'POST') {
        const body = await req.json()
        posts.push({ path, body })
        if (state.post) return state.post
        if (path.includes('/reprocesses/')) {
          state.reprocesses = (state.reprocesses ?? []).map((r) => ({
            ...r,
            revertedAt: '2026-12-19T16:00:00.000Z',
            revertReason: (body as { reason: string }).reason,
          }))
          return json(200, state.reprocesses[0])
        }
        if (path.endsWith('/reprocesses')) {
          state.reprocesses = [...(state.reprocesses ?? []), reprocess('r-new', body as object)]
          return json(201, state.reprocesses.at(-1))
        }
        if (path.endsWith('/revert')) {
          state.verifications = state.verifications.map((v) => ({
            ...v,
            revertedAt: '2026-12-19T16:00:00.000Z',
            revertReason: (body as { reason: string }).reason,
          }))
          return json(200, state.verifications[0])
        }
        const { discId, pieces } = body as { discId: string; pieces: number }
        state.verifications = [...state.verifications, verification('v-new', discId, pieces, { areaWarning: discId === 'dJ' })]
        state.lines = [line('p1', 'Corona', 2, 2, 'VERIFIED')]
        return json(201, state.verifications.at(-1))
      }
      if (path.endsWith('/verification-status')) {
        const valid = (state.lines as { valid: number }[]).reduce((t, l) => t + l.valid, 0)
        return json(200, {
          status: valid ? 'COMPLETE' : 'PENDING',
          lines: state.lines,
          progress: { requested: 2, valid, physical: valid, verifiedLines: 0, totalLines: 1, pendingQuoteLines: 0, percent: valid ? 100 : 0 },
        })
      }
      if (path.endsWith('/verifications')) return json(200, state.verifications)
      if (path.endsWith('/reprocesses')) return json(200, state.reprocesses ?? [])
      return json(200, [disc('d1', '#228', 'IN_USE'), disc('dJ', 'J01', 'IN_USE'), disc('dR', '#200', 'RETIRED'), disc('dA', '#300', 'AVAILABLE')])
    }),
  )
  return posts
}

afterEach(() => vi.unstubAllGlobals())

describe('VerificationFromApi', () => {
  it('muestra el estado, el avance y cada procedimiento; solo los autorizados se verifican', async () => {
    server({ lines: [line('p1', 'Corona', 2, 0, 'PENDING'), line('p2', 'Carilla', 1, 0, 'PENDING_QUOTE')], verifications: [] })
    renderWithQueries(<VerificationFromApi orderId="o1" />)
    expect(screen.getByText('Cargando la verificación…')).toBeInTheDocument()
    expect(await screen.findByText('Sin verificar')).toBeInTheDocument()
    expect(screen.getByText('0 de 2 pieza(s) válidas · 0%')).toBeInTheDocument()
    expect(screen.getByText('0 de 2 válidas · Faltan 2')).toBeInTheDocument()
    expect(screen.getByText('En cotización')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Verificar Corona' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Verificar Carilla' })).not.toBeInTheDocument()
  })

  it('verifica con un disco entregado y las piezas que faltan; valida antes', async () => {
    const posts = server({ lines: [line('p1', 'Corona', 2, 0, 'PENDING')], verifications: [] })
    const { user } = renderWithQueries(<VerificationFromApi orderId="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Verificar Corona' }))
    const dialog = screen.getByRole('dialog')
    const [select] = dialog.querySelectorAll('select')
    expect([...select.querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'Elige el disco',
      '#228 · 98×18 A2',
      'J01 · 98×18 A2',
      '#200 · 98×18 A2 · retirado',
    ])
    expect(within(dialog).getByLabelText(/Piezas/)).toHaveValue('2')
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    expect(within(dialog).getByText('Elige el disco con que se fresó.')).toBeInTheDocument()
    await user.selectOptions(select, 'd1')
    await user.clear(within(dialog).getByLabelText(/Piezas/))
    await user.type(within(dialog).getByLabelText(/Piezas/), '0')
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    expect(within(dialog).getByText('Las piezas van de 1 a 999.')).toBeInTheDocument()
    await user.clear(within(dialog).getByLabelText(/Piezas/))
    await user.type(within(dialog).getByLabelText(/Piezas/), '2')
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText('Completa')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('#228')).toBeInTheDocument()
    expect(posts).toEqual([{ path: '/api/orders/o1/procedures/p1/verifications', body: { discId: 'd1', pieces: 2 } }])
  })

  it('un disco de otra área se advierte; un error del servidor se ve en el diálogo; cancelar cierra', async () => {
    server({ lines: [line('p1', 'Corona', 2, 0, 'PENDING')], verifications: [verification('v1', 'dJ', 1, { areaWarning: true })] })
    const { user } = renderWithQueries(<VerificationFromApi orderId="o1" />)
    expect(await screen.findByText('Disco de otra área')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Verificar Corona' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('si el servidor rechaza la verificación, lo dice', async () => {
    server({
      lines: [line('p1', 'Corona', 2, 0, 'PENDING')],
      verifications: [],
      post: json(422, { status: 422, code: 'DISC_NOT_DELIVERED', message: 'Ese disco nunca se entregó a producción.' }),
    })
    const { user } = renderWithQueries(<VerificationFromApi orderId="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Verificar Corona' }))
    const dialog = screen.getByRole('dialog')
    await user.selectOptions(dialog.querySelectorAll('select')[0], 'dR')
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    expect(await within(dialog).findByText('Ese disco nunca se entregó a producción.')).toBeInTheDocument()
  })

  it('revierte con motivo; la verificación queda marcada', async () => {
    const posts = server({ lines: [line('p1', 'Corona', 2, 1, 'DISCREPANCY')], verifications: [verification('v1', 'd1', 1)] })
    const { user } = renderWithQueries(<VerificationFromApi orderId="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Revertir #228' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Revertir' }))
    expect(within(dialog).getByText('Escribe el motivo.')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/Motivo/), 'Disco equivocado')
    await user.click(within(dialog).getByRole('button', { name: 'Revertir' }))
    expect(await screen.findByText('Revertido: Disco equivocado')).toBeInTheDocument()
    expect(posts).toEqual([{ path: '/api/orders/o1/verifications/v1/revert', body: { reason: 'Disco equivocado' } }])
  })

  it('un error al revertir se ve; cancelar cierra', async () => {
    server({
      lines: [line('p1', 'Corona', 2, 1, 'DISCREPANCY')],
      verifications: [verification('v1', 'dX', 1)],
      post: json(404, { status: 404, code: 'VERIFICATION_NOT_FOUND', message: 'La verificación no existe.' }),
    })
    const { user } = renderWithQueries(<VerificationFromApi orderId="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Revertir Disco desconocido' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Motivo/), 'Error')
    await user.click(within(dialog).getByRole('button', { name: 'Revertir' }))
    expect(await within(dialog).findByText('La verificación no existe.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('reprocesos', () => {
  it('registra un reproceso sobre un fresado con disco, piezas y motivo', async () => {
    const posts = server({ lines: [line('p1', 'Corona', 2, 2, 'VERIFIED')], verifications: [verification('v1', 'd1', 2)] })
    const { user } = renderWithQueries(<VerificationFromApi orderId="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Reproceso de #228' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByLabelText(/Piezas/)).toHaveValue('1')
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    expect(within(dialog).getByText('Escribe el motivo.')).toBeInTheDocument()
    await user.selectOptions(dialog.querySelectorAll('select')[0], 'dJ')
    await user.type(within(dialog).getByLabelText(/Motivo/), 'Se fracturó al pulir')
    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    expect(await screen.findByText(/Se fracturó al pulir/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(posts).toEqual([
      { path: '/api/orders/o1/procedures/p1/reprocesses', body: { originalVerificationId: 'v1', discId: 'dJ', pieces: 1, reason: 'Se fracturó al pulir' } },
    ])
  })

  it('revierte un reproceso con motivo', async () => {
    const posts = server({
      lines: [line('p1', 'Corona', 2, 2, 'VERIFIED', { reprocessed: 1 })],
      verifications: [verification('v1', 'd1', 2)],
      reprocesses: [reprocess('r1')],
    })
    const { user } = renderWithQueries(<VerificationFromApi orderId="o1" />)
    expect(await screen.findByText(/1 rehecha\(s\)/)).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Revertir reproceso Se fracturó' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Motivo/), 'Registro duplicado')
    await user.click(within(dialog).getByRole('button', { name: 'Revertir' }))
    expect(await screen.findByText('Revertido: Registro duplicado')).toBeInTheDocument()
    expect(posts).toEqual([{ path: '/api/orders/o1/reprocesses/r1/revert', body: { reason: 'Registro duplicado' } }])
  })

  it('una verificación revertida no ofrece reproceso', async () => {
    server({
      lines: [line('p1', 'Corona', 2, 0, 'PENDING')],
      verifications: [verification('v1', 'd1', 2, { revertedAt: '2026-12-19T16:00:00.000Z', revertReason: 'Error' })],
    })
    renderWithQueries(<VerificationFromApi orderId="o1" />)
    expect(await screen.findByText('Revertido: Error')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reproceso de #228' })).not.toBeInTheDocument()
  })
})
