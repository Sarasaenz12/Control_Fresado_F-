import { describe, expect, it } from 'vitest'
import { buildSeed } from '../data/seed'
import { connectionState, globalSearch, greeting, initials, isActive, navCounts, openConflictCount, pendingSyncCount, restockAlerts } from './shell'

const s = buildSeed()

describe('isActive', () => {
  it('inicio solo en la raíz', () => {
    expect(isActive('/', '/')).toBe(true)
    expect(isActive('', '/')).toBe(true)
    expect(isActive('/ordenes', '/')).toBe(false)
  })

  it('una sección incluye sus subrutas y las pantallas que cuelgan de ella', () => {
    expect(isActive('/ordenes/123', '/ordenes')).toBe(true)
    expect(isActive('/integraciones', '/configuracion')).toBe(true)
    expect(isActive('/importaciones', '/configuracion')).toBe(true)
    expect(isActive('/graficas/1', '/reportes')).toBe(true)
    expect(isActive('/discos', '/ordenes')).toBe(false)
  })
})

describe('contadores', () => {
  it('discrepancias abiertas y documentos pendientes de revisión', () => {
    expect(navCounts(s)).toEqual({
      '/discrepancias': s.discrepancies.filter((d) => d.status === 'abierta').length,
      '/ordenes': s.reviewDocs.filter((d) => d.status === 'pendiente').length,
    })
  })

  it('conflictos abiertos y cambios pendientes de sincronizar', () => {
    expect(openConflictCount(s)).toBe(s.conflicts.filter((c) => c.status === 'abierto').length)
    const fake = { ...s, records: [{ ...s.records[0], pendingSync: true }], reprocesses: [{ ...s.reprocesses[0], pendingSync: true }] }
    expect(pendingSyncCount(fake)).toBe(2)
  })
})

describe('perfil', () => {
  it('initials toma hasta dos iniciales', () => {
    expect(initials('Camila Rojas Díaz')).toBe('CR')
    expect(initials('Edgar')).toBe('E')
  })

  it('greeting según la hora', () => {
    expect(greeting(8)).toBe('Buenos días')
    expect(greeting(12)).toBe('Buenas tardes')
    expect(greeting(19)).toBe('Buenas noches')
  })
})

describe('connectionState', () => {
  it('sincronizando gana; sin conexión distingue si hay pendientes', () => {
    expect(connectionState('online', false, 0)).toBe('online')
    expect(connectionState('online', true, 0)).toBe('syncing')
    expect(connectionState('syncing', false, 3)).toBe('syncing')
    expect(connectionState('offline', false, 0)).toBe('offline')
    expect(connectionState('offline', false, 2)).toBe('pending')
  })
})

describe('restockAlerts', () => {
  it('lista y cuenta las agotadas', () => {
    const a = restockAlerts(s)
    expect(a.out).toBe(a.list.filter((x) => x.state === 'agotado').length)
  })
})

describe('globalSearch', () => {
  it('menos de dos letras no busca', () => {
    expect(globalSearch(s, ' a ')).toBeNull()
  })

  it('encuentra órdenes por número y discos por número con o sin «#»', () => {
    const o = s.orders[0]
    expect(globalSearch(s, o.id)!.orders.some((x) => x.id === o.id)).toBe(true)
    const d = s.discs.find((x) => x.number && x.status !== 'disponible')!
    const digits = d.number!.replace('#', '')
    expect(globalSearch(s, digits)!.discs.some((x) => x.id === d.id)).toBe(true)
    expect(globalSearch(s, '#' + digits)!.discs.some((x) => x.id === d.id)).toBe(true)
  })

  it('no lista discos disponibles y limita los resultados', () => {
    const r = globalSearch(s, 'zr')!
    expect(r.discs.every((d) => d.status !== 'disponible')).toBe(true)
    expect(r.orders.length).toBeLessThanOrEqual(6)
    expect(r.discs.length).toBeLessThanOrEqual(6)
    expect(r.docs.length).toBeLessThanOrEqual(3)
  })

  it('una búsqueda sin coincidencias devuelve listas vacías', () => {
    expect(globalSearch(s, 'zzz-no-existe')).toEqual({ orders: [], discs: [], docs: [] })
  })

  it('encuentra documentos pendientes por nombre de archivo', () => {
    const doc = s.reviewDocs.find((d) => d.status === 'pendiente')
    if (doc) expect(globalSearch(s, doc.fileName.slice(0, 6))!.docs.some((x) => x.id === doc.id)).toBe(true)
  })
})
