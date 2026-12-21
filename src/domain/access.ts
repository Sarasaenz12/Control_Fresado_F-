// ===== Qué pantallas ve cada rol (puro) =====
// Camila (ADMIN) ve todo. Edgar (TECHNICIAN) solo ve el tablero de producción (P7, decidido el 11-dic-2026): ni
// órdenes, ni discos, ni inventario, ni reportes, ni historial, ni configuración. La interfaz solo oculta; el servidor
// sigue siendo la autoridad y rechaza lo que el rol no puede hacer.
import type { RoleApi } from './usersApi'

/** Rutas del laboratorio: el inicio (`/`) también es el tablero. */
const TECHNICIAN_PATHS = ['/', '/produccion']

export const canAccess = (role: RoleApi, path: string) => role === 'ADMIN' || TECHNICIAN_PATHS.includes(path)
