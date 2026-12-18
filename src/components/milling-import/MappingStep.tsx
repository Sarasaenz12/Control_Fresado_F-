import { Alert, Select, cx } from '../ui'
import { MILLING_FIELDS, missingMillingFields, type MillingMapping } from '../../domain/millingImport'

/** Paso 4: relacionar las columnas del archivo con los campos del aplicativo. */
export function MappingStep({ headers, map, setMap }: { headers: string[]; map: MillingMapping; setMap: (m: MillingMapping) => void }) {
  const missingMap = missingMillingFields(map)
  return (
    <div>
      <p className="mb-3 text-sm text-ink-2">Relaciona las columnas del archivo con los campos del aplicativo. Se sugirieron automáticamente.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {MILLING_FIELDS.map((f) => (
          <div key={f.id} className="flex items-center gap-3 rounded-xl border border-line p-2.5">
            <span className="w-44 text-sm font-medium">
              {f.label}
              {f.required && <span className="text-bad"> *</span>}
            </span>
            <Select
              value={map[f.id] ?? ''}
              onChange={(v) => setMap({ ...map, [f.id]: v || undefined })}
              placeholder="— No importar —"
              options={headers.map((h) => ({ value: h, label: h }))}
              className={cx('flex-1', map[f.id] && 'border-ok/50')}
            />
          </div>
        ))}
      </div>
      {missingMap.length > 0 && (
        <div className="mt-3">
          <Alert tone="warn">Faltan campos obligatorios: {missingMap.map((f) => f.label).join(', ')}.</Alert>
        </div>
      )}
    </div>
  )
}
