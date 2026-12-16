// ===== Asistente de importación del inventario histórico (hojas de Camila) =====
import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react'
import type { ImportBatch } from '../../models/types'
import { useApp } from '../../store/store'
import { Button, Modal, Stepper } from '../ui'
import { addSheet, newWorkbook, readCsvText, readSpreadsheetFile, saveWorkbook } from '../../services/spreadsheet'
import { wait } from '../../services/wait'
import { DEMO_NUEVO_CSV, DEMO_SALIDA_CSV } from '../../data/importDemo'
import { nowIso, today, uid } from '../../domain/labels'
import {
  SHEETS,
  buildImportCommit,
  idsNeeded,
  suggestMapping,
  validateImportRows,
  type F,
  type Row,
  type RowStatus,
  type StateMode,
} from '../../domain/inventoryImport'
import { StepSheet } from './StepSheet'
import { StepFile } from './StepFile'
import { StepColumns } from './StepColumns'
import { StepValidation } from './StepValidation'
import { StepConfirm } from './StepConfirm'
import { StepResult, type ImportResult } from './StepResult'

const STEPS = ['Hoja', 'Archivo', 'Columnas', 'Validación', 'Confirmar', 'Resumen']

export function InventoryImportWizard({ onClose }: { onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [step, setStep] = useState(0)
  const [sheet, setSheet] = useState(SHEETS[0].id)
  const current = SHEETS.find((x) => x.id === sheet)!
  const kind = current.kind
  const [mode, setMode] = useState<StateMode>('columna')
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [raw, setRaw] = useState<Record<string, string>[]>([])
  const [map, setMap] = useState<Partial<Record<F, string>>>({})
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const [result, setResult] = useState<(ImportBatch & ImportResult & { reviewRows: Row[] }) | null>(null)

  const load = (rows: Record<string, string>[], name: string) => {
    if (!rows.length) return setErr('El archivo no contiene filas.')
    const hs = Object.keys(rows[0])
    setHeaders(hs)
    setRaw(rows)
    setFileName(name)
    setMap(suggestMapping(hs))
    setErr('')
    setStep(2)
  }
  const loadDemo = async () => {
    setLoading(true)
    await wait(700)
    load(readCsvText(kind === 'nuevo' ? DEMO_NUEVO_CSV : DEMO_SALIDA_CSV), `Inventario Camila · ${current.file} (demo)`)
    setLoading(false)
  }
  const onFile = async (f?: File) => {
    if (!f) return
    try {
      const sheets = await readSpreadsheetFile(f)
      const picked = sheets.find((x) => x.name.toLowerCase() === current.file.toLowerCase()) ?? sheets[0]
      if (!picked) throw new Error('El archivo no tiene hojas')
      load(picked.rows, `${f.name} · ${picked.name}`)
    } catch {
      setErr('No se pudo leer el archivo. Verifica que sea CSV o Excel válido.')
    }
  }

  // Validación: nunca se inventan fechas, números ni estados (ver domain/inventoryImport)
  const rows = useMemo(() => validateImportRows(s, raw, map, mode, kind), [raw, map, mode, kind, s])
  const count = (st: RowStatus) => rows.filter((r) => r.status === st).length
  const stockUnits = rows.filter((r) => r.status === 'nuevo' && r.plan?.kind === 'stock').reduce((a, r) => a + (r.plan as { qty: number }).qty, 0)

  const commit = () => {
    const ids = act.nextUnits(idsNeeded(rows))
    const c = buildImportCommit(s, rows, ids, current.file, nowIso(), today())
    const imported = rows.filter((r) => (r.status === 'nuevo' || r.status === 'vincula') && r.plan).length
    const reviewRows = rows.filter((r) => r.status === 'revision')
    const batch: ImportBatch = {
      id: uid('IMP'),
      at: nowIso(),
      source: `Inventario · ${current.label}`,
      fileName,
      found: rows.length,
      valid: imported,
      duplicates: count('duplicado'),
      incomplete: 0,
      imported,
      review: reviewRows.length,
    }
    act.commitInventoryImport({ discs: c.discs, updates: c.updates, movements: c.movements, batch })
    setResult({ ...batch, units: c.units, linked: c.linked, created: c.created, reviewRows })
    toast({ tone: 'ok', title: 'Importación de inventario completada', body: `${imported} filas importadas · ${reviewRows.length} en revisión` })
    setStep(5)
  }
  const exportReview = () => {
    if (!result) return
    const wb = newWorkbook()
    addSheet(
      wb,
      'Pendientes de revisión',
      result.reviewRows.map((r) => ({ Fila: r.i + 2, Motivo: r.issues.join(' · '), ...r.raw })),
    )
    void saveWorkbook(wb, `inventario_revision_${today()}.xlsx`)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Importar inventario histórico"
      subtitle="Hojas de control de discos de Camila"
      size="xl"
      footer={
        step === 5 ? (
          <Button variant="primary" onClick={onClose}>
            Cerrar
          </Button>
        ) : (
          <>
            {step > 0 && (
              <Button icon={ArrowLeft} onClick={() => setStep(step === 2 ? 1 : step - 1)}>
                Atrás
              </Button>
            )}
            <span className="flex-1" />
            {step === 0 && (
              <Button variant="primary" icon={ArrowRight} onClick={() => setStep(1)}>
                Continuar
              </Button>
            )}
            {step === 2 && (
              <Button variant="primary" icon={ArrowRight} disabled={!map.referencia && !map.numero} onClick={() => setStep(3)}>
                Validar filas
              </Button>
            )}
            {step === 3 && (
              <Button variant="primary" icon={ArrowRight} disabled={!count('nuevo') && !count('vincula')} onClick={() => setStep(4)}>
                Continuar
              </Button>
            )}
            {step === 4 && (
              <Button variant="primary" icon={CheckCircle2} onClick={commit}>
                Importar {count('nuevo') + count('vincula')} filas
              </Button>
            )}
          </>
        )
      }
    >
      <div className="mb-5">
        <Stepper steps={STEPS} current={step} />
      </div>
      {step === 0 && <StepSheet sheet={sheet} onSheet={setSheet} mode={mode} onMode={setMode} />}
      {step === 1 && <StepFile loading={loading} err={err} sheetFile={current.file} onDemo={loadDemo} onFile={onFile} />}
      {step === 2 && <StepColumns fileName={fileName} headers={headers} raw={raw} map={map} onMap={setMap} />}
      {step === 3 && <StepValidation s={s} rows={rows} count={count} />}
      {step === 4 && <StepConfirm rows={rows} stockUnits={stockUnits} count={count} />}
      {step === 5 && result && <StepResult result={result} onExportReview={exportReview} />}
    </Modal>
  )
}
