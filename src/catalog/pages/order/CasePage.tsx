import { useState } from 'react'
import { useCart } from '../../cart/CartProvider'
import { FileDrop } from '../../components/FileDrop'
import { asksScanUse, caseMethods, caseProblem, stepAfter, type CaseMethod, type OrderLine, type ScanUse } from '../../domain/cart'
import { fileSize } from '../../domain/caseFiles'
import { go, PATHS, stepPath } from '../../router'
import { OrderFrame } from './OrderFrame'
import { Choices, Question } from './Question'

const METHODS: { value: CaseMethod; label: string; detail: string }[] = [
  { value: 'DIGITAL', label: 'Archivos STL', detail: 'Los subes aquí' },
  { value: 'PHYSICAL', label: 'Modelo físico', detail: 'Lo llevas o lo envías a VANTIA' },
  { value: 'BOTH', label: 'STL y modelo físico', detail: 'Subes los STL y nos llega el modelo' },
  { value: 'NONE', label: 'Ni STL ni modelo', detail: 'Este servicio no los necesita' },
]
const SCAN_USES: { value: ScanUse; label: string; detail: string }[] = [
  { value: 'DESIGN', label: 'STL para diseño', detail: 'VANTIA hace el diseño' },
  { value: 'MILLING', label: 'STL para fresado', detail: 'El diseño ya está listo para fresar' },
]
const PHOTOS = { title: 'Fotos o radiografías', help: 'Opcional: lo que nos ayude a planear el trabajo.' }
const SCANS = {
  title: 'Sube tus archivos STL',
  help: 'Arcada superior, arcada inferior y registro de mordida. También puedes subir fotos. Son obligatorios: tu caso pasa a producción apenas llega.',
}
const UPLOAD: Record<CaseMethod, { title: string; help: string }> = {
  DIGITAL: SCANS,
  BOTH: SCANS,
  PHYSICAL: PHOTOS,
  NONE: PHOTOS,
}

/** Cómo llega el caso: los archivos del escáner o el modelo físico. */
export function CasePage({ lines }: { lines: OrderLine[] }) {
  const { cart, files, hasScans, setCaseMethod, setScanUse, addFiles, removeFile } = useCart()
  const [rejected, setRejected] = useState<string[]>([])
  const [warned, setWarned] = useState(false)
  const methods = caseMethods(lines)
  // Lo que eligió puede dejar de servir si después cambió sus respuestas.
  const method = cart.caseMethod && methods.includes(cart.caseMethod) ? cart.caseMethod : null
  const withUse = asksScanUse(cart, lines)
  const last = lines.filter((l) => l.product).at(-1)
  const problem = caseProblem(cart, lines, hasScans)
  const next = () => {
    if (problem) return setWarned(true)
    go(stepPath(stepAfter({ page: 'case' }, cart, lines, hasScans)))
  }
  return (
    <OrderFrame
      eyebrow="Tu caso"
      title="¿Qué nos vas a enviar?"
      back={last ? { href: PATHS.procedure(last.id), label: 'Anterior' } : { href: PATHS.cart, label: 'Carrito' }}
    >
      <Question title="Elige cómo llega tu caso" error={warned && problem === 'METHOD' ? 'Elige una opción.' : undefined}>
        <Choices
          label="Cómo llega tu caso"
          options={METHODS.filter((m) => methods.includes(m.value))}
          value={method}
          onChange={(m) => {
            setCaseMethod(m)
            setWarned(false)
          }}
        />
      </Question>
      {withUse && (
        <Question title="¿Para qué son tus STL?" error={warned && problem === 'USE' ? 'Dinos si son para diseño o para fresado.' : undefined}>
          <Choices label="Para qué son tus STL" options={SCAN_USES} value={cart.scanUse} onChange={setScanUse} />
        </Question>
      )}
      {method && (
        <Question
          title={UPLOAD[method].title}
          help={UPLOAD[method].help}
          error={warned && problem === 'SCANS' ? 'Sube al menos un archivo STL para continuar.' : undefined}
        >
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
          {withUse && cart.scanUse === 'MILLING' && (
            <p className="help">Al enviar tus STL asumes la responsabilidad del diseño, sellado, estabilidad y función.</p>
          )}
        </Question>
      )}
      <div className="bottom">
        <button type="button" className="btn" onClick={next}>
          Continuar
        </button>
      </div>
    </OrderFrame>
  )
}
