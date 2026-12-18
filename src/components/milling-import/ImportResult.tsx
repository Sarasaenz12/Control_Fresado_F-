import { FileText, CheckCircle2, AlertTriangle, Copy, CircleSlash, Upload } from 'lucide-react'
import { Kpi } from '../ui'
import type { ImportBatch } from '../../models/types'

/** Paso final: cifras del lote importado. */
export function ImportResult({ result }: { result: ImportBatch }) {
  return (
    <div className="py-2">
      <div className="mb-5 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-ok" />
        <p className="mt-2 text-lg font-semibold">Importación completada</p>
        <p className="text-sm text-ink-2">Las estadísticas y el detalle de cada disco ya incluyen los registros importados.</p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Kpi label="Registros encontrados" value={result.found} icon={FileText} />
        <Kpi label="Registros válidos" value={result.valid} icon={CheckCircle2} tone="ok" />
        <Kpi label="Duplicados" value={result.duplicates} icon={Copy} />
        <Kpi label="Incompletos" value={result.incomplete} icon={CircleSlash} tone="warn" />
        <Kpi label="Importados" value={result.imported} icon={Upload} tone="ok" />
        <Kpi label="Pendientes de revisión" value={result.review} icon={AlertTriangle} tone="bad" />
      </div>
    </div>
  )
}
