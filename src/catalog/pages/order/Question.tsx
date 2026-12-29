// Piezas de las preguntas de un procedimiento.
import { useId, type ReactNode } from 'react'
import { MAX_QUANTITY, type Need } from '../../domain/questions'
import { IMAGE, type Crop, type Tone } from '../../../shared/shades'

interface QuestionProps {
  title: string
  help?: string
  error?: string
  children: ReactNode
}

export function Question({ title, help, error, children }: QuestionProps) {
  const id = useId()
  return (
    <section className="box question" aria-labelledby={id} data-invalid={error ? true : undefined}>
      <h2 id={id}>{title}</h2>
      {help && <p className="help">{help}</p>}
      {children}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

interface ChoicesProps<V extends string | boolean> {
  label: string
  options: { value: V; label: string; detail?: string | null }[]
  value: V | null
  onChange: (value: V) => void
}

/** Una sola respuesta entre varias. */
export function Choices<V extends string | boolean>({ label, options, value, onChange }: ChoicesProps<V>) {
  return (
    <div className="cards" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.detail && <small>{o.detail}</small>}
        </button>
      ))}
    </div>
  )
}

export const YES_NO = [
  { value: false, label: 'No' },
  { value: true, label: 'Sí' },
]

export const NEEDS: { value: Need; label: string; detail?: string }[] = [
  { value: 'NO', label: 'No' },
  { value: 'YES', label: 'Sí' },
  { value: 'DESIGN', label: 'Esperar el diseño', detail: 'VANTIA lo define y te envía el valor' },
]

/** Una parte de la imagen de la guía, al tamaño que tenga el recuadro. */
function Swatch({ image, crop }: { image: string; crop: Crop }) {
  const percent = (part: number, whole: number) => `${(part / whole) * 100}%`
  return (
    <span
      className="swatch"
      style={{
        aspectRatio: `${crop.width} / ${crop.height}`,
        backgroundImage: `url(${image})`,
        backgroundSize: `${percent(IMAGE.width, crop.width)} ${percent(IMAGE.height, crop.height)}`,
        backgroundPosition: `${percent(crop.x, IMAGE.width - crop.width)} ${percent(crop.y, IMAGE.height - crop.height)}`,
      }}
    />
  )
}

interface PaletteProps {
  label: string
  image: string
  tones: Tone[]
  value: string | null
  onChange: (value: string) => void
}

/** Los colores de una guía, cada uno con su muestra. */
export function Palette({ label, image, tones, value, onChange }: PaletteProps) {
  // «21 · Aguamarina» necesita más ancho que «A2».
  const named = tones.some((t) => t.value.length > 6)
  return (
    <div className={named ? 'palette named' : 'palette'} role="group" aria-label={label}>
      {tones.map((tone) => (
        <button key={tone.value} type="button" aria-pressed={tone.value === value} onClick={() => onChange(tone.value)}>
          <Swatch image={image} crop={tone.crop} />
          {tone.value}
        </button>
      ))}
    </div>
  )
}

interface StepperProps {
  label: string
  value: number | null
  onChange: (value: number | null) => void
}

/** Una cantidad: con los botones o escribiéndola. */
export function Stepper({ label, value, onChange }: StepperProps) {
  return (
    <div className="stepper">
      <button type="button" aria-label="Uno menos" onClick={() => onChange((value ?? 1) - 1)} disabled={(value ?? 1) <= 1}>
        −
      </button>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value ?? ''}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 2)
          onChange(digits ? Number(digits) : null)
        }}
      />
      <button type="button" aria-label="Uno más" onClick={() => onChange(Math.min(MAX_QUANTITY, (value ?? 0) + 1))}>
        +
      </button>
    </div>
  )
}
