// ===== Dónde vive el carrito mientras se arma: en este aparato. Nada sale hasta enviar el pedido =====
import { createStore, del, entries, set, clear } from 'idb-keyval'
import { EMPTY_CART, type Cart } from '../domain/cart'
import { EMPTY_DETAILS, withoutPatient } from '../domain/details'
import { EMPTY_ANSWERS } from '../domain/questions'

const KEY = 'vantia-carrito'

export function loadCart(): Cart {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '') as Cart
    // Un carrito guardado antes de agregar una pregunta nueva la trae sin responder.
    return {
      ...EMPTY_CART,
      ...saved,
      details: { ...EMPTY_DETAILS, ...saved.details },
      lines: saved.lines.map((l) => ({ ...l, answers: { ...EMPTY_ANSWERS, ...l.answers } })),
    }
  } catch {
    return EMPTY_CART
  }
}

export function saveCart(cart: Cart) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...cart, details: withoutPatient(cart.details) }))
  } catch {
    // Sin espacio o en modo privado: el carrito dura mientras la página esté abierta.
  }
}

export interface CaseFile {
  id: string
  file: File
}

/** Los archivos pesan demasiado para ir con el carrito: van en la base de datos del navegador. */
export interface FileBox {
  load: () => Promise<CaseFile[]>
  save: (item: CaseFile) => Promise<void>
  remove: (id: string) => Promise<void>
  clear: () => Promise<void>
}

export function createFileBox(): FileBox {
  const store = createStore('vantia-pedido', 'archivos')
  return {
    load: async () => (await entries<string, File>(store)).map(([id, file]) => ({ id, file })).sort((a, b) => a.id.localeCompare(b.id)),
    save: ({ id, file }) => set(id, file, store),
    remove: (id) => del(id, store),
    clear: () => clear(store),
  }
}
