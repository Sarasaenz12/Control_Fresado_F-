import { useEffect, useState } from 'react'

/** Las páginas van después de `#`: así los códigos de los correos no llegan al servidor que entrega la página. */
const read = () => {
  const [page = '', param = ''] = window.location.hash.replace(/^#\/?/, '').split('/')
  return { page, param }
}

export function useRoute() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const update = () => {
      setRoute(read())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return route
}

export const PATHS = {
  home: '#/',
  register: '#/crear-cuenta',
  forgot: '#/olvide-mi-clave',
  dataPolicy: '#/datos',
}

/** Cambia de página sin dejar la actual en el historial: un enlace de un solo uso no se vuelve a abrir con «Atrás». */
export function replaceRoute(hash: string) {
  window.location.replace(hash)
}
