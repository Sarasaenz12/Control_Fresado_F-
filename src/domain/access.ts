// ===== Qué pantallas ve cada rol (puro) =====
// Camila (ADMIN) ve todo. Leidy (RECEPTION) ve órdenes, clientes, producción y pagos (Sara, 22 y 26-dic-2026). Edgar (TECHNICIAN)
// solo ve el tablero (P7). La interfaz solo oculta; el servidor es la autoridad y rechaza lo que el rol no puede hacer.
import type { RoleApi } from './usersApi'

/** El inicio de cada rol. */
export const homeOf = (role: RoleApi) => (role === 'RECEPTION' ? '/ordenes' : '/')

const under = (path: string, root: string) => path === root || path.startsWith(root + '/')
/** Dentro de Órdenes, lo que es de Camila: asociar discos y los PDF sin orden. */
const ADMIN_ORDER_PATHS = ['/ordenes/por-revisar', '/ordenes/revision']

export function canAccess(role: RoleApi, path: string): boolean {
  if (role === 'ADMIN') return true
  if (role === 'TECHNICIAN') return path === '/' || path === '/produccion'
  if (ADMIN_ORDER_PATHS.some((p) => under(path, p)) || /^\/ordenes\/[^/]+\/verificar$/.test(path)) return false
  return path === '/' || ['/ordenes', '/clientes', '/produccion', '/pagos'].some((p) => under(path, p))
}
