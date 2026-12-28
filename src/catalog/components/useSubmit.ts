import { useCallback, useState } from 'react'
import { toApiError } from '../../services/api/errors'

/** Un envío al servidor: si está en camino y, si falló, qué decirle a la persona. */
export function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (cause) {
      setError(toApiError(cause).message)
    } finally {
      setBusy(false)
    }
  }, [])
  return { busy, error, run }
}
