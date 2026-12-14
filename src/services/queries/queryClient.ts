// ===== Capa de datos del servidor (TanStack Query) =====
// Caché, reintentos y estados de carga/error para todo lo que viene de la API. Cada módulo define sus claves y consultas
// en `src/services/queries/<módulo>.ts` (ver docs/arquitectura.md › «Capa de datos del servidor»).
import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '../api/errors'

/** Reintentos: solo cuando el fallo puede ser pasajero (sin red o error 5xx), hasta 2 veces. Un 4xx no cambia al repetirlo. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false
  if (error instanceof ApiError) return error.status === 0 || error.status >= 500
  return false
}

/** Espera creciente entre reintentos: 1 s, 2 s… con tope de 4 s. */
export const retryDelay = (attempt: number) => Math.min(1000 * 2 ** attempt, 4000)

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        retryDelay,
        // Los datos del laboratorio cambian poco en segundos: se reutilizan 30 s y se refrescan al volver a la pestaña.
        staleTime: 30_000,
        refetchOnWindowFocus: true,
      },
    },
  })
}
