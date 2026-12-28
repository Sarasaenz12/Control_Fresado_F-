import { useEffect, useRef, useState } from 'react'
import { ALL_TEETH, toothName } from '../../domain/teeth'
import { createMouthScene, type MouthScene, type MouthView } from './mouthScene'

const VIEWS: { view: MouthView; label: string }[] = [
  { view: 'odontogram', label: 'Odontograma' },
  { view: 'front', label: 'Frente' },
  { view: 'side', label: 'De lado' },
  { view: 'open', label: 'Boca abierta' },
]
const HELP = 'Toca un diente para elegirlo.'
/** Se alcanza a ver la boca cerrada antes de abrirse en odontograma. */
const OPEN_AFTER_MS = 500

interface MouthProps {
  teeth: number[]
  onToggle: (tooth: number) => void
}

/** La boca en 3D. Los mismos dientes se pueden elegir con los números de abajo, sin verla. */
export default function Mouth({ teeth, onToggle }: MouthProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const numbers = useRef(new Map<number, HTMLElement>())
  const mouth = useRef<MouthScene | null>(null)
  const latest = useRef({ teeth, onToggle })
  latest.current = { teeth, onToggle }
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [progress, setProgress] = useState(0)
  const [view, setView] = useState<MouthView | null>('front')
  const [hovered, setHovered] = useState(0)

  useEffect(() => {
    const stop = new AbortController()
    let opening = 0
    createMouthScene(
      {
        canvas: canvas.current!,
        outerNumbers: numbers.current,
        onToggle: (tooth) => latest.current.onToggle(tooth),
        onHover: setHovered,
        onProgress: setProgress,
        onView: setView,
      },
      stop.signal,
    ).then(
      (scene) => {
        if (stop.signal.aborted) return scene.dispose()
        mouth.current = scene
        scene.select(latest.current.teeth)
        setStatus('ready')
        opening = window.setTimeout(() => scene.show('odontogram'), OPEN_AFTER_MS)
      },
      () => {
        if (!stop.signal.aborted) setStatus('failed')
      },
    )
    return () => {
      stop.abort()
      window.clearTimeout(opening)
      mouth.current?.dispose()
      mouth.current = null
    }
  }, [])
  useEffect(() => mouth.current?.select(teeth), [teeth])
  useEffect(() => mouth.current?.hover(hovered), [hovered])

  if (status === 'failed') return <p className="help">No se pudo mostrar la boca en 3D. Elige los dientes con los números.</p>
  return (
    <section className={view === 'odontogram' ? 'mouth flat' : 'mouth'} aria-label="Boca en 3D">
      <p className="tip" aria-live="polite">
        {hovered ? `${hovered} · ${toothName(hovered)}` : HELP}
      </p>
      <div className="stage">
        {/* Se elige con los números de abajo; aquí el teclado solo gira el modelo. */}
        <canvas ref={canvas} tabIndex={0} aria-label="Boca en 3D: flechas para girar, más y menos para acercar" />
        <p className="side right">
          Derecha
          <br />
          del paciente
        </p>
        <p className="side left">
          Izquierda
          <br />
          del paciente
        </p>
        {ALL_TEETH.map((tooth) => (
          <button
            key={tooth}
            ref={(el) => {
              if (el) numbers.current.set(tooth, el)
            }}
            type="button"
            className="num"
            tabIndex={-1}
            aria-hidden="true"
            data-on={teeth.includes(tooth) || undefined}
            onClick={() => onToggle(tooth)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setHovered(tooth)}
            onPointerLeave={() => setHovered(0)}
          >
            {tooth}
          </button>
        ))}
        {status === 'loading' && (
          <div className="loading">
            <span>Cargando la boca en 3D…</span>
            <progress max={1} value={progress} aria-label="Cargando la boca en 3D" />
          </div>
        )}
      </div>
      <div className="views" role="group" aria-label="Vista">
        {VIEWS.map((v) => (
          <button key={v.view} type="button" aria-pressed={v.view === view} disabled={status !== 'ready'} onClick={() => mouth.current?.show(v.view)}>
            {v.label}
          </button>
        ))}
      </div>
    </section>
  )
}
