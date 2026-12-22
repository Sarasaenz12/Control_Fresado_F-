import { describe, expect, it } from 'vitest'
import { canAccess } from './access'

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
      '/produccion-x',
    ]) {
      expect(canAccess('TECHNICIAN', path)).toBe(false)
    }
  })
})
