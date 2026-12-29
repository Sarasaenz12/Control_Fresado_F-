// ===== El carrito de quien está mirando =====
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { cartFor, EMPTY_CART, newLine, type Cart, type CaseMethod, type ScanUse } from '../domain/cart'
import { checkFiles, isScan } from '../domain/caseFiles'
import type { OrderDetails } from '../domain/details'
import type { Answers } from '../domain/questions'
import { useSession } from '../session/SessionProvider'
import { loadCart, saveCart, type CaseFile, type FileBox } from './cartStorage'

interface CartValue {
  cart: Cart
  files: CaseFile[]
  /** Ya hay al menos un escaneo entre sus archivos. */
  hasScans: boolean
  add: (productId: string) => void
  remove: (lineId: string) => void
  answer: (lineId: string, answers: Answers, reviewed: boolean) => void
  setCaseMethod: (method: CaseMethod) => void
  setScanUse: (use: ScanUse) => void
  setDetails: (patch: Partial<OrderDetails>) => void
  /** Devuelve los motivos de los que no se pudieron agregar. */
  addFiles: (files: File[]) => string[]
  removeFile: (id: string) => void
  /** La clave de este envío: la misma mientras el pedido no cambie, para que reintentar no cree otra orden. */
  keyToSend: () => string
  /** Ya se envió: carrito y archivos salen de este aparato. */
  empty: () => void
}

const CartContext = createContext<CartValue | null>(null)

/** Se ordena por fecha. No usa `crypto.randomUUID`: no existe si la página se abre sin https. */
let sequence = 0
const nextId = () => `${Date.now()}-${String(sequence++).padStart(4, '0')}`

/** Un UUID. A mano por lo mismo: `getRandomValues` sí existe sin https. */
function newUuid() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  return [...bytes].map((b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0')).join('')
}

export function CartProvider({ fileBox, children }: { fileBox: FileBox; children: ReactNode }) {
  const { status, profile } = useSession()
  const [stored, setStored] = useState(loadCart)
  const [files, setFiles] = useState<CaseFile[]>([])
  const known = status === 'signedIn' || status === 'anonymous'
  const email = profile?.email ?? null
  const cart = useMemo(() => (known ? cartFor(stored, email) : stored), [stored, known, email])
  const foreign = known && stored.owner !== null && stored.owner !== email

  useEffect(() => {
    fileBox.load().then(setFiles, () => undefined)
  }, [fileBox])
  // Cerró sesión o entró otra persona: el pedido anterior se borra de este aparato, con sus archivos.
  useEffect(() => {
    if (!foreign) return
    setStored(cart)
    setFiles([])
    fileBox.clear().catch(() => undefined)
  }, [foreign, cart, fileBox])
  useEffect(() => {
    if (known) saveCart(cart)
  }, [known, cart])

  const change = useCallback((patch: (cart: Cart) => Partial<Cart>) => setStored((s) => ({ ...s, owner: email, requestKey: null, ...patch(s) })), [email])
  const value = useMemo<CartValue>(
    () => ({
      cart,
      files,
      hasScans: files.some(({ file }) => isScan(file.name)),
      add: (productId) => change((c) => ({ lines: [...c.lines, newLine(nextId(), productId)] })),
      remove: (lineId) => change((c) => ({ lines: c.lines.filter((l) => l.id !== lineId) })),
      answer: (lineId, answers, reviewed) => change((c) => ({ lines: c.lines.map((l) => (l.id === lineId ? { ...l, answers, reviewed } : l)) })),
      setCaseMethod: (caseMethod) => change(() => ({ caseMethod })),
      setScanUse: (scanUse) => change(() => ({ scanUse })),
      setDetails: (patch) => change((c) => ({ details: { ...c.details, ...patch } })),
      addFiles: (picked) => {
        const { accepted, rejected } = checkFiles(picked, files.length)
        const added = accepted.map((file) => ({ id: nextId(), file }))
        setFiles((current) => [...current, ...added])
        // Si el navegador no deja guardarlos, siguen aquí mientras la página esté abierta.
        for (const item of added) fileBox.save(item).catch(() => undefined)
        return rejected
      },
      removeFile: (id) => {
        setFiles((current) => current.filter((f) => f.id !== id))
        fileBox.remove(id).catch(() => undefined)
      },
      keyToSend: () => {
        const requestKey = cart.requestKey ?? newUuid()
        change(() => ({ requestKey }))
        return requestKey
      },
      empty: () => {
        change(() => ({ ...EMPTY_CART, owner: email }))
        setFiles([])
        fileBox.clear().catch(() => undefined)
      },
    }),
    [cart, files, change, fileBox, email],
  )
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartValue {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart debe usarse dentro de <CartProvider>.')
  return value
}
