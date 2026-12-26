// ===== Características de un disco: las de su referencia =====
import { useReferenceQuery } from '../../services/queries/inventory'

/** Mientras carga no dibuja nada: la medida corta ya está en el encabezado. */
export function DiscSpecs({ referenceId }: { referenceId: string }) {
  const r = useReferenceQuery(referenceId).data
  if (!r) return null
  const specs = [
    ['Material', r.material],
    ['Marca', r.brand],
    ['Tipo', r.discType],
    ['Color', r.color],
    ['Diámetro', `${r.diameter} mm`],
    ['Altura', `${r.height} mm`],
    ...(r.code ? [['Código', r.code]] : []),
  ]
  return (
    <dl aria-label="Características" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
      {specs.map(([label, value]) => (
        <div key={label} className="rounded-lg bg-canvas px-2.5 py-1.5">
          <dt className="text-xs text-ink-3">{label}</dt>
          <dd className="text-sm font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
