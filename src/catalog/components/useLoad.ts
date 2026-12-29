import { useCallback, useEffect, useState } from 'react'
import { toApiError } from '../../services/api/errors'

interface Loaded<T> {
  /** De qué petición son: si cambia lo que se pide, lo anterior ya no sirve. */
  from: (() => Promise<T>) | null
  data: T | null
  error: string | null
}

/** Pide algo al servidor al abrir. `load` debe ser estable; `retry` lo pide otra vez sin borrar lo que ya se ve. */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<Loaded<T>>({ from: null, data: null, error: null })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    load().then(
      (data) => current && setState({ from: load, data, error: null }),
      (cause: unknown) => current && setState((s) => ({ from: load, data: s.from === load ? s.data : null, error: toApiError(cause).message })),
    )
    return () => {
      current = false
    }
  }, [load, attempt])
  const retry = useCallback(() => {
    setState((s) => ({ ...s, error: null }))
    setAttempt((n) => n + 1)
  }, [])
  const mine = state.from === load
  return { data: mine ? state.data : null, error: mine ? state.error : null, retry }
}
