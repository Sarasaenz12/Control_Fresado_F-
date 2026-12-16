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
