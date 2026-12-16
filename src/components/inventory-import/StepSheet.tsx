import { Sheet } from 'lucide-react'
import { Select, cx } from '../ui'
import { SHEETS, type StateMode } from '../../domain/inventoryImport'

/** Paso 1: hoja de origen y cómo leer el estado de los discos. */
export function StepSheet({ sheet, onSheet, mode, onMode }: { sheet: string; onSheet: (id: string) => void; mode: StateMode; onMode: (m: StateMode) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <span className="label">Hoja de origen</span>
        <div className="grid gap-2 sm:grid-cols-2">
          {SHEETS.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => onSheet(x.id)}
              className={cx(
                'flex items-center gap-3 rounded-xl border p-3 text-left',
                sheet === x.id ? 'border-brand bg-brand-50' : 'border-line hover:border-brand/40',
              )}
            >
              <Sheet className="h-5 w-5 text-brand" />
              <span>
                <b className="text-sm">{x.label}</b>
                <span className="block text-xs text-ink-3">
                  {x.kind === 'nuevo' ? 'Discos nuevos recibidos (suman existencias)' : 'Discos entregados, en uso o retirados (no suman existencias)'}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className="label">Estado de los discos de esta hoja</span>
        <Select
          value={mode}
          onChange={(v) => onMode(v as StateMode)}
          options={[
            { value: 'columna', label: 'Leer de la columna «Estado» (recomendado)' },
            { value: 'disponible', label: 'Todos son discos nuevos disponibles' },
            { value: 'en_uso', label: 'Todos están en utilización' },
            { value: 'retirado', label: 'Todos están retirados' },
          ]}
          className="sm:w-96"
        />
        <p className="mt-1 text-xs text-ink-3">
          Si el estado no se puede leer ni elegir con certeza, la fila queda pendiente de revisión. Nunca se inventan fechas, números ni estados.
        </p>
      </div>
    </div>
  )
}
