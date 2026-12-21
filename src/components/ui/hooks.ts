import { useEffect, useState } from 'react'

export const cx = (...c: (string | number | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function useMedia(q: string) {
  const [m, setM] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return m
}

export const useIsMobile = () => useMedia('(max-width: 767px)')

/** El valor, pero solo cuando deja de cambiar durante `ms` (para no consultar al servidor en cada tecla). */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
