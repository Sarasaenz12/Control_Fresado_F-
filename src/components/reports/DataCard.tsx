import { Card, cx } from '../ui'

/** Tabla de datos de un reporte; las columnas sin título no se muestran. */
export function DataCard({ headers, rows }: { headers: string[]; rows: (string | number)[][] }) {
  return (
    <Card title="Tabla de datos" pad={false}>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="border-b border-line bg-canvas/60">
            <tr>
              {headers.filter(Boolean).map((h, i) => (
                <th key={h} className={cx('th', i > 0 && 'text-right')}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {rows.length ? (
              rows.map((r, i) => (
                <tr key={i}>
                  {r.slice(0, headers.filter(Boolean).length).map((c, j) => (
                    <td key={j} className={cx('td', j > 0 && 'text-right tabular-nums', j === 1 && 'font-semibold')}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td className="td text-center text-ink-3" colSpan={headers.length}>
                  Sin datos con los filtros seleccionados
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
