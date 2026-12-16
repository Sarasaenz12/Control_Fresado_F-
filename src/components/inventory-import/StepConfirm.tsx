import { Alert } from '../ui'
import type { Row, RowStatus } from '../../domain/inventoryImport'

/** Paso 5: resumen antes de importar. */
export function StepConfirm({ rows, stockUnits, count }: { rows: Row[]; stockUnits: number; count: (st: RowStatus) => number }) {
  return (
    <div className="space-y-3">
      <Alert tone="info" title="Resumen antes de importar">
        <ul className="space-y-1">
          <li>
            • <b>{stockUnits}</b> discos nuevos se suman al inventario disponible.
          </li>
          <li>
            • <b>{rows.filter((r) => r.status === 'nuevo' && r.plan?.kind === 'disc').length}</b> discos históricos (en uso o retirados) se registran{' '}
            <b>sin sumar existencias</b>.
          </li>
          <li>
            • <b>{count('vincula')}</b> filas completan discos que ya tienen fresados en el aplicativo, sin duplicarlos.
          </li>
          <li>
            • <b>{count('duplicado')}</b> duplicados se omiten y <b>{count('revision')}</b> filas quedan pendientes de revisión (podrás descargarlas).
          </li>
        </ul>
      </Alert>
      <p className="text-xs text-ink-3">Cada disco conserva en sus observaciones la hoja, la fila y los valores originales.</p>
    </div>
  )
}
