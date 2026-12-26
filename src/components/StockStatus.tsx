// ===== Estado de las existencias de una referencia: disponible, stock bajo o agotado =====
import { Badge } from './ui'

export function StockStatus({ row }: { row: { available: number; lowStock: boolean } }) {
  if (row.available <= 0)
    return (
      <Badge tone="bad" dot>
        Agotado
      </Badge>
    )
  if (row.lowStock)
    return (
      <Badge tone="warn" dot>
        Stock bajo
      </Badge>
    )
  return (
    <Badge tone="ok" dot>
      Disponible
    </Badge>
  )
}
