import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import type { ReviewDoc } from '../models/types'
import {
  RESOLUTION_LABEL,
  appLinesSummary,
  associateOptions,
  extractedLinesSummary,
  isValidAuthorization,
  qualityTone,
  reviewDraft,
  reviewList,
  reviewOrder,
  reviewResolvedTitle,
} from './reviewDocs'

const s = buildSeed()
const order = s.orders[0]
const proc = s.catalogs.procedures[0]
const doc = (p: Partial<ReviewDoc> = {}, ex: Partial<ReviewDoc['extracted']> = {}): ReviewDoc => ({
  id: 'D1',
  fileName: 'orden.pdf',
  kind: 'pdf',
  receivedAt: '2026-12-01T10:00:00',
  source: 'Correo',
  issue: 'ilegible',
  issueDetail: '',
  quality: 70,
  status: 'pendiente',
  ...p,
  extracted: { lines: [], ...ex },
})

describe('reviewList', () => {
  it('pendientes o resueltos, del más reciente al más antiguo', () => {
    const st = {
      ...s,
      reviewDocs: [
        doc({ id: 'a', receivedAt: '2026-01-01' }),
        doc({ id: 'b', receivedAt: '2026-03-01' }),
        doc({ id: 'c', status: 'creado' }),
        doc({ id: 'd', status: 'descartado' }),
      ],
    }
    expect(reviewList(st, 'pendiente').map((d) => d.id)).toEqual(['b', 'a'])
    expect(
      reviewList(st, 'resueltos')
        .map((d) => d.id)
        .sort(),
    ).toEqual(['c', 'd'])
  })
})

describe('etiquetas', () => {
  it('resolución y calidad de lectura', () => {
    expect(RESOLUTION_LABEL).toEqual({ creado: 'Orden creada', asociado: 'Asociado', descartado: 'Descartado' })
    expect(reviewResolvedTitle(doc({ status: 'creado', resultOrderId: '00001' }))).toBe('Resuelto: orden creada 00001')
    expect(reviewResolvedTitle(doc({ status: 'asociado' }))).toBe('Resuelto: asociado a orden')
    expect(reviewResolvedTitle(doc({ status: 'descartado' }))).toBe('Resuelto: descartado')
    expect([qualityTone(30), qualityTone(60), qualityTone(90)]).toEqual(['bad', 'warn', 'ok'])
  })
})

describe('reviewOrder', () => {
  it('solo un número de orden de 5 dígitos que exista', () => {
    expect(reviewOrder(s, doc({}, { orderId: order.id }))?.id).toBe(order.id)
    expect(reviewOrder(s, doc({}, { orderId: 'F-1' }))).toBeUndefined()
    expect(reviewOrder(s, doc())).toBeUndefined()
  })
})

describe('reviewDraft', () => {
  it('lleva al formulario solo lo leído; lo autorizado solo si se leyó autorizado', () => {
    const d = doc(
      { sheetsData: { orderId: '1', payment: 'pendiente', summary: '' } },
      {
        orderId: '12345',
        date: '2026-12-01',
        patient: 'Paciente ficticio',
        client: 'c1',
        lines: [
          { raw: 'Corona x2', procedure: proc.id, qty: 2, authStatus: 'autorizado' },
          { raw: 'algo', qty: undefined },
        ],
      },
    )
    const f = reviewDraft(d)
    expect(f).toMatchObject({ id: '12345', date: '2026-12-01', patientName: 'Paciente ficticio', client: 'c1', payment: 'pendiente', notes: '' })
    expect(f.lines![0]).toMatchObject({ procedure: proc.id, requested: '2', authorized: '2', authStatus: 'autorizado', teeth: '' })
    expect(f.lines![1]).toMatchObject({ procedure: '', requested: '', authorized: '', authStatus: 'pendiente_cotizacion' })
  })

  it('sin datos: número vacío si no son 5 dígitos, pago «pagada» y sin líneas', () => {
    const f = reviewDraft(doc({}, { orderId: 'F-1' }))
    expect(f).toMatchObject({ id: '', patientName: '', client: '', payment: 'pagada', lines: undefined })
    expect(reviewDraft(doc({}, { payment: 'pendiente' })).payment).toBe('pendiente')
  })
})

describe('resúmenes de líneas', () => {
  it('lo leído del PDF y lo que hay en el aplicativo', () => {
    expect(extractedLinesSummary(s, [{ raw: 'Corona x2', procedure: proc.id, qty: 2 }, { raw: 'Cosa rara' }])).toBe(`2 × ${proc.name} · ? × Cosa rara`)
    expect(extractedLinesSummary(s, [])).toBe('—')
    const o = { ...order, lines: [{ ...order.lines[0], procedure: proc.id, requested: 3, authorized: 2, authStatus: 'autorizado' as const }] }
    expect(appLinesSummary(s, o)).toBe(`3 × ${proc.name} (2 aut.)`)
    expect(appLinesSummary(s, { ...o, lines: [{ ...o.lines[0], authStatus: 'pendiente_cotizacion' }] })).toBe(`3 × ${proc.name} (en cotización)`)
  })
})

describe('associateOptions', () => {
  it('órdenes de la más nueva a la más antigua, con paciente y cliente', () => {
    const opts = associateOptions(s)
    expect(opts).toHaveLength(s.orders.length)
    expect(opts[0].value >= opts[opts.length - 1].value).toBe(true)
    expect(opts[0].label.startsWith(opts[0].value + ' · ')).toBe(true)
  })
})

describe('isValidAuthorization', () => {
  it('entre 1 y lo solicitado', () => {
    const l = { ...order.lines[0], requested: 3 }
    expect(isValidAuthorization('2', l)).toBe(true)
    expect(isValidAuthorization('3', l)).toBe(true)
    expect(isValidAuthorization('0', l)).toBe(false)
    expect(isValidAuthorization('4', l)).toBe(false)
    expect(isValidAuthorization('', l)).toBe(false)
    expect(isValidAuthorization('2', undefined)).toBe(false)
  })
})
