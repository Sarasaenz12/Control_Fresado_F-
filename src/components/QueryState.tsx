// ===== Estados de una consulta al servidor: cargando, error, vacío y contenido =====
// Toda pantalla que lea de la API envuelve su contenido en `QueryState`, así los tres estados se ven igual en todas partes.
import React from 'react'
import { Inbox } from 'lucide-react'
import type { UseQueryResult } from '@tanstack/react-query'
import { ApiError } from '../services/api/errors'
import { Alert, Button, Empty, Spinner } from './ui'

/** Mensaje en español para mostrar de cualquier error de una consulta. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo cargar la información. Intenta de nuevo.'
}

export function QueryState<T>({
  query,
  isEmpty,
  emptyTitle = 'Sin resultados',
  emptyBody,
  loadingLabel = 'Cargando…',
  children,
}: {
  query: Pick<UseQueryResult<T>, 'data' | 'error' | 'isPending' | 'isError' | 'isFetching' | 'refetch'>
  /** Cuándo los datos, aunque hayan llegado, no tienen nada que mostrar (por defecto, una lista vacía). */
  isEmpty?: (data: T) => boolean
  emptyTitle?: string
  emptyBody?: string
  loadingLabel?: string
  children: (data: T) => React.ReactNode
}) {
  if (query.isPending) return <Spinner label={loadingLabel} />
  if (query.isError && query.data === undefined) {
    return (
      // El Alert de error ya se anuncia por sí mismo (role="alert").
      <div className="p-4">
        <Alert
          tone="bad"
          title="No se pudo cargar"
          action={
            <Button size="sm" onClick={() => void query.refetch()} disabled={query.isFetching}>
              Reintentar
            </Button>
          }
        >
          {errorMessage(query.error)}
        </Alert>
      </div>
    )
  }
  const data = query.data as T
  const empty = isEmpty ? isEmpty(data) : Array.isArray(data) && data.length === 0
  if (empty) return <Empty icon={Inbox} title={emptyTitle} body={emptyBody} />
  return (
    <>
      {query.isError && (
        <div className="px-4 pt-3" role="alert">
          <Alert tone="warn">No se pudo actualizar; se muestran los últimos datos. {errorMessage(query.error)}</Alert>
        </div>
      )}
      {children(data)}
    </>
  )
}
