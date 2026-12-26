import { afterEach, describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderWithQueries } from '../../test/render'
import { VerificationFromApi, VerifyFromApi } from '.'
import { OrderDiscrepancies } from './OrderDiscrepancies'
import { OrderReprocesses } from './OrderReprocesses'
import { today } from '../../domain/labels'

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
  milledOn: null,
  notes: null,
  revertedAt: null,
  revertedById: null,
  revertReason: null,
  ...extra,
})
const disc = (id: string, number: string, status: string) => ({ id, number, status, historicalCode: null, referenceId: 'r1', reference: '98×18 A2' })

const ORDER = {
  id: 'o1',
  number: '00027',
  client: 'Dra. Demo',
  procedures: [{ id: 'p1', workType: 'Corona', pieces: 2, teeth: '11,12', color: 'A2' }],
}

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
        if (path.endsWith('/reprocess-milling')) {
          const { entries, ...rest } = body as { entries: object[] }
          const created = entries.map((e, i) => reprocess(`r-new${i}`, { ...rest, ...e }))
          state.reprocesses = [...(state.reprocesses ?? []), ...created]
          return json(201, created)
        }
        if (path.endsWith('/revert')) {
          state.verifications = state.verifications.map((v) => ({
            ...v,
            revertedAt: '2026-12-19T16:00:00.000Z',
            revertReason: (body as { reason: string }).reason,
          }))
          return json(200, state.verifications[0])
        }
        const { entries, milledOn, notes } = body as { entries: { discId: string; pieces: number }[]; milledOn: string | null; notes: string }
        const created = entries.map((e, i) => verification(`v-new${i}`, e.discId, e.pieces, { areaWarning: e.discId === 'dJ', milledOn, notes }))
        state.verifications = [...state.verifications, ...created]
        const valid = entries.reduce((t, e) => t + e.pieces, 0)
        state.lines = state.lines.map((l, i) => (i ? l : line('p1', 'Corona', 2, valid, valid === 2 ? 'VERIFIED' : 'DISCREPANCY')))
        return json(201, created)
      }
      if (path.endsWith('/verification-status')) {
        const valid = (state.lines as { valid: number }[]).reduce((t, l) => t + l.valid, 0)
        return json(200, {
          status: valid ? 'COMPLETE' : 'PENDING',
          lines: state.lines,
          progress: { requested: 2, valid, physical: valid, verifiedLines: 0, totalLines: 1, pendingQuoteLines: 0, percent: valid ? 100 : 0 },
        })
      }
      if (path === '/api/orders/o1') return json(200, ORDER)
      if (path === '/api/inventory/references') return json(200, [{ id: 'r1', material: 'Zirconio', brand: 'Aidite', discType: 'ST' }])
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

  it('«Verificar» lleva al flujo de ese trabajo', async () => {
    server({ lines: [line('p1', 'Corona', 2, 0, 'PENDING')], verifications: [] })
    const { user } = renderWithQueries(<VerificationFromApi orderId="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Verificar Corona' }))
    expect(location.hash).toBe('#/ordenes/o1/verificar?linea=p1')
  })

  it('cada registro dice cuándo se fresó, sus observaciones y si el disco es de otra área', async () => {
    server({
      lines: [line('p1', 'Corona', 2, 2, 'VERIFIED')],
      verifications: [verification('v1', 'dJ', 1, { areaWarning: true, milledOn: '2026-12-18', notes: 'Fresa nueva' }), verification('v2', 'd1', 1)],
    })
    renderWithQueries(<VerificationFromApi orderId="o1" />)
    expect(await screen.findByText('Disco de otra área')).toBeInTheDocument()
    expect(screen.getByText(/fresado el 18\/12\/2026/)).toBeInTheDocument()
    expect(screen.getByText(/Fresa nueva/)).toBeInTheDocument()
    expect(screen.getByText(/fecha de fresado no registrada/)).toBeInTheDocument()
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
  it('registra un reproceso hecho con dos discos: fresado, piezas de cada uno y motivo', async () => {
    const posts = server({ lines: [line('p1', 'Corona', 2, 2, 'VERIFIED')], verifications: [verification('v1', 'd1', 2)] })
    const { user } = renderWithQueries(<OrderReprocesses orderId="o1" />)
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Registrar reproceso' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Registrar reproceso' }))
    const dialog = within(await screen.findByRole('dialog'))
    // Con un solo fresado, ya viene elegido.
    expect(dialog.getByLabelText('Fresado que se repitió')).toHaveValue('v1')
    await user.click(dialog.getByRole('button', { name: 'Registrar reproceso' }))
    expect(dialog.getByText('Escribe el motivo.')).toBeInTheDocument()
    expect(dialog.getByText('Elige el disco de cada fila.')).toBeInTheDocument()
    await user.click(dialog.getByRole('button', { name: 'Varios discos' }))
    await user.type(dialog.getByRole('combobox', { name: 'Disco 1' }), '228')
    await user.type(dialog.getByRole('combobox', { name: 'Disco 2' }), 'j01')
    await user.click(within(dialog.getByRole('group', { name: 'Disco 2' })).getByRole('button', { name: 'Sumar' }))
    await user.type(dialog.getByLabelText('Motivo'), 'Se fracturó al pulir')
    await user.click(dialog.getByRole('button', { name: 'Registrar reproceso' }))
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('Corona · 1 pieza(s) con J01')).toBeInTheDocument()
    expect(posts).toEqual([
      {
        path: '/api/orders/o1/procedures/p1/reprocess-milling',
        body: {
          originalVerificationId: 'v1',
          reason: 'Se fracturó al pulir',
          entries: [
            { discId: 'd1', pieces: 1 },
            { discId: 'dJ', pieces: 1 },
          ],
        },
      },
    ])
  })

  it('sin nada fresado no se puede registrar un reproceso', async () => {
    server({ lines: [line('p1', 'Corona', 2, 0, 'PENDING')], verifications: [] })
    renderWithQueries(<OrderReprocesses orderId="o1" />)
    expect(await screen.findByText('Sin reprocesos')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Registrar reproceso' })).toBeDisabled()
  })

  it('desde un registro, el reproceso abre con ese fresado elegido', async () => {
    server({ lines: [line('p1', 'Corona', 2, 2, 'VERIFIED')], verifications: [verification('v1', 'd1', 1), verification('v2', 'dJ', 1)] })
    const { user } = renderWithQueries(<VerificationFromApi orderId="o1" />)
    await user.click(await screen.findByRole('button', { name: 'Reproceso de J01' }))
    expect(within(screen.getByRole('dialog')).getByLabelText('Fresado que se repitió')).toHaveValue('v2')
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

describe('discrepancias de la orden', () => {
  it('lo que falta lleva a verificar; lo que sobra, a los registros', async () => {
    server({ lines: [line('p1', 'Corona', 2, 1, 'DISCREPANCY'), line('p2', 'Carilla', 1, 2, 'DISCREPANCY')], verifications: [] })
    const onReview = vi.fn()
    const { user } = renderWithQueries(<OrderDiscrepancies orderId="o1" onReview={onReview} />)
    expect(await screen.findByText('Falta 1')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ver los registros' }))
    expect(onReview).toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Verificar lo que falta' }))
    expect(location.hash).toBe('#/ordenes/o1/verificar?linea=p1')
  })

  it('sin diferencias lo dice', async () => {
    server({ lines: [line('p1', 'Corona', 2, 2, 'VERIFIED')], verifications: [] })
    renderWithQueries(<OrderDiscrepancies orderId="o1" onReview={vi.fn()} />)
    expect(await screen.findByText('Sin discrepancias')).toBeInTheDocument()
  })
})

describe('VerifyFromApi', () => {
  const next = () => screen.getByRole('button', { name: 'Ver resumen' })

  it('primero se elige el trabajo; el que espera cotización no se puede', async () => {
    server({ lines: [line('p1', 'Corona', 2, 0, 'PENDING'), line('p2', 'Carilla', 1, 0, 'PENDING_QUOTE')], verifications: [] })
    const { user } = renderWithQueries(<VerifyFromApi orderId="o1" />)
    expect(await screen.findByRole('button', { name: /Carilla/ })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /Corona/ }))
    expect(location.hash).toBe('#/ordenes/o1/verificar?linea=p1')
  })

  it('varios discos con sus piezas, sin saber la fecha: resumen, confirmar y cómo quedó', async () => {
    const posts = server({ lines: [line('p1', 'Corona', 2, 0, 'PENDING'), line('p2', 'Carilla', 1, 0, 'PENDING')], verifications: [] })
    const { user } = renderWithQueries(<VerifyFromApi orderId="o1" lineId="p1" />)
    await user.click(await screen.findByRole('button', { name: 'Varios discos' }))
    expect(next()).toBeDisabled()
    expect(screen.getByText('Elige el disco de cada fila.')).toBeInTheDocument()
    await user.type(screen.getByRole('combobox', { name: 'Disco 1' }), '#228')
    // También se elige de la lista, que muestra lo técnico del disco.
    await user.type(screen.getByRole('combobox', { name: 'Disco 2' }), 'aidite')
    await user.click(await screen.findByRole('option', { name: /J01.*98×18 A2 · Zirconio · Aidite · ST/ }))
    const first = within(screen.getByRole('group', { name: 'Disco 1' }))
    expect(first.getByLabelText('Cantidad fresada')).toHaveValue(2)
    await user.click(first.getByRole('button', { name: 'Restar' }))
    expect(screen.getByText('Cada disco lleva de 1 a 999 piezas.')).toBeInTheDocument()
    await user.click(within(screen.getByRole('group', { name: 'Disco 2' })).getByRole('button', { name: 'Sumar' }))
    await user.click(screen.getByRole('button', { name: 'No la sé' }))
    expect(screen.getByText('Resultado: verificación completa')).toBeInTheDocument()
    await user.click(next())
    expect(screen.getByText('no registrada')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirmar registro' }))
    expect(await screen.findByText('Trabajo verificado')).toBeInTheDocument()
    expect(screen.getByText(/disco de otra área/)).toBeInTheDocument()
    expect(posts).toEqual([
      {
        path: '/api/orders/o1/procedures/p1/milling',
        body: {
          entries: [
            { discId: 'd1', pieces: 1 },
            { discId: 'dJ', pieces: 1 },
          ],
          milledOn: null,
          notes: '',
        },
      },
    ])
    await user.click(screen.getByRole('button', { name: 'Verificar Carilla (1)' }))
    expect(location.hash).toBe('#/ordenes/o1/verificar?linea=p2')
  })

  it('un solo disco propone hoy y lo que falta; si faltan piezas, avisa la discrepancia', async () => {
    const posts = server({ lines: [line('p1', 'Corona', 2, 0, 'PENDING')], verifications: [] })
    const { user } = renderWithQueries(<VerifyFromApi orderId="o1" lineId="p1" />)
    expect(await screen.findByLabelText('Fecha real de fresado')).toHaveValue(today())
    await user.type(screen.getByRole('combobox', { name: 'Disco utilizado' }), '228')
    await user.click(screen.getByRole('button', { name: 'Restar' }))
    expect(screen.getByText(/faltan 1 u/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Observaciones'), 'Falta una')
    await vi.waitFor(() => expect(next()).toBeEnabled())
    await user.click(next())
    await user.click(screen.getByRole('button', { name: 'Confirmar registro' }))
    expect(await screen.findByText('Verificación registrada con discrepancia')).toBeInTheDocument()
    expect(posts[0].body).toEqual({ entries: [{ discId: 'd1', pieces: 1 }], milledOn: today(), notes: 'Falta una' })
  })

  it('un disco ya registrado en el trabajo no se repite, y si el servidor no deja, lo dice', async () => {
    server({
      lines: [line('p1', 'Corona', 2, 1, 'DISCREPANCY')],
      verifications: [verification('v1', 'd1', 1)],
      post: json(422, { status: 422, code: 'DISC_NOT_DELIVERED', message: 'Ese disco nunca se entregó a producción.' }),
    })
    const { user } = renderWithQueries(<VerifyFromApi orderId="o1" lineId="p1" />)
    expect(await screen.findByText('Registros anteriores (se conservan)')).toBeInTheDocument()
    const disc = screen.getByRole('combobox', { name: 'Disco utilizado' })
    await user.type(disc, '228')
    expect(await screen.findByText(/ya está registrado en este trabajo/)).toBeInTheDocument()
    await user.clear(disc)
    await user.type(disc, '200')
    await user.click(next())
    await user.click(screen.getByRole('button', { name: 'Confirmar registro' }))
    expect(await screen.findByText('Ese disco nunca se entregó a producción.')).toBeInTheDocument()
  })

  it('aún no fresado: no registra nada y vuelve a la orden', async () => {
    const posts = server({ lines: [line('p1', 'Corona', 2, 0, 'PENDING')], verifications: [] })
    const { user } = renderWithQueries(<VerifyFromApi orderId="o1" lineId="p1" />)
    await user.click(await screen.findByRole('button', { name: 'Aún no fresado' }))
    await user.click(screen.getByRole('button', { name: 'Dejar pendiente' }))
    expect(location.hash).toBe('#/ordenes/o1')
    expect(posts).toEqual([])
  })
})
