// ===== Movimientos del inventario que da el servidor: periodo de la consulta, orden y nombres (puro) =====

export type MovementType = 'INTAKE' | 'DELIVERY' | 'RETURN'

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  INTAKE: 'Ingreso',
  DELIVERY: 'Entrega',
  RETURN: 'Devolución',
}

/** Antes de cualquier dato del laboratorio: «todo el historial» cuando el periodo no tiene inicio. */
const BEGINNING = '2000-01-01'

/** El servidor exige `from` y `to`; el filtro de la página puede no traerlos (abierto hasta hoy o desde siempre). */
export const movementsPeriod = (f: { from?: string; to?: string }, today: string) => ({ from: f.from ?? BEGINNING, to: f.to ?? today })

/** El servidor los da en orden cronológico; la pantalla muestra primero el más reciente. */
export const newestFirst = <T>(items: readonly T[]) => [...items].reverse()
