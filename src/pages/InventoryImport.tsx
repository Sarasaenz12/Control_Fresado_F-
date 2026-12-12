// ===== Asistente de importación del inventario histórico (hojas de Camila) =====
import React, { useMemo, useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import {
  Sheet,
  UploadCloud,
  Loader2,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Copy,
  CircleSlash,
  FileSpreadsheet,
  Link2,
  PackagePlus,
  Archive,
} from 'lucide-react'
import type { Disc, DiscStatus, ImportBatch, InventoryMovement } from '../models/types'
import { useApp } from '../store/store'
import { Alert, Badge, Button, Kpi, Modal, Select, Stepper, cx } from '../components/ui'
import { DISC_STATUS_LABEL, PENDING_NUMBER, daysBetween, findDisc, matchReferences, normalizeNumber, referenceFull } from '../domain/inventory'
import { fdate, nowIso, today, uid } from '../domain/labels'
import { wait } from '../services/auth'

// ---------- Hojas de ejemplo (datos ficticios) ----------
export const DEMO_SALIDA_CSV = `Fecha de salida,Número de disco,Referencia,Marca,Tipo,Área,Recibe,Fecha final,Estado,Observaciones
02/11/2026,ZR-00150,98x18 A2,Aidite,ST,Laboratorio,Edgar,03/12/2026,Retirado,Disco ya con fresados en el aplicativo
02/03/2026,ZR-00090,98x18 A1,Aidite,ST,Laboratorio,Edgar,10/04/2026,Agotado,Disco antiguo sin fresados registrados
20/11/2026,,98x16 A3,New Stetic,ST,Clínica,Edgar,,En uso,Sin número marcado
25/11/2026,ZR-00180,98x18 A2,,,Laboratorio,Edgar,,En uso,Referencia sin marca ni tipo
10/10/2026,ZR-00095,98x20 A2,Aidite,DUO ML,Laboratorio,Edgar,01/10/2026,Retirado,Fecha final anterior a la salida
05/09/2026,ZR-00088,98x18 B1,Cercon,HT,Laboratorio,Edgar,,,Estado vacío
02/03/2026,ZR-00090,98x18 A1,Aidite,ST,Laboratorio,Edgar,10/04/2026,Agotado,Disco antiguo sin fresados registrados
12/08/2026,ZR-00093,98x22 B3,Aidite,3D,Laboratorio,Edgar,30/09/2026,Retirado,Color sin referencia en el catálogo`
export const DEMO_NUEVO_CSV = `Fecha de ingreso,Proveedor,Referencia,Marca,Tipo,Cantidad
28/11/2026,Masterdent,98x18 A2,Aidite,ST,2
28/11/2026,Masterdent,98x16 A3,New Stetic,ST,1
,Dental Andes,98x20 White,Sirona,XT,1
30/11/2026,Distribuidora Nueva,98x18 A2,,,2
30/11/2026,Dental Andes,98x20 A2,Aidite,DUO ML,0`

type Kind = 'salida' | 'nuevo'
const SHEETS: { id: string; label: string; kind: Kind; file: string }[] = [
  { id: 'salida', label: 'Salida de zirconio', kind: 'salida', file: 'Salida de zirconio' },
  { id: 'nuevo_st', label: 'Zirconio nuevo ST', kind: 'nuevo', file: 'Zirconio nuevo ST' },
  { id: 'nuevo_duo', label: 'Zirconio nuevo DUO ML', kind: 'nuevo', file: 'Zirconio nuevo DUO ML' },
  { id: 'aidite_cercon', label: 'Zirconio Aidite y Cercon', kind: 'salida', file: 'Zirconio Aidite y Cercon' },
]
const FIELDS = [
  { id: 'fecha_ingreso', label: 'Fecha de ingreso', re: /ingreso|compra/i },
  { id: 'proveedor', label: 'Proveedor', re: /proveedor/i },
  { id: 'referencia', label: 'Referencia (98x18 A2 o código)', re: /referencia|medida|c[oó]digo/i },
  { id: 'marca', label: 'Marca', re: /marca/i },
  { id: 'tipo', label: 'Tipo', re: /^tipo/i },
  { id: 'cantidad', label: 'Cantidad', re: /cant/i },
  { id: 'numero', label: 'Número de disco', re: /n[uú]mero|disco/i },
  { id: 'fecha_entrega', label: 'Fecha de inicio / salida', re: /salida|entrega|inicio/i },
  { id: 'area', label: 'Área', re: /[aá]rea/i },
  { id: 'recibe', label: 'Persona que recibe', re: /recibe/i },
  { id: 'fecha_final', label: 'Fecha final', re: /final|fin|devol/i },
  { id: 'estado', label: 'Estado', re: /estado/i },
  { id: 'notas', label: 'Observaciones', re: /observ|nota/i },
] as const
type F = (typeof FIELDS)[number]['id']
type StateMode = 'columna' | DiscStatus
type RowStatus = 'nuevo' | 'vincula' | 'duplicado' | 'revision'
interface Row {
  i: number
  raw: Record<string, string>
  status: RowStatus
  issues: string[]
  notes: string[]
  plan?: Plan
}
type Plan =
  | { kind: 'stock'; reference: string; qty: number; date: string; supplier?: string }
  | {
      kind: 'disc'
      reference?: string
      number?: string
      status: DiscStatus
      deliveredAt?: string
      finishedAt?: string
      area?: string
      recipient?: string
      existing?: string
    }

const parseDate = (v?: string) => {
  if (!v) return ''
  const m = v.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  return /^\d{4}-\d{2}-\d{2}/.test(v.trim()) ? v.trim().slice(0, 10) : ''
}
const STATUS_WORDS: [RegExp, DiscStatus][] = [
  [/elimin|desech|descart/i, 'eliminado'],
  [/retir|agotad|termin|devuelt/i, 'retirado'],
  [/uso|utiliz|entreg|activo/i, 'en_uso'],
  [/disponib|nuevo|bodega|stock/i, 'disponible'],
]
const STEPS = ['Hoja', 'Archivo', 'Columnas', 'Validación', 'Confirmar', 'Resumen']

export function InventoryImportWizard({ onClose }: { onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [step, setStep] = useState(0)
  const [sheet, setSheet] = useState(SHEETS[0].id)
  const kind = SHEETS.find((x) => x.id === sheet)!.kind
  const [mode, setMode] = useState<StateMode>('columna')
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState<string[]>([])
  const [raw, setRaw] = useState<Record<string, string>[]>([])
  const [map, setMap] = useState<Partial<Record<F, string>>>({})
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const [result, setResult] = useState<(ImportBatch & { units: number; linked: number; created: number; reviewRows: Row[] }) | null>(null)
  const input = useRef<HTMLInputElement>(null)

  const load = (rows: Record<string, string>[], name: string) => {
    if (!rows.length) return setErr('El archivo no contiene filas.')
    const hs = Object.keys(rows[0])
    const m: Partial<Record<F, string>> = {}
    FIELDS.forEach((f) => {
      const h = hs.find((x) => f.re.test(x) && !Object.values(m).includes(x))
      if (h) m[f.id] = h
    })
    setHeaders(hs)
    setRaw(rows)
    setFileName(name)
    setMap(m)
    setErr('')
    setStep(2)
  }
  const loadDemo = async () => {
    setLoading(true)
    await wait(700)
    const csv = kind === 'nuevo' ? DEMO_NUEVO_CSV : DEMO_SALIDA_CSV
    const wb = XLSX.read(csv, { type: 'string', raw: true })
    load(
      XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets[wb.SheetNames[0]], { raw: false, defval: '' }),
      `Inventario Camila · ${SHEETS.find((x) => x.id === sheet)!.file} (demo)`,
    )
    setLoading(false)
  }
  const onFile = async (f?: File) => {
    if (!f) return
    try {
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', raw: true })
      const name = wb.SheetNames.find((n) => n.toLowerCase() === SHEETS.find((x) => x.id === sheet)!.file.toLowerCase()) ?? wb.SheetNames[0]
      load(XLSX.utils.sheet_to_json<Record<string, string>>(wb.Sheets[name], { raw: false, defval: '' }), `${f.name} · ${name}`)
    } catch {
      setErr('No se pudo leer el archivo. Verifica que sea CSV o Excel válido.')
    }
  }

  // ---------- Validación: nunca se inventan fechas, números ni estados ----------
  const rows: Row[] = useMemo(() => {
    const seen = new Set<string>()
    const numbersInFile = new Set<string>()
    return raw.map((r, i): Row => {
      const g = (k: F) => (map[k] ? String(r[map[k]!] ?? '').trim() : '')
      const issues: string[] = []
      const notes: string[] = []
      const key = Object.values(r).join('|').toLowerCase()
      if (seen.has(key)) return { i, raw: r, status: 'duplicado', issues: ['Fila repetida en el archivo'], notes }
      seen.add(key)
      // Referencia
      const refTxt = g('referencia')
      let reference: string | undefined
      if (refTxt) {
        const m = matchReferences(s, refTxt, g('marca') || undefined, g('tipo') || undefined)
        if (m.length === 1) reference = m[0].id
        else if (m.length > 1)
          issues.push(`Referencia ambigua «${refTxt}»: coincide con ${m.map((x) => referenceFull(s, x.id)).join(' y ')}. Indica marca y tipo.`)
        else
          issues.push(
            `Referencia «${refTxt}${g('marca') ? ' · ' + g('marca') : ''}${g('tipo') ? ' ' + g('tipo') : ''}» no existe en el catálogo. Créala en Configuración y vuelve a validar.`,
          )
      }
      // Estado
      let status: DiscStatus | undefined = mode === 'columna' ? undefined : mode
      if (mode === 'columna') {
        const e = g('estado')
        if (!e) {
          if (kind === 'nuevo') status = 'disponible'
          else issues.push('Estado vacío: no se puede deducir si el disco está en uso o retirado.')
        } else {
          status = STATUS_WORDS.find(([re]) => re.test(e))?.[1]
          if (!status) issues.push(`Estado no reconocido: «${e}»`)
        }
      }
      // Ingreso de discos nuevos (suma existencias)
      if (status === 'disponible') {
        const qtyTxt = g('cantidad')
        const qty = qtyTxt ? Number(qtyTxt) : Number.NaN
        const date = parseDate(g('fecha_ingreso'))
        if (!refTxt) issues.push('Sin referencia')
        if (!date) issues.push('Sin fecha de ingreso (no se inventa)')
        if (!Number.isInteger(qty) || qty < 1) issues.push(qtyTxt ? `Cantidad no válida: «${qtyTxt}»` : 'Sin cantidad')
        if (issues.length) return { i, raw: r, status: 'revision', issues, notes }
        const sup = s.catalogs.suppliers.find((l) => l.name.toLowerCase() === g('proveedor').toLowerCase())?.id
        if (g('proveedor') && !sup)
          notes.push(`Proveedor «${g('proveedor')}» no está en el catálogo: se conserva en observaciones (agrégalo en Configuración si lo necesitas)`)
        return { i, raw: r, status: 'nuevo', issues, notes, plan: { kind: 'stock', reference: reference!, qty, date, supplier: sup } }
      }
      // Disco ya entregado (en uso, retirado o eliminado): una fila = un disco físico
      const number = g('numero') ? normalizeNumber(g('numero')) : undefined
      const deliveredAt = parseDate(g('fecha_entrega')) || undefined
      const finishedAt = parseDate(g('fecha_final')) || undefined
      if (g('fecha_entrega') && !deliveredAt) issues.push(`Fecha de inicio no reconocida: «${g('fecha_entrega')}»`)
      if (g('fecha_final') && !finishedAt) issues.push(`Fecha final no reconocida: «${g('fecha_final')}»`)
      if (deliveredAt && finishedAt && finishedAt < deliveredAt)
        issues.push(`La fecha final (${fdate(finishedAt)}) es anterior a la fecha de inicio (${fdate(deliveredAt)})`)
      if (status === 'en_uso' && finishedAt) issues.push('Tiene fecha final pero el estado es «en uso»')
      if (g('cantidad') && Number(g('cantidad')) !== 1) issues.push('En hojas de salida cada fila debe corresponder a un solo disco')
      if (number && numbersInFile.has(number)) issues.push(`El número ${number} aparece en varias filas con datos distintos`)
      if (number) numbersInFile.add(number)
      if (!refTxt && !number) issues.push('Sin referencia ni número de disco: no se puede identificar')
      if (issues.length) return { i, raw: r, status: 'revision', issues, notes }
      const area = s.catalogs.areas.find((a) => a.name.toLowerCase().startsWith(g('area').toLowerCase().slice(0, 4)) && g('area'))?.id
      if (!number) notes.push(`Sin número: quedará «${PENDING_NUMBER}»`)
      if (!deliveredAt) notes.push('Sin fecha de inicio: se deja vacía')
      if ((status === 'retirado' || status === 'eliminado') && !finishedAt) notes.push('Retirado sin fecha final: se deja vacía')
      const existing = number ? findDisc(s, number) : undefined
      if (existing) {
        if (existing.status === 'disponible')
          return {
            i,
            raw: r,
            status: 'revision',
            issues: [`${number} figura en el inventario disponible del aplicativo; regístralo como entrega desde Inventario`],
            notes,
          }
        if (existing.status !== 'en_uso' && existing.status !== status)
          return {
            i,
            raw: r,
            status: 'revision',
            issues: [`${number} ya está ${DISC_STATUS_LABEL[existing.status].toLowerCase()} en el aplicativo; la hoja dice «${g('estado')}»`],
            notes,
          }
        if (existing.status === status && (existing.finishedAt ?? '') === (finishedAt ?? existing.finishedAt ?? ''))
          return { i, raw: r, status: 'duplicado', issues: [`${number} ya está registrado con el mismo estado`], notes }
        if (existing.status === status && existing.finishedAt && finishedAt && existing.finishedAt.slice(0, 10) !== finishedAt)
          return {
            i,
            raw: r,
            status: 'revision',
            issues: [
              `${number} ya está ${DISC_STATUS_LABEL[existing.status].toLowerCase()} con fecha final ${fdate(existing.finishedAt)}; la hoja indica ${fdate(finishedAt)}. Corrige el movimiento si corresponde.`,
            ],
            notes,
          }
        if (existing.deliveredAt && deliveredAt && existing.deliveredAt.slice(0, 10) !== deliveredAt)
          notes.push(`La hoja indica inicio ${fdate(deliveredAt)}; se conserva el registrado en el aplicativo (${fdate(existing.deliveredAt)})`)
        if (finishedAt && existing.deliveredAt && finishedAt < existing.deliveredAt.slice(0, 10))
          return {
            i,
            raw: r,
            status: 'revision',
            issues: [`La fecha final es anterior al inicio registrado en el aplicativo (${fdate(existing.deliveredAt)})`],
            notes,
          }
        const uses = [
          ...s.records.filter((x) => x.discId === existing.id && !x.voided).map((x) => (x.milledAt ?? x.registeredAt).slice(0, 10)),
          ...s.reprocesses.filter((x) => x.discId === existing.id && !x.voided).map((x) => x.date.slice(0, 10)),
        ].sort((a, b) => a.localeCompare(b))
        const lastUse = uses[uses.length - 1],
          firstUse = uses[0]
        if (finishedAt && lastUse && finishedAt < lastUse)
          return { i, raw: r, status: 'revision', issues: [`Tiene fresados registrados hasta ${fdate(lastUse)}, después de la fecha final de la hoja`], notes }
        if (!existing.deliveredAt && deliveredAt && firstUse && firstUse < deliveredAt)
          return {
            i,
            raw: r,
            status: 'revision',
            issues: [`Tiene trabajos registrados desde ${fdate(firstUse)}, antes de la fecha de inicio de la hoja (${fdate(deliveredAt)})`],
            notes,
          }
        notes.push(`Se vincula al disco existente ${number} (no se duplica; sus fresados se conservan)`)
        return {
          i,
          raw: r,
          status: 'vincula',
          issues,
          notes,
          plan: {
            kind: 'disc',
            reference,
            number,
            status: status!,
            deliveredAt: existing.deliveredAt?.slice(0, 10) ?? deliveredAt,
            finishedAt,
            area,
            recipient: g('recibe') || undefined,
            existing: existing.id,
          },
        }
      }
      return {
        i,
        raw: r,
        status: 'nuevo',
        issues,
        notes,
        plan: { kind: 'disc', reference, number, status: status!, deliveredAt, finishedAt, area, recipient: g('recibe') || undefined },
      }
    })
  }, [raw, map, mode, kind, s])
  const count = (st: RowStatus) => rows.filter((r) => r.status === st).length
  const stockUnits = rows.filter((r) => r.status === 'nuevo' && r.plan?.kind === 'stock').reduce((a, r) => a + (r.plan as any).qty, 0)

  const commit = () => {
    const ok = rows.filter((r) => (r.status === 'nuevo' || r.status === 'vincula') && r.plan)
    const stockRows = ok.filter((r) => r.plan!.kind === 'stock')
    const ids = act.nextUnits(stockRows.reduce((a, r) => a + (r.plan as any).qty, 0) + ok.length + 5)
    let k = 0
    const discs: Disc[] = []
    const updates: { id: string; patch: Partial<Disc> }[] = []
    const movements: Omit<InventoryMovement, 'id' | 'at' | 'by'>[] = []
    const orig = (r: Row) =>
      'Valores originales: ' +
      Object.entries(r.raw)
        .filter(([, v]) => v)
        .map(([h, v]) => `${h}: ${v}`)
        .join(' · ')
    const src = `${SHEETS.find((x) => x.id === sheet)!.file} · fila ${'{n}'}`
    // Ingresos: suman existencias de la referencia (sin facturas)
    for (const r of stockRows) {
      const p = r.plan as Extract<Plan, { kind: 'stock' }>
      const unitIds = ids.slice(k, k + p.qty)
      k += p.qty
      const ref = s.catalogs.references.find((x) => x.id === p.reference)!
      unitIds.forEach((id) =>
        discs.push({
          id,
          material: ref.material,
          brand: ref.brand,
          color: ref.color,
          thickness: ref.thickness,
          area: '',
          reference: ref.id,
          type: ref.type,
          diameter: ref.diameter,
          status: 'disponible',
          origin: 'ingreso',
          supplier: p.supplier,
          receivedAt: p.date,
          notes: `${src.replace('{n}', String(r.i + 2))}. ${orig(r)}`,
          createdAt: nowIso(),
        }),
      )
      movements.push({
        date: p.date,
        type: 'ingreso',
        discIds: unitIds,
        reference: ref.id,
        qty: p.qty,
        fromStatus: null,
        toStatus: 'disponible',
        supplier: p.supplier,
        notes: `Importado · ${src.replace('{n}', String(r.i + 2))}`,
      })
    }
    for (const r of ok.filter((x) => x.plan!.kind === 'disc')) {
      const p = r.plan as Extract<Plan, { kind: 'disc' }>
      const ref = s.catalogs.references.find((x) => x.id === p.reference)
      const note = `${src.replace('{n}', String(r.i + 2))}. ${orig(r)}`
      if (p.existing) {
        const d = s.discs.find((x) => x.id === p.existing)!
        const patch: Partial<Disc> = { status: p.status }
        if (!d.reference && ref) Object.assign(patch, { reference: ref.id, type: ref.type, diameter: ref.diameter })
        if (p.finishedAt) patch.finishedAt = p.finishedAt
        if (!d.deliveredAt && p.deliveredAt) patch.deliveredAt = p.deliveredAt
        if (!d.deliveredTo && p.recipient) patch.deliveredTo = p.recipient
        patch.notes = [d.notes, note].filter(Boolean).join(' | ')
        updates.push({ id: d.id, patch })
        movements.push({
          date: p.finishedAt ?? today(),
          type: 'importacion',
          discIds: [d.id],
          reference: ref?.id ?? d.reference,
          qty: 1,
          fromStatus: d.status,
          toStatus: p.status,
          number: d.number,
          notes: `Vinculado desde ${src.replace('{n}', String(r.i + 2))}`,
        })
      } else {
        const id = ids[k++]
        discs.push({
          id,
          number: p.number,
          material: ref?.material ?? '',
          brand: ref?.brand ?? '',
          color: ref?.color ?? '',
          thickness: ref?.thickness ?? '',
          area: p.area ?? '',
          reference: ref?.id,
          type: ref?.type,
          diameter: ref?.diameter,
          status: p.status,
          origin: 'historico',
          deliveredAt: p.deliveredAt,
          deliveredTo: p.recipient,
          finishedAt: p.finishedAt,
          notes: note,
          createdAt: nowIso(),
        })
        movements.push({
          date: p.deliveredAt ?? p.finishedAt ?? today(),
          type: 'importacion',
          discIds: [id],
          reference: ref?.id,
          qty: 1,
          fromStatus: null,
          toStatus: p.status,
          number: p.number,
          area: p.area,
          recipient: p.recipient,
          notes: `Disco histórico importado (no suma existencias) · ${src.replace('{n}', String(r.i + 2))}`,
        })
      }
    }
    const reviewRows = rows.filter((r) => r.status === 'revision')
    const batch: ImportBatch = {
      id: uid('IMP'),
      at: nowIso(),
      source: `Inventario · ${SHEETS.find((x) => x.id === sheet)!.label}`,
      fileName,
      found: rows.length,
      valid: ok.length,
      duplicates: count('duplicado'),
      incomplete: 0,
      imported: ok.length,
      review: reviewRows.length,
    }
    act.commitInventoryImport({ discs, updates, movements, batch })
    setResult({
      ...batch,
      units: stockRows.reduce((a, r) => a + (r.plan as any).qty, 0),
      linked: updates.length,
      created: discs.filter((d) => d.status !== 'disponible').length,
      reviewRows,
    })
    toast({ tone: 'ok', title: 'Importación de inventario completada', body: `${ok.length} filas importadas · ${reviewRows.length} en revisión` })
    setStep(5)
  }
  const exportReview = () => {
    if (!result) return
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(result.reviewRows.map((r) => ({ Fila: r.i + 2, Motivo: r.issues.join(' · '), ...r.raw }))),
      'Pendientes de revisión',
    )
    XLSX.writeFile(wb, `inventario_revision_${today()}.xlsx`)
  }

  const TONE: Record<RowStatus, 'ok' | 'info' | 'mute' | 'warn'> = { nuevo: 'ok', vincula: 'info', duplicado: 'mute', revision: 'warn' }
  const LABEL: Record<RowStatus, string> = {
    nuevo: 'Nuevo',
    vincula: 'Vincula existente',
    duplicado: 'Duplicado (se omite)',
    revision: 'Pendiente de revisión',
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
      {step === 0 && (
        <div className="space-y-4">
          <div>
            <span className="label">Hoja de origen</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {SHEETS.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setSheet(x.id)}
                  className={cx(
                    'flex items-center gap-3 rounded-xl border p-3 text-left',
                    sheet === x.id ? 'border-brand bg-brand-50' : 'border-line hover:border-brand/40',
                  )}
                >
                  <Sheet className="h-5 w-5 text-brand" />
                  <span>
                    <b className="text-sm">{x.label}</b>
                    <span className="block text-xs text-ink-3">
                      {x.kind === 'nuevo' ? 'Discos nuevos recibidos (suman existencias)' : 'Discos entregados, en uso o retirados (no suman existencias)'}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Estado de los discos de esta hoja</span>
            <Select
              value={mode}
              onChange={(v) => setMode(v as StateMode)}
              options={[
                { value: 'columna', label: 'Leer de la columna «Estado» (recomendado)' },
                { value: 'disponible', label: 'Todos son discos nuevos disponibles' },
                { value: 'en_uso', label: 'Todos están en utilización' },
                { value: 'retirado', label: 'Todos están retirados' },
              ]}
              className="sm:w-96"
            />
            <p className="mt-1 text-xs text-ink-3">
              Si el estado no se puede leer ni elegir con certeza, la fila queda pendiente de revisión. Nunca se inventan fechas, números ni estados.
            </p>
          </div>
        </div>
      )}
      {step === 1 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={loadDemo}
            disabled={loading}
            className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-brand/40 bg-brand-50/40 p-6 text-center hover:border-brand"
          >
            {loading ? <Loader2 className="h-8 w-8 animate-spin text-brand" /> : <Sheet className="h-8 w-8 text-brand" />}
            <b>Usar hoja de ejemplo</b>
            <span className="text-xs text-ink-3">«{SHEETS.find((x) => x.id === sheet)!.file}» con datos ficticios y casos a revisar</span>
          </button>
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line p-6 text-center hover:border-brand/50"
          >
            <UploadCloud className="h-8 w-8 text-ink-3" />
            <b>Subir Excel o CSV</b>
            <span className="text-xs text-ink-3">Si el libro tiene varias hojas se usa la que coincide con el nombre elegido</span>
          </button>
          <input ref={input} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          {err && (
            <div className="sm:col-span-2">
              <Alert tone="bad">{err}</Alert>
            </div>
          )}
        </div>
      )}
      {step === 2 && (
        <div className="space-y-3">
          <p className="text-sm text-ink-2">
            <b>{fileName}</b> · {raw.length} filas · {headers.length} columnas. Revisa la correspondencia sugerida.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {FIELDS.map((f) => (
              <label key={f.id}>
                <span className="label">{f.label}</span>
                <Select
                  value={map[f.id] ?? ''}
                  onChange={(v) => setMap({ ...map, [f.id]: v || undefined })}
                  placeholder="— No importar —"
                  options={headers.map((h) => ({ value: h, label: h }))}
                />
              </label>
            ))}
          </div>
          <div className="overflow-x-auto rounded-xl border border-line">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-canvas text-left">
                  {headers.map((h) => (
                    <th key={h} className="whitespace-nowrap px-2 py-1.5">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {raw.slice(0, 4).map((r, i) => (
                  <tr key={i} className="border-t border-line">
                    {headers.map((h) => (
                      <td key={h} className="whitespace-nowrap px-2 py-1.5">
                        {r[h]}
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
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            <Kpi label="Nuevos" value={count('nuevo')} icon={PackagePlus} tone="ok" />
            <Kpi label="Vinculan disco existente" value={count('vincula')} icon={Link2} />
            <Kpi label="Duplicados" value={count('duplicado')} icon={Copy} />
            <Kpi label="Pendientes de revisión" value={count('revision')} icon={AlertTriangle} tone={count('revision') ? 'warn' : undefined} />
          </div>
          <div className="max-h-[48vh] space-y-1.5 overflow-y-auto">
            {rows.map((r) => (
              <div key={r.i} className="rounded-xl border border-line px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-ink-3">Fila {r.i + 2}</span>
                  <Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge>
                  <span className="min-w-0 flex-1 truncate text-xs">{Object.values(r.raw).filter(Boolean).join(' · ')}</span>
                </div>
                {r.plan && (
                  <p className="mt-1 text-xs text-ink-2">
                    {r.plan.kind === 'stock'
                      ? `→ ${r.plan.qty} disco(s) nuevos disponibles de ${referenceFull(s, r.plan.reference)}${r.plan.supplier ? ` · ${s.catalogs.suppliers.find((x) => x.id === (r.plan as any).supplier)?.name}` : ''}`
                      : `→ ${r.plan.number ?? PENDING_NUMBER} · ${r.plan.reference ? referenceFull(s, r.plan.reference) : 'referencia del disco existente'} · ${DISC_STATUS_LABEL[r.plan.status]}${r.plan.deliveredAt ? ` desde ${fdate(r.plan.deliveredAt)}` : ''}${r.plan.finishedAt ? ` hasta ${fdate(r.plan.finishedAt)} (${daysBetween(r.plan.deliveredAt, r.plan.finishedAt) ?? '—'} días)` : ''}`}
                  </p>
                )}
                {[...r.issues.map((x) => ['bad', x]), ...r.notes.map((x) => ['note', x])].map(([t, x]) => (
                  <p key={x} className={cx('mt-0.5 text-xs', t === 'bad' ? 'text-warn' : 'text-ink-3')}>
                    {t === 'bad' ? '⚠ ' : '• '}
                    {x}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      {step === 4 && (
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
      )}
      {step === 5 && result && (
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
            <Button icon={FileSpreadsheet} onClick={exportReview}>
              Descargar filas pendientes de revisión
            </Button>
          )}
        </div>
      )}
    </Modal>
  )
}
