import { useEffect, useState } from 'react'
import type { OrderStep } from './domain/cart'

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

/** Con `place`, la página recuerda lo que se estaba mirando: un producto o el carrito. */
const returningTo =
  (page: string) =>
  (place = '') =>
    place ? `${page}/${place}` : page
/** `place` de quien iba a continuar su pedido. */
export const FROM_CART = 'carrito'

export const PATHS = {
  home: '#/',
  product: (id: string) => `#/producto/${id}`,
  /** La vista que un doctor les muestra a sus pacientes, sin precios. */
  patients: returningTo('#/pacientes'),
  signIn: returningTo('#/entrar'),
  register: returningTo('#/crear-cuenta'),
  cart: '#/carrito',
  patient: '#/pedido/paciente',
  procedure: (lineId: string) => `#/pedido/${lineId}`,
  case: '#/pedido/archivos',
  details: '#/pedido/datos',
  summary: '#/pedido/resumen',
  sent: '#/pedido/enviado',
  account: '#/cuenta',
  myOrders: '#/mis-pedidos',
  myPayments: '#/mis-pagos',
  myOrder: (id: string) => `#/mis-pedidos/${id}`,
  forgot: '#/olvide-mi-clave',
  dataPolicy: '#/datos',
}

/** «Volver» de lo que vive dentro de la cuenta. */
export const TO_ACCOUNT = { href: PATHS.account, label: 'Mi cuenta' }

/** A dónde vuelve después de entrar. */
export const placePath = (place: string) => (place === FROM_CART ? PATHS.cart : place ? PATHS.product(place) : PATHS.home)

export const stepPath = (step: OrderStep) => (step.page === 'procedure' ? PATHS.procedure(step.lineId) : PATHS[step.page])

export function go(hash: string) {
  window.location.hash = hash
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
