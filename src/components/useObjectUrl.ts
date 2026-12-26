// ===== Dirección temporal de una imagen descargada =====
import { useEffect, useState } from 'react'

/** Se libera al cambiar de imagen o al salir. */
export function useObjectUrl(blob: Blob | undefined) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}
