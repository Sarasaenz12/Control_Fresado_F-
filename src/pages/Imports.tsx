// ===== Asistente de importación de historial de fresados =====
import React, { useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  Sheet,
  FileSpreadsheet,
  FileText,
  UploadCloud,
  CheckCircle2,
  AlertTriangle,
  Copy,
  CircleSlash,
  ArrowRight,
  ArrowLeft,
  Upload,
  Loader2,
  History,
} from 'lucide-react'
import type { MillingRecord } from '../models/types'
import { useApp } from '../store/store'
import { Alert, Badge, Button, Card, Empty, Kpi, Modal, PageHeader, Select, Stepper, cx } from '../components/ui'
import { DEMO_IMPORT_CSV } from '../data/seed'
import { fdatetime, nowIso, uid } from '../domain/labels'
import { normalizeDisc } from '../components/DiscPicker'
import { activateOnKey } from '../components/focus'
import { wait } from '../services/auth'
import { InventoryImportWizard } from './InventoryImport'
import { Boxes } from 'lucide-react'

const STEPS = ['Origen', 'Archivo', 'Vista previa', 'Columnas', 'Validación', 'Duplicados', 'Confirmar', 'Resumen']
type Source = 'sheets' | 'excel' | 'csv'
const FIELDS = [
  { id: 'fecha', label: 'Fecha de fresado', required: true },
  { id: 'registro', label: 'Marca temporal (registro)' },
  { id: 'orden', label: 'Número de orden' },
  { id: 'paciente', label: 'Paciente' },
  { id: 'doctor', label: 'Cliente / doctor' },
  { id: 'procedimiento', label: 'Procedimiento', required: true },
  { id: 'cantidad', label: 'Cantidad', required: true },
  { id: 'disco', label: 'Número de disco', required: true },
  { id: 'material', label: 'Material' },
] as const
type FieldId = (typeof FIELDS)[number]['id']
const GUESS: Record<FieldId, RegExp> = {
  fecha: /fecha.*fres|^fecha$/i,
  registro: /marca|temporal|timestamp/i,
  orden: /orden/i,
  paciente: /paciente/i,
  doctor: /doctor|cliente/i,
  procedimiento: /proced/i,
  cantidad: /cant/i,
  disco: /disco/i,
  material: /material/i,
}

type Status = 'valido' | 'duplicado' | 'incompleto' | 'revision'
interface Row {
  i: number
  raw: Record<string, string>
  status: Status
  issues: string[]
  data?: { date: string; reg?: string; proc: string; qty: number; disc: string; ref?: string; patient?: string; doctor?: string }
}

const parseDate = (v?: string) => {
  if (!v) return ''
  const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : ''
}

export function ImportsPage({ embedded }: { embedded?: boolean }) {
  const { s, act, toast } = useApp()
  const [open, setOpen] = useState(false)
  const [inv, setInv] = useState(false)
  return (
    <div className="anim-in">
      <PageHeader
        section={embedded}
        title="Importaciones"
        subtitle="Migra el historial de fresados (Google Forms / Sheets) y el inventario de discos de las hojas de Camila. No se importan órdenes antiguas del sistema comercial."
        actions={
          <>
            <Button icon={Boxes} onClick={() => setInv(true)}>
              Importar inventario
            </Button>
            <Button variant="primary" icon={Upload} onClick={() => setOpen(true)}>
              Importar fresados
            </Button>
          </>
        }
      />
      <Card title="Importaciones realizadas" icon={History} pad={false}>
        {s.imports.length ? (
          <div className="divide-y divide-line/70">
            {s.imports.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm">
                <span className="w-40 font-medium">{fdatetime(b.at)}</span>
                <span className="flex-1 font-semibold">
                  {b.fileName} <span className="font-normal text-ink-3">· {b.source}</span>
                </span>
                <Badge tone="ok">{b.imported} importados</Badge>
                {b.duplicates > 0 && <Badge tone="mute">{b.duplicates} duplicados</Badge>}
                {b.review > 0 && <Badge tone="warn">{b.review} en revisión</Badge>}
              </div>
            ))}
          </div>
        ) : (
          <Empty title="Sin importaciones" />
        )}
      </Card>
      <Card title="Cómo se conserva la información" className="mt-4">
        <ul className="space-y-1.5 text-sm text-ink-2">
          <li>
            • Cada registro importado guarda su <b>fecha original</b> y su <b>procedencia</b> (archivo y hoja).
          </li>
          <li>
            • Un fresado histórico sin orden digital se conserva como <b>registro histórico</b>; no se inventa una orden.
          </li>
          <li>
            • En el inventario, los discos ya entregados o retirados se registran <b>sin sumar existencias</b>, y si el número ya tiene fresados se{' '}
            <b>vincula</b> al disco existente en vez de duplicarlo.
          </li>
          <li>
            • Los duplicados se omiten y los registros incompletos o con datos desconocidos quedan <b>pendientes de revisión</b>.
          </li>
        </ul>
      </Card>
      {open && <ImportWizard onClose={() => setOpen(false)} />}
      {inv && <InventoryImportWizard onClose={() => setInv(false)} />}
    </div>
  )
}

function ImportWizard({ onClose }: { onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [step, setStep] = useState(0)
  const [source, setSource] = useState<Source>('sheets')
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [raw, setRaw] = useState<Record<string, string>[]>([])
  const [map, setMap] = useState<Partial<Record<FieldId, string>>>({})
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const [importReview, setImportReview] = useState(false)
  const [result, setResult] = useState<{ found: number; valid: number; duplicates: number; incomplete: number; imported: number; review: number } | null>(null)
  const input = useRef<HTMLInputElement>(null)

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
    const m: Partial<Record<FieldId, string>> = {}
    FIELDS.forEach((f) => {
      const h = hs.find((x) => GUESS[f.id].test(x) && !Object.values(m).includes(x))
      if (h) m[f.id] = h
    })
    setMap(m)
    setStep(2)
  }
  const loadDemo = async () => {
    setLoading(true)
    await wait(900)
    const wb = XLSX.read(DEMO_IMPORT_CSV, { type: 'string', raw: true })
    load(
      XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets[wb.SheetNames[0]], { raw: false, defval: '' }),
      source === 'sheets' ? 'Google Sheets · Fresados Camila (Forms) — demo' : 'historial_fresados_demo.csv',
    )
    setLoading(false)
  }
  const onFile = async (f?: File) => {
    if (!f) return
    try {
      const buf = await f.arrayBuffer()
      const wb = XLSX.read(buf, { type: 'array', raw: true })
      load(XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets[wb.SheetNames[0]], { raw: false, defval: '' }), f.name)
    } catch {
      setErr('No se pudo leer el archivo. Verifica que sea CSV o Excel válido.')
    }
  }

  const rows: Row[] = useMemo(() => {
    const seen = new Set<string>()
    return raw.map((r, i) => {
      const g = (k: FieldId) => (map[k] ? String(r[map[k]!] ?? '').trim() : '')
      const issues: string[] = []
      const date = parseDate(g('fecha')) || ''
      const procRaw = g('procedimiento')
      const qty = +g('cantidad')
      const disc = normalizeDisc(g('disco'))
      if (!date) issues.push('Sin fecha de fresado')
      if (!procRaw) issues.push('Sin procedimiento')
      if (!(qty > 0)) issues.push('Sin cantidad válida')
      if (!disc) issues.push('Sin número de disco')
      if (issues.length) return { i, raw: r, status: 'incompleto' as Status, issues }
      const proc = s.catalogs.procedures.find(
        (p) => p.name.toLowerCase().startsWith(procRaw.toLowerCase()) || procRaw.toLowerCase().startsWith(p.name.toLowerCase().split(' ')[0]),
      )
      const key = [date, proc?.id ?? procRaw, qty, disc, g('orden')].join('|')
      const ref = g('orden')
      const data = {
        date,
        reg: parseDate(g('registro')) || undefined,
        proc: proc?.id ?? '',
        qty,
        disc,
        ref: ref || undefined,
        patient: g('paciente') || undefined,
        doctor: g('doctor') || undefined,
      }
      if (seen.has(key)) return { i, raw: r, status: 'duplicado' as Status, issues: ['Fila repetida en el archivo'], data }
      seen.add(key)
      const existsHist = s.records.some(
        (x) => x.discId === disc && x.procedure === proc?.id && x.qty === qty && (x.milledAt ?? x.registeredAt).slice(0, 10) === date,
      )
      const order = /^\d{5}$/.test(ref) ? s.orders.find((o) => o.id === ref) : undefined
      const inApp = order && s.records.some((x) => x.orderId === order.id && x.procedure === proc?.id && x.qty === qty && !x.voided)
      if (existsHist || inApp)
        return { i, raw: r, status: 'duplicado' as Status, issues: [inApp ? `Ya registrado en la orden ${ref}` : 'Ya existe en el aplicativo'], data }
      if (!proc) issues.push(`Procedimiento desconocido: «${procRaw}»`)
      if (!s.discs.some((d) => d.id === disc)) issues.push(`Disco ${disc} no registrado (sus características se desconocen)`)
      if (issues.length) return { i, raw: r, status: 'revision' as Status, issues, data }
      return {
        i,
        raw: r,
        status: 'valido' as Status,
        issues: ref && !order ? [`Orden física ${ref}: se conserva como referencia, sin crear orden`] : !ref ? ['Sin orden digital: registro histórico'] : [],
        data,
      }
    })
  }, [raw, map, s])
  const count = (st: Status) => rows.filter((r) => r.status === st).length
  const missingMap = FIELDS.filter((f) => 'required' in f && f.required && !map[f.id])

  const commit = () => {
    const now = nowIso()
    const src = `${source === 'sheets' ? 'Google Sheets' : source === 'excel' ? 'Excel' : 'CSV'} · ${fileName}`
    const valid = rows.filter((r) => r.status === 'valido')
    const recs: MillingRecord[] = valid.map((r) => ({
      id: uid('R'),
      orderId: null,
      lineId: null,
      procedure: r.data!.proc,
      discId: r.data!.disc,
      qty: r.data!.qty,
      registeredAt: (r.data!.reg ?? r.data!.date) + 'T12:00:00',
      milledAt: r.data!.date,
      source: 'historico',
      historicSource: `${src} · fila ${r.i + 2}`,
      notes:
        [r.data!.ref && `Orden de referencia: ${r.data!.ref}`, r.data!.patient && `Paciente: ${r.data!.patient}`, r.data!.doctor && `Doctor: ${r.data!.doctor}`]
          .filter(Boolean)
          .join(' · ') || undefined,
    }))
    const res = {
      found: rows.length,
      valid: valid.length,
      duplicates: count('duplicado'),
      incomplete: count('incompleto'),
      imported: recs.length,
      review: count('revision') + count('incompleto'),
    }
    act.commitImport(
      recs,
      { id: uid('IM'), at: now, source: source === 'sheets' ? 'Google Sheets' : source === 'excel' ? 'Excel' : 'CSV', fileName, ...res },
      [],
    )
    setResult(res)
    setStep(7)
    toast({ tone: 'ok', title: `${recs.length} registros importados` })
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
      {step === 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {(
            [
              ['sheets', Sheet, 'Google Sheets', 'Respuestas de Google Forms (simulado)'],
              ['excel', FileSpreadsheet, 'Excel', 'Archivo .xlsx'],
              ['csv', FileText, 'CSV', 'Archivo separado por comas'],
            ] as const
          ).map(([id, I, t, d]) => (
            <button
              key={id}
              onClick={() => setSource(id)}
              className={cx('rounded-2xl border-2 p-5 text-left transition', source === id ? 'border-brand bg-brand-50' : 'border-line hover:border-brand/40')}
            >
              <I className="h-7 w-7 text-brand" />
              <p className="mt-3 font-semibold">{t}</p>
              <p className="text-xs text-ink-2">{d}</p>
            </button>
          ))}
        </div>
      )}
      {step === 1 && (
        <div className="space-y-4">
          {source === 'sheets' ? (
            <div className="rounded-2xl border border-line p-5">
              <p className="font-semibold">Seleccionar hoja de cálculo</p>
              <p className="text-sm text-ink-2">
                La conexión con Google Sheets está simulada. Se cargará la hoja de demostración con respuestas de Google Forms.
              </p>
              <Button variant="primary" className="mt-3" icon={Sheet} loading={loading} onClick={loadDemo}>
                Cargar «Fresados Camila (Forms)»
              </Button>
            </div>
          ) : (
            <>
              <div
                role="button"
                tabIndex={0}
                aria-label="Seleccionar un archivo"
                onClick={() => input.current?.click()}
                onKeyDown={activateOnKey(() => input.current?.click())}
                className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-line px-6 py-10 text-center hover:border-brand/50"
              >
                <UploadCloud className="h-9 w-9 text-brand" />
                <p className="mt-2 font-semibold">Selecciona un archivo {source === 'excel' ? 'Excel' : 'CSV'}</p>
                <p className="text-xs text-ink-3">Se procesa localmente en tu dispositivo</p>
                <input
                  ref={input}
                  type="file"
                  accept={source === 'excel' ? '.xlsx,.xls' : '.csv,text/csv'}
                  className="hidden"
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
              </div>
              <Button icon={FileText} loading={loading} onClick={loadDemo}>
                Usar archivo de demostración
              </Button>
            </>
          )}
        </div>
      )}
      {step === 2 && (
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
      )}
      {step === 3 && (
        <div>
          <p className="mb-3 text-sm text-ink-2">Relaciona las columnas del archivo con los campos del aplicativo. Se sugirieron automáticamente.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <div key={f.id} className="flex items-center gap-3 rounded-xl border border-line p-2.5">
                <span className="w-44 text-sm font-medium">
                  {f.label}
                  {'required' in f && f.required && <span className="text-bad"> *</span>}
                </span>
                <Select
                  value={map[f.id] ?? ''}
                  onChange={(v) => setMap({ ...map, [f.id]: v || undefined })}
                  placeholder="— No importar —"
                  options={headers.map((h) => ({ value: h, label: h }))}
                  className={cx('flex-1', map[f.id] && 'border-ok/50')}
                />
              </div>
            ))}
          </div>
          {missingMap.length > 0 && (
            <div className="mt-3">
              <Alert tone="warn">Faltan campos obligatorios: {missingMap.map((f) => f.label).join(', ')}.</Alert>
            </div>
          )}
        </div>
      )}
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
      {step === 7 && result && (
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
      )}
    </Modal>
  )
}

function RowList({ rows, empty }: { rows: Row[]; empty: string }) {
  if (!rows.length) return empty ? <p className="rounded-xl bg-ok-bg px-3 py-2.5 text-sm text-ok">{empty}</p> : null
  const tone = { valido: 'ok', duplicado: 'mute', incompleto: 'warn', revision: 'bad' } as const
  const label = { valido: 'Válido', duplicado: 'Duplicado', incompleto: 'Incompleto', revision: 'Revisión' }
  return (
    <div className="max-h-[40vh] divide-y divide-line/70 overflow-auto rounded-xl border border-line">
      {rows.map((r) => (
        <div key={r.i} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
          <span className="w-12 text-xs text-ink-3">Fila {r.i + 2}</span>
          <Badge tone={tone[r.status]}>{label[r.status]}</Badge>
          <span className="flex-1 text-xs">{Object.values(r.raw).filter(Boolean).slice(1, 8).join(' · ')}</span>
          {r.issues.length > 0 && <span className="w-full pl-14 text-xs text-ink-2">{r.issues.join(' · ')}</span>}
        </div>
      ))}
    </div>
  )
}
