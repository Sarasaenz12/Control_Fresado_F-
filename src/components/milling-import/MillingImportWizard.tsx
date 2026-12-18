import { useMemo, useState } from 'react'
import { FileText, CheckCircle2, AlertTriangle, CircleSlash, ArrowRight, ArrowLeft } from 'lucide-react'
import { readCsvText, readSpreadsheetFile } from '../../services/spreadsheet'
import { useApp } from '../../store/store'
import { Alert, Button, Kpi, Modal, Stepper } from '../ui'
import { DEMO_IMPORT_CSV } from '../../data/seed'
import { nowIso, uid } from '../../domain/labels'
import { wait } from '../../services/wait'
import {
  classifyMillingRows,
  millingImportPlan,
  missingMillingFields,
  suggestMillingMapping,
  type ImportSource,
  type MillingMapping,
  type MillingRowStatus,
} from '../../domain/millingImport'
import type { ImportBatch } from '../../models/types'
import { FileStep } from './FileStep'
import { ImportResult } from './ImportResult'
import { MappingStep } from './MappingStep'
import { PreviewTable } from './PreviewTable'
import { RowList } from './RowList'
import { SourceStep } from './SourceStep'

const STEPS = ['Origen', 'Archivo', 'Vista previa', 'Columnas', 'Validación', 'Duplicados', 'Confirmar', 'Resumen']

/** Asistente de importación del historial de fresados, paso a paso. */
export function MillingImportWizard({ onClose }: { onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [step, setStep] = useState(0)
  const [source, setSource] = useState<ImportSource>('sheets')
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [raw, setRaw] = useState<Record<string, string>[]>([])
  const [map, setMap] = useState<MillingMapping>({})
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const [result, setResult] = useState<ImportBatch | null>(null)

  const load = (rows: Record<string, string>[], name: string) => {
    if (!rows.length) {
      setErr('El archivo no contiene registros.')
      return
    }
    const hs = Object.keys(rows[0])
    setHeaders(hs)
    setRaw(rows)
    setFileName(name)
    setErr('')
    setMap(suggestMillingMapping(hs))
    setStep(2)
  }
  const loadDemo = async () => {
    setLoading(true)
    await wait(900)
    load(readCsvText(DEMO_IMPORT_CSV), source === 'sheets' ? 'Google Sheets · Fresados Camila (Forms) — demo' : 'historial_fresados_demo.csv')
    setLoading(false)
  }
  const onFile = async (f?: File) => {
    if (!f) return
    try {
      const [first] = await readSpreadsheetFile(f)
      load(first?.rows ?? [], f.name)
    } catch {
      setErr('No se pudo leer el archivo. Verifica que sea CSV o Excel válido.')
    }
  }

  const rows = useMemo(() => classifyMillingRows(s, raw, map), [raw, map, s])
  const count = (st: MillingRowStatus) => rows.filter((r) => r.status === st).length
  const missingMap = missingMillingFields(map)

  const commit = () => {
    const { records, batch } = millingImportPlan(rows, { source, fileName, now: nowIso(), newId: uid })
    act.commitImport(records, batch, [])
    setResult(batch)
    setStep(7)
    toast({ tone: 'ok', title: `${records.length} registros importados` })
  }

  const next = () => setStep(step + 1)
  const footer =
    step === 7 ? (
      <Button variant="primary" onClick={onClose}>
        Finalizar
      </Button>
    ) : (
      <>
        {step > 0 && step !== 2 && (
          <Button icon={ArrowLeft} onClick={() => setStep(step === 3 ? 2 : step - 1)}>
            Atrás
          </Button>
        )}
        {step === 2 && (
          <Button icon={ArrowLeft} onClick={() => setStep(1)}>
            Cambiar archivo
          </Button>
        )}
        {step === 0 && (
          <Button variant="primary" onClick={next}>
            Continuar <ArrowRight className="h-4 w-4" />
          </Button>
        )}
        {(step === 2 || step === 4 || step === 5) && (
          <Button variant="primary" onClick={next}>
            Continuar <ArrowRight className="h-4 w-4" />
          </Button>
        )}
        {step === 3 && (
          <Button variant="primary" disabled={missingMap.length > 0} onClick={next}>
            Validar datos <ArrowRight className="h-4 w-4" />
          </Button>
        )}
        {step === 6 && (
          <Button variant="primary" disabled={!count('valido')} onClick={commit}>
            Importar {count('valido')} registros
          </Button>
        )}
      </>
    )
  return (
    <Modal open onClose={onClose} title="Importar historial de fresados" size="xl" footer={footer} subtitle={<Stepper steps={STEPS} current={step} />}>
      {err && (
        <div className="mb-3">
          <Alert tone="bad">{err}</Alert>
        </div>
      )}
      {step === 0 && <SourceStep source={source} setSource={setSource} />}
      {step === 1 && <FileStep source={source} loading={loading} onDemo={loadDemo} onFile={onFile} />}
      {step === 2 && <PreviewTable fileName={fileName} headers={headers} raw={raw} />}
      {step === 3 && <MappingStep headers={headers} map={map} setMap={setMap} />}
      {step === 4 && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Kpi label="Registros encontrados" value={rows.length} icon={FileText} />
            <Kpi label="Válidos" value={count('valido')} icon={CheckCircle2} tone="ok" />
            <Kpi label="Incompletos" value={count('incompleto')} icon={CircleSlash} tone="warn" />
            <Kpi label="Con inconsistencias" value={count('revision')} icon={AlertTriangle} tone="bad" />
          </div>
          <RowList
            rows={rows.filter((r) => r.status === 'incompleto' || r.status === 'revision')}
            empty="Todos los registros tienen los campos obligatorios."
          />
        </div>
      )}
      {step === 5 && (
        <div className="space-y-3">
          <Alert tone="info" title={`${count('duplicado')} duplicados detectados`}>
            Los duplicados se omitirán. Los registros con inconsistencias quedarán pendientes de revisión y no se importarán hasta corregirse en el origen.
          </Alert>
          <RowList rows={rows.filter((r) => r.status === 'duplicado')} empty="No se encontraron duplicados." />
        </div>
      )}
      {step === 6 && (
        <div className="space-y-3">
          <p className="text-sm text-ink-2">
            Se importarán <b>{count('valido')}</b> registros de fresado histórico conservando su fecha original y procedencia (<b>{fileName}</b>). Los registros
            sin orden digital se guardarán como registros históricos, sin crear órdenes.
          </p>
          <RowList rows={rows.filter((r) => r.status === 'valido')} empty="" />
        </div>
      )}
      {step === 7 && result && <ImportResult result={result} />}
    </Modal>
  )
}
