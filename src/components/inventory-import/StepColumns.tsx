import { Select } from '../ui'
import { FIELDS, type F } from '../../domain/inventoryImport'

/** Paso 3: correspondencia entre las columnas del archivo y los campos. */
export function StepColumns({
  fileName,
  headers,
  raw,
  map,
  onMap,
}: {
  fileName: string
  headers: string[]
  raw: Record<string, string>[]
  map: Partial<Record<F, string>>
  onMap: (m: Partial<Record<F, string>>) => void
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-2">
        <b>{fileName}</b> · {raw.length} filas · {headers.length} columnas. Revisa la correspondencia sugerida.
      </p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {FIELDS.map((f) => (
          <label key={f.id}>
            <span className="label">{f.label}</span>
            <Select
              value={map[f.id] ?? ''}
              onChange={(v) => onMap({ ...map, [f.id]: v || undefined })}
              placeholder="— No importar —"
              options={headers.map((h) => ({ value: h, label: h }))}
            />
          </label>
        ))}
      </div>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-canvas text-left">
              {headers.map((h) => (
                <th key={h} className="whitespace-nowrap px-2 py-1.5">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {raw.slice(0, 4).map((r, i) => (
              <tr key={i} className="border-t border-line">
                {headers.map((h) => (
                  <td key={h} className="whitespace-nowrap px-2 py-1.5">
                    {r[h]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
