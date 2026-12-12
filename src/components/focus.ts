import type { KeyboardEvent } from 'react'

/**
 * Ref callback que enfoca el elemento al montarse. Reemplaza al atributo `autoFocus` (que degrada la accesibilidad
 * al enfocar sin que el usuario lo pida): se usa solo donde abrir un diálogo o una pantalla ya espera escribir.
 * Es una función estable: React la llama una vez al montar, no en cada render.
 */
export const focusOnMount = (el: HTMLElement | null) => el?.focus()

/** Lo que hace un clic, pero con teclado: Enter o espacio activan un elemento que no es un botón nativo. */
export function activateOnKey(action: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      action()
    }
  }
}
