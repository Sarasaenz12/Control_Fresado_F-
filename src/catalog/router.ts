import { useEffect, useState } from 'react'

/** Las páginas van después de `#`: así los códigos de los correos no llegan al servidor que entrega la página. */
const read = () => {
  const [page = '', param = ''] = window.location.hash.replace(/^#\/?/, '').split('/')
  return { page, param }
}

export function useRoute() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const update = () => setRoute(read())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return route
}

/** Con `productId`, la página recuerda el producto que se estaba mirando. */
const returningTo =
  (page: string) =>
  (productId = '') =>
    productId ? `${page}/${productId}` : page

export const PATHS = {
  home: '#/',
  product: (id: string) => `#/producto/${id}`,
  /** La vista que un doctor les muestra a sus pacientes, sin precios. */
  patients: returningTo('#/pacientes'),
  signIn: returningTo('#/entrar'),
  register: returningTo('#/crear-cuenta'),
  account: '#/cuenta',
  forgot: '#/olvide-mi-clave',
  dataPolicy: '#/datos',
}

/** Cambia de página sin dejar la actual en el historial: un enlace de un solo uso no se vuelve a abrir con «Atrás». */
export function replaceRoute(hash: string) {
  window.location.replace(hash)
}

/** Al abrir una página se empieza desde arriba. Con llaves: en Chrome `scrollTo` devuelve algo que React no espera. */
export function useStartAtTop() {
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
}
