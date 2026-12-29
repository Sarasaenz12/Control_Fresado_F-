import { lazy, Suspense, useState } from 'react'
import { parseTeeth, QUADRANTS, teethLabel, toggleTooth, toothName } from '../../../shared/teeth'
import { NoMouth } from './NoMouth'

// La boca pesa: solo se baja cuando hay que elegir dientes. Si no llega, el pedido sigue con los números.
const Mouth = lazy(() => import('./Mouth').catch(() => ({ default: NoMouth })))

interface ToothPickerProps {
  /** Para los lectores de pantalla: qué dientes se están eligiendo. */
  label: string
  teeth: number[]
  onChange: (teeth: number[]) => void
  /** Con la boca en 3D; sin ella, solo los números. */
  mouth?: boolean
}

/** Elegir dientes: en la boca, con los números o escribiéndolos. Las tres maneras son lo mismo. */
export function ToothPicker({ label, teeth, onChange, mouth = false }: ToothPickerProps) {
  const [text, setText] = useState<string | null>(null)
  const unknown = text === null ? [] : parseTeeth(text).unknown
  const toggle = (tooth: number) => {
    setText(null)
    onChange(toggleTooth(teeth, tooth))
  }
  return (
    <div className="teeth" role="group" aria-label={label}>
      {mouth && (
        <Suspense fallback={<p className="help">Cargando la boca en 3D…</p>}>
          <Mouth teeth={teeth} onToggle={toggle} />
        </Suspense>
      )}
      <div className="quadrants">
        {QUADRANTS.map((q) => (
          <div key={q.label}>
            <p>{q.label}</p>
            <div className="row">
              {q.teeth.map((tooth) => (
                <button
                  key={tooth}
                  type="button"
                  aria-pressed={teeth.includes(tooth)}
                  aria-label={`${tooth}, ${toothName(tooth)}`}
                  title={toothName(tooth)}
                  onClick={() => toggle(tooth)}
                >
                  {tooth}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="typed">
        <input
          aria-label={`${label}: también puedes escribirlos`}
          placeholder="O escríbelos: 11, 21 o 13-23"
          autoComplete="off"
          value={text ?? teethLabel(teeth)}
          onChange={(e) => {
            setText(e.target.value)
            onChange(parseTeeth(e.target.value).teeth)
          }}
          onBlur={() => unknown.length === 0 && setText(null)}
        />
        <button type="button" className="btn alt" disabled={teeth.length === 0 && !text} onClick={() => (setText(null), onChange([]))}>
          Limpiar
        </button>
      </div>
      {unknown.length > 0 && (
        <p className="err" role="status">
          No existe: {unknown.join(', ')}. Van de 11 a 18, 21 a 28, 31 a 38 y 41 a 48.
        </p>
      )}
    </div>
  )
}
