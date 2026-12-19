// ===== Resumen de existencias que da el servidor: los KPI de la cabecera del inventario (puro) =====

interface StockCounts {
  available: number
  inUse: number
  retired: number
  /** Lo calcula el servidor con el mínimo de la referencia (o el general). */
  lowStock: boolean
}

/** Mismas cifras que `inventoryKpis` del modo local: una referencia sin disponibles cuenta como agotada, no como baja. */
export function stockKpis(rows: StockCounts[]) {
  const sum = (f: (r: StockCounts) => number) => rows.reduce((a, r) => a + f(r), 0)
  return {
    disponibles: sum((r) => r.available),
    uso: sum((r) => r.inUse),
    retirados: sum((r) => r.retired),
    bajo: rows.filter((r) => r.available > 0 && r.lowStock).length,
    agotado: rows.filter((r) => r.available <= 0).length,
  }
}
