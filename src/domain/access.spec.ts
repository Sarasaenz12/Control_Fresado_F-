import { describe, expect, it } from 'vitest'
import { canAccess, homeOf } from './access'

describe('canAccess', () => {
  it('Camila (administración) entra a todo', () => {
    for (const path of ['/', '/ordenes', '/inventario', '/configuracion', '/produccion']) expect(canAccess('ADMIN', path)).toBe(true)
  })

  it('Edgar (laboratorio) solo ve el tablero de producción, que es también su inicio (P7)', () => {
    expect(canAccess('TECHNICIAN', '/')).toBe(true)
    expect(canAccess('TECHNICIAN', '/produccion')).toBe(true)
    for (const path of [
      '/ordenes',
      '/ordenes/o1',
      '/discos',
      '/inventario',
      '/reportes',
      '/historial',
      '/configuracion',
      '/productos',
      '/clientes',
      '/pagos',
      '/produccion-x',
    ]) {
      expect(canAccess('TECHNICIAN', path)).toBe(false)
    }
  })

  it('Leidy (recepción) ve órdenes, clientes, producción y pagos, sin lo que es de Camila', () => {
    for (const path of ['/', '/ordenes', '/ordenes/o1', '/ordenes/historial', '/clientes', '/clientes/c1', '/produccion', '/pagos']) {
      expect(canAccess('RECEPTION', path)).toBe(true)
    }
    for (const path of [
      '/ordenes/por-revisar',
      '/ordenes/revision/d1',
      '/ordenes/o1/verificar',
      '/discos',
      '/inventario',
      '/discrepancias',
      '/reprocesos',
      '/reportes',
      '/historial',
      '/productos',
      '/configuracion',
      '/clientes-x',
    ]) {
      expect(canAccess('RECEPTION', path)).toBe(false)
    }
  })

  it('cada rol tiene su inicio', () => {
    expect([homeOf('ADMIN'), homeOf('RECEPTION'), homeOf('TECHNICIAN')]).toEqual(['/', '/ordenes', '/'])
  })
})
