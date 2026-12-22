import { describe, expect, it } from 'vitest'
import { AREA_LABEL, dueTone, EMPTY_ORDER_QUERY, orderListParams, ORDER_SORT_OPTIONS, pageInfo, PAGE_SIZE, PAYMENT_LABEL, PRIORITY_LABEL } from './orderListApi'

describe('orderListParams', () => {
  it('sin filtros pide la primera página', () => {
    expect(orderListParams(EMPTY_ORDER_QUERY)).toEqual({ limit: PAGE_SIZE, offset: 0 })
  })
  it('solo dígitos busca por número; otro texto, por cliente; sin espacios sobrantes', () => {
    expect(orderListParams({ ...EMPTY_ORDER_QUERY, text: ' 0026 ' })).toMatchObject({ number: '0026' })
    expect(orderListParams({ ...EMPTY_ORDER_QUERY, text: ' Dra. Ruiz ' })).toMatchObject({ client: 'Dra. Ruiz' })
    expect(orderListParams({ ...EMPTY_ORDER_QUERY, text: '   ' })).not.toHaveProperty('client')
  })
  it('un número con letra (D001) también busca por número', () => {
    expect(orderListParams({ ...EMPTY_ORDER_QUERY, text: 'd001' })).toMatchObject({ number: 'd001' })
  })
  it('órdenes de un cliente entre dos fechas; ahí el texto es siempre un número', () => {
    expect(orderListParams({ ...EMPTY_ORDER_QUERY, text: 'D0', from: '2026-12-01', to: '2026-12-31' }, 'c1')).toEqual({
      clientId: 'c1',
      number: 'D0',
      from: '2026-12-01',
      to: '2026-12-31',
      limit: PAGE_SIZE,
      offset: 0,
    })
  })
  it('área, prioridad, cotización pendiente y página', () => {
    expect(orderListParams({ ...EMPTY_ORDER_QUERY, area: 'CLINIC', priority: 'PRIME', pendingQuote: true, sort: 'recent', page: 2 })).toEqual({
      area: 'CLINIC',
      priority: 'PRIME',
      authorization: 'PENDING_QUOTE',
      limit: PAGE_SIZE,
      offset: 2 * PAGE_SIZE,
    })
  })
})

describe('orden de la lista', () => {
  it('por defecto, las más recientes (el servidor no necesita el parámetro); «Más urgentes» pide sort=urgency', () => {
    expect(EMPTY_ORDER_QUERY.sort).toBe('recent')
    expect(orderListParams(EMPTY_ORDER_QUERY)).not.toHaveProperty('sort')
    expect(orderListParams({ ...EMPTY_ORDER_QUERY, sort: 'urgency' })).toMatchObject({ sort: 'urgency' })
    expect(ORDER_SORT_OPTIONS.map((o) => o.label)).toEqual(['Más recientes', 'Más urgentes'])
  })
})

describe('pageInfo', () => {
  it('dice qué filas se ven y si hay anterior o siguiente', () => {
    expect(pageInfo(0, 0)).toEqual({ first: 0, last: 0, pages: 1, hasPrev: false, hasNext: false })
    expect(pageInfo(PAGE_SIZE + 5, 0)).toEqual({ first: 1, last: PAGE_SIZE, pages: 2, hasPrev: false, hasNext: true })
    expect(pageInfo(PAGE_SIZE + 5, 1)).toEqual({ first: PAGE_SIZE + 1, last: PAGE_SIZE + 5, pages: 2, hasPrev: true, hasNext: false })
  })
})

describe('dueTone', () => {
  it('vencida en rojo, hoy en ámbar, después sin color', () => {
    expect(dueTone('2026-12-18', '2026-12-19')).toBe('bad')
    expect(dueTone('2026-12-19', '2026-12-19')).toBe('warn')
    expect(dueTone('2026-12-22', '2026-12-19')).toBe('none')
  })
})

describe('etiquetas', () => {
  it('en español', () => {
    expect(AREA_LABEL).toEqual({ LAB: 'Laboratorio', CLINIC: 'Clínica' })
    expect(PRIORITY_LABEL).toEqual({ NORMAL: 'Normal', PRIME: 'Prime' })
    expect(PAYMENT_LABEL).toEqual({ PENDING: 'Pendiente', PARTIAL: 'Parcialmente pagada', PAID: 'Pagada' })
  })
})
