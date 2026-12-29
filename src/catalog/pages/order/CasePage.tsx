import { useState } from 'react'
import { useCart } from '../../cart/CartProvider'
import { FileDrop } from '../../components/FileDrop'
import { stepAfter, type CaseMethod, type OrderLine } from '../../domain/cart'
import { fileSize, isScan } from '../../domain/caseFiles'
import { go, PATHS, stepPath } from '../../router'
import { OrderFrame } from './OrderFrame'
import { Choices, Question } from './Question'

const METHODS: { value: CaseMethod; label: string; detail: string }[] = [
  { value: 'DIGITAL', label: 'Archivos STL', detail: 'Los subes aquí' },
  { value: 'PHYSICAL', label: 'Modelo físico', detail: 'Lo llevas o lo envías a VANTIA' },
]
const UPLOAD = {
  DIGITAL: {
    title: 'Sube tus archivos STL',
    help: 'Arcada superior, arcada inferior y registro de mordida. También puedes subir fotos. Si aún no los tienes, los subes después en «Mis pedidos».',
  },
  PHYSICAL: { title: 'Fotos o radiografías', help: 'Opcional: lo que nos ayude a planear el trabajo.' },
}

/** Cómo llega el caso: los archivos del escáner o el modelo físico. */
export function CasePage({ lines }: { lines: OrderLine[] }) {
  const { cart, files, setCaseMethod, addFiles, removeFile } = useCart()
  const [rejected, setRejected] = useState<string[]>([])
  const [warned, setWarned] = useState(false)
  const method = cart.caseMethod
  const last = lines.filter((l) => l.product).at(-1)
  const withoutScans = method === 'DIGITAL' && !files.some(({ file }) => isScan(file.name))
  const next = () => {
    if (!method || (withoutScans && !warned)) return setWarned(true)
    go(stepPath(stepAfter({ page: 'case' }, cart, lines)))
  }
  return (
    <OrderFrame
      eyebrow="Tu caso"
      title="¿Qué nos vas a enviar?"
      back={last ? { href: PATHS.procedure(last.id), label: 'Anterior' } : { href: PATHS.cart, label: 'Carrito' }}
    >
      <Question title="Elige cómo llega tu caso" error={warned && !method ? 'Elige una de las dos.' : undefined}>
        <Choices
          label="Cómo llega tu caso"
          options={METHODS}
          value={method}
          onChange={(m) => {
            setCaseMethod(m)
            setWarned(false)
          }}
        />
      </Question>
      {method && (
        <Question title={UPLOAD[method].title} help={UPLOAD[method].help}>
          <FileDrop rejected={rejected} onFiles={(chosen) => setRejected(addFiles(chosen))} />
          {files.length > 0 && (
            <ul className="files" aria-label="Archivos elegidos">
              {files.map(({ id, file }) => (
                <li key={id}>
                  <span>{file.name}</span>
                  <small>{fileSize(file.size)}</small>
                  <button type="button" className="quiet" aria-label={`Quitar ${file.name}`} onClick={() => removeFile(id)}>
                    Quitar
                  </button>
                </li>
              ))}
            </ul>
          )}
          {method === 'DIGITAL' && <p className="help">Al enviar tus STL asumes la responsabilidad del diseño, sellado, estabilidad y función.</p>}
        </Question>
      )}
      <div className="bottom">
        {warned && withoutScans && (
          <p className="notice" role="alert">
            Todavía no has subido ningún STL. Puedes continuar y subirlos después en «Mis pedidos».
          </p>
        )}
        <button type="button" className="btn" onClick={next}>
          {warned && withoutScans ? 'Continuar sin los STL' : 'Continuar'}
        </button>
      </div>
    </OrderFrame>
  )
}
