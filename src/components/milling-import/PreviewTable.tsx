/** Paso 3: primeras 50 filas tal como vienen del archivo; las celdas vacías se marcan. */
export function PreviewTable({ fileName, headers, raw }: { fileName: string; headers: string[]; raw: Record<string, string>[] }) {
  return (
    <div>
      <p className="mb-2 text-sm text-ink-2">
        <b>{fileName}</b> · {raw.length} registros encontrados · {headers.length} columnas
      </p>
      <div className="max-h-[50vh] overflow-auto rounded-xl border border-line">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-canvas">
            <tr>
              <th className="th">#</th>
              {headers.map((h) => (
                <th key={h} className="th">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {raw.slice(0, 50).map((r, i) => (
              <tr key={i}>
                <td className="td text-ink-3">{i + 2}</td>
                {headers.map((h) => (
                  <td key={h} className="td">
                    {r[h] || <span className="text-bad">vacío</span>}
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
