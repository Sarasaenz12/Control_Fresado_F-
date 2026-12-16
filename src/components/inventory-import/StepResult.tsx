import { Archive, CheckCircle2, CircleSlash, FileSpreadsheet, Link2, PackagePlus } from 'lucide-react'
import { Button, Kpi } from '../ui'

export interface ImportResult {
  units: number
  created: number
  linked: number
  review: number
}

/** Paso 6: resultado de la importación. */
export function StepResult({ result, onExportReview }: { result: ImportResult; onExportReview: () => void }) {
  return (
    <div className="space-y-4 text-center">
      <CheckCircle2 className="mx-auto h-12 w-12 text-ok" />
      <h3 className="text-lg font-semibold">Inventario importado</h3>
      <div className="grid grid-cols-2 gap-2 text-left md:grid-cols-4">
        <Kpi label="Discos nuevos disponibles" value={result.units} icon={PackagePlus} tone="ok" />
        <Kpi label="Históricos registrados" value={result.created} icon={Archive} />
        <Kpi label="Vinculados a existentes" value={result.linked} icon={Link2} />
        <Kpi label="Pendientes de revisión" value={result.review} icon={CircleSlash} tone={result.review ? 'warn' : undefined} />
      </div>
      {result.review > 0 && (
        <Button icon={FileSpreadsheet} onClick={onExportReview}>
          Descargar filas pendientes de revisión
        </Button>
      )}
    </div>
  )
}
