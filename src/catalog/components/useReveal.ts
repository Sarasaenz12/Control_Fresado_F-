import { useEffect, useRef } from 'react'

const STAGGER_MS = 90

/**
 * Las tarjetas aparecen una tras otra al deslizar, hacia arriba o hacia abajo. `shown` cambia cuando cambia la lista.
 * Las clases se ponen directo en la página: es solo un efecto y no vale la pena volver a dibujar la lista por él.
 */
export function useReveal<T extends HTMLElement>(shown: unknown) {
  const container = useRef<T>(null)
  useEffect(() => {
    const cards = [...(container.current?.children ?? [])] as HTMLElement[]
    if (!('IntersectionObserver' in window)) {
      cards.forEach((card) => card.classList.add('in'))
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        let turn = 0
        for (const { target, isIntersecting, boundingClientRect } of entries) {
          const card = target as HTMLElement
          card.style.transitionDelay = isIntersecting ? `${turn++ * STAGGER_MS}ms` : ''
          card.classList.toggle('in', isIntersecting)
          card.classList.toggle('arriba', !isIntersecting && boundingClientRect.top < 0)
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )
    cards.forEach((card) => observer.observe(card))
    return () => observer.disconnect()
  }, [shown])
  return container
}
