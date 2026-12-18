import { Minus, Plus } from 'lucide-react'

/** Cantidad fresada con botones de restar y sumar; nunca baja de 0. */
export function QtyStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex h-11 items-center rounded-xl border border-line bg-surface">
      <button
        onClick={() => onChange(Math.max(0, value - 1))}
        className="flex h-full w-12 items-center justify-center text-ink-2 hover:text-brand"
        aria-label="Restar"
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="number"
        min={0}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(Math.max(0, Math.floor(+e.target.value || 0)))}
        className="h-full w-14 border-x border-line text-center text-lg font-semibold outline-none"
        aria-label="Cantidad fresada"
      />
      <button onClick={() => onChange(value + 1)} className="flex h-full w-12 items-center justify-center text-ink-2 hover:text-brand" aria-label="Sumar">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  )
}
