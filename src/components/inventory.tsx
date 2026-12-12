// ===== Componentes del inventario: ingreso, entrega, devolución, número de disco, correcciones y ciclo del disco =====
// El inventario se gestiona por referencia y cantidad. Los identificadores internos de cada unidad no se muestran.
import React, { useEffect, useMemo, useState } from 'react'
import {
  PackagePlus,
  PackageMinus,
  Undo2,
  Hash,
  Trash2,
  Plus,
  Minus,
  Search,
  AlertTriangle,
  ArrowRight,
  PencilLine,
  Disc3,
  CalendarCheck,
  Flag,
  PackageCheck,
  Wand2,
  FileText,
} from 'lucide-react'
import type { Disc, DiscReference, InventoryMovement } from '../models/types'
import { useApp } from '../store/store'
import { Alert, Badge, Button, DataTable, Field, Modal, Segmented, Select, cx } from './ui'
import { DiscNumber, nm } from './domain'
import { ReferenceFields } from './ReferenceFields'
import { focusOnMount } from './focus'
import {
  DISC_STATUS_LABEL,
  MOVE_LABEL,
  MOVE_TONE,
  PENDING_NUMBER,
  STOCK_LABEL,
  STOCK_TONE,
  daysBetween,
  discUsage,
  findDisc,
  minStockOf,
  nextDiscNumbers,
  numberError,
  referenceFull,
  referenceName,
  stockByReference,
  stockState,
} from '../domain/inventory'
import { fdate, fdatetime, today, uid } from '../domain/labels'

const opt = (l: { id: string; name: string; active?: boolean }[]) => l.filter((x) => x.active !== false).map((x) => ({ value: x.id, label: x.name }))
const normQ = (q: string) =>
  q
    .trim()
    .toLowerCase()
    .replace(/(\d)\s*x\s*(\d)/g, '$1×$2')
    .replace(/\s+/g, ' ')

/** Insignia de estado de existencias (verde, naranja o rojo). */
export function StockBadge({ qty, min }: { qty: number; min: number }) {
  const st = stockState(qty, min)
  return (
    <Badge tone={STOCK_TONE[st]} dot>
      {STOCK_LABEL[st]}
    </Badge>
  )
}

/** Campo de número de disco con «#» como prefijo visual. Solo admite dígitos. */
export function DiscNumberInput({
  value,
  onChange,
  error,
  ariaLabel,
  autoFocus,
}: {
  value: string
  onChange: (v: string) => void
  error?: boolean
  ariaLabel: string
  autoFocus?: boolean
}) {
  return (
    <div
      className={cx(
        'flex h-10 items-center overflow-hidden rounded-xl border bg-surface focus-within:ring-2 focus-within:ring-brand/30',
        error ? 'border-bad' : 'border-line',
      )}
    >
      <span className="flex h-full items-center bg-canvas px-2.5 text-base font-bold text-ink-2">#</span>
      <input
        ref={autoFocus ? focusOnMount : undefined}
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={ariaLabel}
        value={value}
        placeholder="252"
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 7))}
        className="h-full w-full min-w-0 bg-transparent px-2 text-base font-bold tracking-wide outline-none"
      />
    </div>
  )
}

/** Fila de resumen de una referencia (características). */
function RefSummary({ r, qty, action }: { r: DiscReference; qty?: number; action?: React.ReactNode }) {
  const { s } = useApp()
  const c = s.catalogs
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
      <Disc3 className="h-6 w-6 text-brand" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          {r.name}{' '}
          <span className="font-normal text-ink-2">
            · {nm(c.brands, r.brand)} {nm(c.discTypes, r.type)}
          </span>
        </p>
        <p className="text-xs text-ink-3">
          {nm(c.materials, r.material)} · {nm(c.diameters, r.diameter)} · altura {nm(c.thicknesses, r.thickness)} · color {nm(c.colors, r.color)}
        </p>
      </div>
      {qty !== undefined && (
        <span className="text-right text-sm">
          <b className="text-lg">{qty}</b> <span className="text-ink-3">disponibles</span>
          <span className="block">
            <StockBadge qty={qty} min={minStockOf(s, r)} />
          </span>
        </span>
      )}
      {action}
    </div>
  )
}

// ---------- Registrar ingreso ----------
interface Line {
  key: number
  reference: string
  qty: number
}
export function IntakeModal({ open, onClose, onDone, initialRef }: { open: boolean; onClose: () => void; onDone?: () => void; initialRef?: string }) {
  const { s, act, toast } = useApp()
  const [date, setDate] = useState(today())
  const [supplier, setSupplier] = useState('')
  const [number, setNumber] = useState('')
  const [notes, setNotes] = useState('')
  const [doc, setDoc] = useState('')
  const [lines, setLines] = useState<Line[]>([{ key: 1, reference: '', qty: 1 }])
  const [err, setErr] = useState('')
  const [newRef, setNewRef] = useState<null | number>(null)
  useEffect(() => {
    if (open) {
      setDate(today())
      setSupplier('')
      setNumber('')
      setNotes('')
      setDoc('')
      setLines([{ key: 1, reference: initialRef ?? '', qty: 1 }])
      setErr('')
    }
  }, [open, initialRef]) // eslint-disable-line
  const suppliers = [
    ...new Set([...s.catalogs.suppliers.filter((x) => x.active).map((x) => x.name), ...(s.invoices.map((i) => i.supplier).filter(Boolean) as string[])]),
  ]
  const stock = stockByReference(s)
  const total = lines.reduce((a, l) => a + (l.qty > 0 ? l.qty : 0), 0)
  const setLine = (k: number, p: Partial<Line>) => {
    setErr('')
    setLines((ls) => ls.map((l) => (l.key === k ? { ...l, ...p } : l)))
  }
  const save = () => {
    if (date > today()) return setErr('La fecha de ingreso no puede ser futura.')
    const r = act.registerIntake({ date, supplier, number, notes, document: doc, lines: lines.map(({ reference, qty }) => ({ reference, qty })) })
    if (r.error) return setErr(r.error)
    toast({
      tone: 'ok',
      title: `Ingreso registrado: ${r.units} disco${r.units === 1 ? '' : 's'}`,
      body: 'Las existencias y los avisos de reposición se actualizaron automáticamente.',
    })
    onClose()
    onDone?.()
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar ingreso de discos nuevos"
      subtitle="Uno o varios discos de una o varias referencias en un mismo ingreso o factura"
      size="xl"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={PackagePlus} onClick={save} disabled={!total}>
            Registrar {total} disco{total === 1 ? '' : 's'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Fecha de ingreso" required>
            <input type="date" className="input" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Número de factura de compra">
            <input
              className="input"
              value={number}
              onChange={(e) => {
                setErr('')
                setNumber(e.target.value)
              }}
              placeholder="Ej.: MASTERDENT 5317"
            />
          </Field>
          <Field label="Proveedor">
            <input className="input" list="inv-suppliers" value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Opcional" />
            <datalist id="inv-suppliers">
              {suppliers.map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </Field>
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Referencias recibidas</p>
            <span className="text-xs text-ink-3">
              {lines.length} referencia(s) · {total} discos
            </span>
          </div>
          <div className="space-y-2">
            {lines.map((l, i) => {
              const r = s.catalogs.references.find((x) => x.id === l.reference)
              const now = r ? (stock.get(r.id) ?? 0) : 0
              return (
                <div key={l.key} className="rounded-xl border border-line p-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <Field label={`Referencia ${i + 1}`} className="min-w-[220px] flex-1">
                      <Select
                        value={l.reference}
                        onChange={(v) => setLine(l.key, { reference: v })}
                        placeholder="Selecciona la referencia…"
                        options={s.catalogs.references
                          .filter((x) => x.active)
                          .map((x) => ({ value: x.id, label: `${referenceFull(s, x.id)} · ${nm(s.catalogs.materials, x.material)}` }))}
                      />
                    </Field>
                    <Field label="Cantidad recibida" className="w-36">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Restar"
                          className="flex h-10 w-9 items-center justify-center rounded-lg border border-line"
                          onClick={() => setLine(l.key, { qty: Math.max(1, l.qty - 1) })}
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          inputMode="numeric"
                          aria-label="Cantidad recibida"
                          className="input h-10 w-14 px-1 text-center font-semibold"
                          value={l.qty || ''}
                          onChange={(e) => setLine(l.key, { qty: Math.floor(+e.target.value) })}
                        />
                        <button
                          type="button"
                          aria-label="Sumar"
                          className="flex h-10 w-9 items-center justify-center rounded-lg border border-line"
                          onClick={() => setLine(l.key, { qty: (l.qty || 0) + 1 })}
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </Field>
                    <Button size="sm" variant="ghost" onClick={() => setNewRef(l.key)}>
                      Nueva referencia
                    </Button>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        aria-label="Quitar referencia"
                        className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-3 hover:bg-bad-bg hover:text-bad"
                        onClick={() => setLines(lines.filter((x) => x.key !== l.key))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  {r && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      {[
                        ['Material', nm(s.catalogs.materials, r.material)],
                        ['Marca', nm(s.catalogs.brands, r.brand)],
                        ['Tipo', nm(s.catalogs.discTypes, r.type)],
                        ['Diámetro', nm(s.catalogs.diameters, r.diameter)],
                        ['Altura', nm(s.catalogs.thicknesses, r.thickness)],
                        ['Color', nm(s.catalogs.colors, r.color)],
                        ...(r.code ? [['Código', r.code]] : []),
                      ].map(([k, v]) => (
                        <span key={k} className="rounded-md bg-canvas px-2 py-0.5">
                          <span className="text-ink-3">{k}:</span> <b>{v}</b>
                        </span>
                      ))}
                      <span className="rounded-md bg-ok-bg px-2 py-0.5 text-ok">Existencias actuales: {now}</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <Button size="sm" className="mt-2" icon={Plus} onClick={() => setLines([...lines, { key: Date.now(), reference: '', qty: 1 }])}>
            Agregar otra referencia
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Observaciones">
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
          </Field>
          <Field label="Documento de compra (opcional)" hint="En la demo solo se guarda el nombre del archivo.">
            <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-line px-3 text-sm text-ink-2 hover:border-brand/50">
              <FileText className="h-4 w-4" />
              <span className="truncate">{doc || 'Adjuntar PDF o foto de la factura'}</span>
              <input type="file" accept=".pdf,image/*" className="hidden" onChange={(e) => setDoc(e.target.files?.[0]?.name ?? '')} />
            </label>
          </Field>
        </div>
        {err && <Alert tone="bad">{err}</Alert>}
      </div>
      <NewReferenceModal
        open={newRef !== null}
        onClose={() => setNewRef(null)}
        onCreated={(id) => {
          if (newRef !== null) setLine(newRef, { reference: id })
          setNewRef(null)
        }}
      />
    </Modal>
  )
}

export function NewReferenceModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { s, act, toast } = useApp()
  const [d, setD] = useState<any>({})
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setD({ material: '', brand: '', type: '', diameter: s.catalogs.diameters[0]?.id ?? '', thickness: '', color: '', code: '', active: true })
      setErr('')
    }
  }, [open]) // eslint-disable-line
  const save = () => {
    if (['material', 'brand', 'type', 'diameter', 'thickness', 'color'].some((k) => !d[k]))
      return setErr('Completa material, marca, tipo, diámetro, altura y color.')
    const dup = s.catalogs.references.find((r) => ['material', 'brand', 'type', 'diameter', 'thickness', 'color'].every((k) => (r as any)[k] === d[k]))
    if (dup) {
      toast({ tone: 'info', title: 'La referencia ya existía', body: referenceFull(s, dup.id) })
      onCreated(dup.id)
      return
    }
    const id = uid('ref_').toLowerCase()
    act.upsertCatalog('references', {
      ...d,
      id,
      code: d.code?.trim() || undefined,
      minStock: d.minStock === '' || d.minStock === undefined ? undefined : +d.minStock,
      name: referenceName(s.catalogs, d),
    })
    toast({ tone: 'ok', title: 'Referencia creada', body: referenceName(s.catalogs, d) })
    onCreated(id)
  }
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva referencia de disco"
      subtitle="Se crea sin salir del ingreso"
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save}>
            Crear referencia
          </Button>
        </>
      }
    >
      {err && (
        <div className="mb-3">
          <Alert tone="bad">{err}</Alert>
        </div>
      )}
      {open && <ReferenceFields d={d} setD={setD} />}
    </Modal>
  )
}

// ---------- Entregar disco ----------
export function DeliverModal({ open, onClose, initialRef }: { open: boolean; onClose: () => void; initialRef?: string }) {
  const { s, act, toast } = useApp()
  const [q, setQ] = useState('')
  const [ref, setRef] = useState('')
  const [qty, setQty] = useState(1)
  const [nums, setNums] = useState<string[]>([])
  const [date, setDate] = useState(today())
  const [recipient, setRecipient] = useState('')
  const [area, setArea] = useState('')
  const [notes, setNotes] = useState('')
  const [err, setErr] = useState('')
  const suggest = (n: number, keep: string[] = []) => {
    const kept = keep.slice(0, n)
    const extra = nextDiscNumbers(
      s,
      n - kept.length,
      kept.map((x) => '#' + x),
    ).map((x) => x.slice(1))
    return [...kept, ...extra]
  }
  useEffect(() => {
    if (!open) return
    setRef(initialRef ?? '')
    setQ('')
    setQty(1)
    setNums(suggest(1))
    setDate(today())
    setRecipient(s.settings.inventory.defaultRecipient)
    setArea(s.settings.inventory.defaultArea)
    setNotes('')
    setErr('')
  }, [open, initialRef]) // eslint-disable-line
  const stock = stockByReference(s)
  const refs = s.catalogs.references
    .filter((r) => r.active || (stock.get(r.id) ?? 0) > 0)
    .filter((r) => {
      const t = normQ(q)
      return !t || [r.name, referenceFull(s, r.id), nm(s.catalogs.materials, r.material), r.code ?? ''].join(' ').toLowerCase().includes(t)
    })
    .sort((a, b) => (stock.get(b.id) ?? 0) - (stock.get(a.id) ?? 0) || a.name.localeCompare(b.name))
  const r = s.catalogs.references.find((x) => x.id === ref)
  const avail = r ? (stock.get(r.id) ?? 0) : 0
  const min = r ? minStockOf(s, r) : 0
  const sameName = r ? s.catalogs.references.filter((x) => x.id !== r.id && x.name === r.name && (stock.get(x.id) ?? 0) > 0) : []
  const recipients = [...new Set([s.settings.inventory.defaultRecipient, ...(s.discs.map((d) => d.deliveredTo).filter(Boolean) as string[])])]
  const changeQty = (n: number) => {
    const v = Math.max(1, Math.min(avail || 1, n))
    setQty(v)
    setNums(suggest(v, nums))
    setErr('')
  }
  const numErr = nums.map(
    (n, i) =>
      numberError(s, n) ?? (n && nums.findIndex((x) => x.replace(/^0+/, '') === n.replace(/^0+/, '')) !== i ? 'Número repetido en esta entrega.' : null),
  )
  const pickRef = (id: string) => {
    setRef(id)
    setQty(1)
    setNums(suggest(1))
    setErr('')
  }
  const save = () => {
    if (!r) return setErr('Selecciona la referencia que se entregará.')
    const res = act.deliverDiscs({ reference: r.id, numbers: nums, date, recipient, area, notes })
    if (res.error) return setErr(res.error)
    toast({
      tone: 'ok',
      title: `Entregado a ${recipient}: ${qty} × ${r.name}`,
      body: `Disco${qty > 1 ? 's' : ''} ${nums.map((n) => '#' + n).join(', ')} en utilización. Quedan ${res.remaining} disponibles.`,
    })
    if ((res.remaining ?? 0) <= (res.min ?? 0))
      toast({
        tone: 'warn',
        title: res.remaining ? `Stock bajo: ${referenceFull(s, r.id)}` : `Agotado: ${referenceFull(s, r.id)}`,
        body: `Quedan ${res.remaining} disco(s); el mínimo configurado es ${res.min}. Registra un ingreso para reponer.`,
      })
    onClose()
  }
  const after = avail - qty
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Entregar disco"
      subtitle="Camila asigna el número y entrega el disco a fresado"
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={PackageMinus} disabled={!r || avail < 1 || qty > avail || numErr.some(Boolean)} onClick={save}>
            Confirmar entrega{qty > 1 ? ` (${qty})` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!r ? (
          <div>
            <span className="label">Referencia</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
              <input
                ref={focusOnMount}
                className="input pl-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Ej.: 98×18 A2"
                aria-label="Buscar referencia"
              />
            </div>
            <div className="mt-2 max-h-[45vh] space-y-1.5 overflow-y-auto">
              {refs.map((x) => {
                const n = stock.get(x.id) ?? 0
                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => pickRef(x.id)}
                    className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand"
                  >
                    <Disc3 className="h-5 w-5 text-brand" />
                    <span className="min-w-0 flex-1">
                      <b className="text-sm">{x.name}</b>
                      <span className="block text-xs text-ink-3">
                        {nm(s.catalogs.brands, x.brand)} {nm(s.catalogs.discTypes, x.type)} · {nm(s.catalogs.materials, x.material)}
                      </span>
                    </span>
                    <span className="text-sm font-semibold">{n}</span>
                    <StockBadge qty={n} min={minStockOf(s, x)} />
                  </button>
                )
              })}
              {!refs.length && <p className="py-4 text-center text-sm text-ink-3">Ninguna referencia coincide con «{q}».</p>}
            </div>
          </div>
        ) : (
          <>
            <RefSummary
              r={r}
              qty={avail}
              action={
                !initialRef && (
                  <Button size="sm" variant="ghost" onClick={() => setRef('')}>
                    Cambiar
                  </Button>
                )
              }
            />
            {avail < 1 ? (
              <Alert tone="bad" title="Referencia agotada">
                No hay discos disponibles de {referenceFull(s, r.id)}. La entrega no se puede registrar hasta que ingresen discos nuevos.
                {sameName.length > 0 && (
                  <>
                    {' '}
                    Hay existencias de {sameName.map((x) => `${referenceFull(s, x.id)} (${stock.get(x.id)})`).join(', ')}, pero es otra marca o tipo: confírmalo
                    con Edgar antes de entregarla.
                  </>
                )}
              </Alert>
            ) : (
              <>
                <div className="flex flex-wrap items-end gap-4">
                  <Field label="Cantidad a entregar" className="w-40">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Restar"
                        className="flex h-10 w-9 items-center justify-center rounded-lg border border-line disabled:opacity-40"
                        disabled={qty <= 1}
                        onClick={() => changeQty(qty - 1)}
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="flex h-10 w-12 items-center justify-center text-lg font-bold" aria-live="polite">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label="Sumar"
                        disabled={qty >= avail}
                        className="flex h-10 w-9 items-center justify-center rounded-lg border border-line disabled:opacity-40"
                        onClick={() => changeQty(qty + 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </Field>
                  <p className="pb-2 text-xs text-ink-3">
                    Disponibles: <b>{avail}</b> · después de la entrega: <b>{after}</b> (mínimo {min})
                  </p>
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="label mb-0">
                      Número de cada disco <span className="text-bad">*</span>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={Wand2}
                      onClick={() => {
                        setNums(suggest(qty))
                        setErr('')
                      }}
                    >
                      Sugerir consecutivos
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {nums.map((n, i) => (
                      <div key={i}>
                        <div className="flex items-center gap-2">
                          <span className="w-14 shrink-0 text-xs text-ink-3">Disco {i + 1}</span>
                          <DiscNumberInput
                            value={n}
                            error={!!numErr[i]}
                            ariaLabel={`Número del disco ${i + 1}`}
                            onChange={(v) => {
                              setNums(nums.map((x, k) => (k === i ? v : x)))
                              setErr('')
                            }}
                          />
                        </div>
                        {numErr[i] && <p className="mt-1 pl-16 text-xs text-bad">{numErr[i]}</p>}
                      </div>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-ink-3">
                    Se sugiere el siguiente consecutivo. Puedes modificarlo; no se aceptan números repetidos ni de discos retirados.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Fecha de entrega" required>
                    <input type="date" className="input" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
                  </Field>
                  <Field label="Área" required>
                    <Segmented value={area} onChange={setArea} options={opt(s.catalogs.areas).map((o) => ({ value: o.value, label: o.label }))} />
                  </Field>
                  <Field label="Persona que recibe" required>
                    <input className="input" list="inv-recipients" value={recipient} onChange={(e) => setRecipient(e.target.value)} />
                    <datalist id="inv-recipients">
                      {recipients.map((x) => (
                        <option key={x} value={x} />
                      ))}
                    </datalist>
                  </Field>
                  <Field label="Observaciones">
                    <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
                  </Field>
                </div>
                {after <= min && (
                  <Alert tone="warn" title={after ? 'La referencia quedará con stock bajo' : 'La referencia quedará agotada'}>
                    Después de esta entrega quedarán {after} disco(s) de {r.name}; el mínimo configurado es {min}.
                  </Alert>
                )}
              </>
            )}
          </>
        )}
        {err && <Alert tone="bad">{err}</Alert>}
      </div>
    </Modal>
  )
}

// ---------- Registrar devolución ----------
export function ReturnModal({ open, onClose, discId }: { open: boolean; onClose: () => void; discId?: string }) {
  const { s, act, toast } = useApp()
  const [id, setId] = useState('')
  const [q, setQ] = useState('')
  const [date, setDate] = useState(today())
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (open) {
      setId(discId ?? '')
      setQ('')
      setDate(today())
      setReason('')
      setNotes('')
      setErr('')
    }
  }, [open, discId])
  const d = s.discs.find((x) => x.id === id)
  const c = s.catalogs
  const t = normQ(q).replace(/^#/, '')
  const inUse = s.discs
    .filter((x) => x.status === 'en_uso')
    .filter(
      (x) => !t || [(x.number ?? PENDING_NUMBER).replace(/^#/, ''), referenceFull(s, x.reference), x.deliveredTo ?? ''].join(' ').toLowerCase().includes(t),
    )
    .sort((a, b) => (a.number === '#' + t ? -1 : 0) - (b.number === '#' + t ? -1 : 0) || (b.deliveredAt ?? '').localeCompare(a.deliveredAt ?? ''))
  const exact = t ? findDisc(s, t) : undefined
  const u = d ? discUsage(s, d.id) : null
  const days = d ? daysBetween(d.deliveredAt, date) : null
  const save = () => {
    const r = act.returnDisc({ discId: id, finishedAt: date, status: 'retirado', reason, notes })
    if (r.error) return setErr(r.error)
    toast({
      tone: 'ok',
      title: `Devolución registrada: disco ${d?.number ?? ''}`,
      body: 'El disco quedó retirado y conserva su historial. Las existencias disponibles no cambian.',
    })
    onClose()
  }
  const rows = d
    ? [
        ['Referencia', d.reference ? referenceFull(s, d.reference) : '—'],
        ['Material', nm(c.materials, d.material)],
        ['Marca', nm(c.brands, d.brand)],
        ['Tipo', nm(c.discTypes, d.type ?? c.references.find((r) => r.id === d.reference)?.type)],
        ['Color', nm(c.colors, d.color)],
        ['Altura', nm(c.thicknesses, d.thickness)],
        ['Fecha de entrega', d.deliveredAt ? `${fdate(d.deliveredAt)} · ${d.deliveredTo ?? '—'} · ${nm(c.areas, d.area)}` : '—'],
        ['Trabajos asociados', `${u!.jobs} trabajo(s) · ${u!.units} unidades fresadas · ${u!.orders.length} órdenes`],
      ]
    : []
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar devolución"
      subtitle="Edgar terminó de utilizar el disco y lo devuelve"
      size="lg"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Undo2} disabled={!d} onClick={save}>
            Confirmar devolución
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {!d ? (
          <div>
            <span className="label">Número del disco devuelto</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
              <input
                ref={focusOnMount}
                className="input pl-9"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && exact?.status === 'en_uso') setId(exact.id)
                }}
                placeholder="Ej.: #252"
                aria-label="Buscar disco por número"
              />
            </div>
            {exact && exact.status !== 'en_uso' && (
              <p className="mt-1.5 text-xs text-warn">
                El disco {exact.number} está {DISC_STATUS_LABEL[exact.status].toLowerCase()}
                {exact.finishedAt ? ` desde el ${fdate(exact.finishedAt)}` : ''}; no se puede registrar otra devolución.
              </p>
            )}
            <div className="mt-2 max-h-[45vh] space-y-1.5 overflow-y-auto">
              {inUse.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => {
                    setId(x.id)
                    setErr('')
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-left hover:border-brand"
                >
                  <Disc3 className="h-5 w-5 text-brand" />
                  <span className="min-w-0 flex-1">
                    <DiscNumber d={x} className="text-sm" />
                    <span className="block text-xs text-ink-3">
                      {x.reference ? referenceFull(s, x.reference) : `${nm(c.materials, x.material)} · ${nm(c.brands, x.brand)}`} · entregado{' '}
                      {fdate(x.deliveredAt)} a {x.deliveredTo ?? '—'}
                    </span>
                  </span>
                </button>
              ))}
              {!inUse.length && <p className="py-4 text-center text-sm text-ink-3">No hay discos en utilización que coincidan.</p>}
            </div>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-line p-3">
              <div className="mb-2 flex items-center gap-3">
                <Disc3 className="h-6 w-6 text-brand" />
                <p className="flex-1 text-lg">
                  <DiscNumber d={d} />
                </p>
                {!discId && (
                  <Button size="sm" variant="ghost" onClick={() => setId('')}>
                    Cambiar
                  </Button>
                )}
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr_auto_1fr]">
                {rows.map(([k, v]) => (
                  <React.Fragment key={k}>
                    <dt className="text-ink-3">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </React.Fragment>
                ))}
              </dl>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Fecha final de utilización" required hint={d.deliveredAt ? `No puede ser anterior al ${fdate(d.deliveredAt)}.` : undefined}>
                <input type="date" className="input" value={date} min={d.deliveredAt?.slice(0, 10)} max={today()} onChange={(e) => setDate(e.target.value)} />
              </Field>
              <Field label="Motivo de retiro (opcional)">
                <Select value={reason} onChange={setReason} placeholder="Sin motivo" options={opt(c.retireReasons)} />
              </Field>
              <Field label="Observaciones" className="sm:col-span-2">
                <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
              </Field>
            </div>
            <Alert tone="info">
              {days !== null && days >= 0 ? (
                <>
                  Duración de utilización: <b>{days} días</b>.{' '}
                </>
              ) : null}
              El disco pasará a <b>Retirado</b>, conserva su historial y no vuelve a las existencias disponibles.
            </Alert>
          </>
        )}
        {err && <Alert tone="bad">{err}</Alert>}
      </div>
    </Modal>
  )
}

// ---------- Asignar o corregir número (registros heredados) ----------
export function AssignNumberModal({ disc, onClose }: { disc: Disc | null; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [n, setN] = useState('')
  const [why, setWhy] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (disc) {
      setN(disc.number ? '' : nextDiscNumbers(s, 1)[0].slice(1))
      setWhy('')
      setErr('')
    }
  }, [disc]) // eslint-disable-line
  if (!disc) return null
  const correcting = !!disc.number
  const save = () => {
    const e = numberError(s, n, disc.id)
    if (e) return setErr(e)
    if (correcting && why.trim().length < 5) return setErr('Indica el motivo de la corrección (mínimo 5 caracteres).')
    const r = act.assignNumber(disc.id, n, why.trim() || undefined)
    if (r.error) return setErr(r.error)
    toast({
      tone: 'ok',
      title: `Número #${n.replace(/^0+/, '')} ${correcting ? 'corregido' : 'asignado'}`,
      body: 'Ya puede seleccionarse en las verificaciones.',
    })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={correcting ? `Corregir número del disco ${disc.number}` : 'Asignar número de disco'}
      subtitle={disc.reference ? referenceFull(s, disc.reference) : nm(s.catalogs.brands, disc.brand)}
      size="sm"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={Hash} disabled={!n} onClick={save}>
            {correcting ? 'Guardar corrección' : 'Asignar número'}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field
          label="Número de disco"
          error={err}
          hint={correcting ? 'El número anterior se conserva en el historial.' : 'Se sugiere el siguiente consecutivo. Debe ser único.'}
        >
          <DiscNumberInput
            autoFocus
            value={n}
            error={!!err}
            ariaLabel="Número de disco"
            onChange={(v) => {
              setN(v)
              setErr('')
            }}
          />
        </Field>
        {correcting && (
          <Field label="Motivo de la corrección" required>
            <input className="input" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Ej.: Se digitó mal el número." />
          </Field>
        )}
      </div>
    </Modal>
  )
}

// ---------- Corregir movimiento ----------
export function CorrectMovementModal({ movement, onClose }: { movement: InventoryMovement | null; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [d, setD] = useState<any>({})
  const [why, setWhy] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => {
    if (movement) {
      setD({
        date: movement.date,
        recipient: movement.recipient ?? '',
        area: movement.area ?? '',
        notes: movement.notes ?? '',
        status: movement.toStatus,
        reason: movement.reason ?? '',
        supplier: movement.supplier ?? '',
      })
      setWhy('')
      setErr('')
    }
  }, [movement])
  if (!movement) return null
  const t = movement.type
  const save = () => {
    const ch: any = { date: d.date, notes: d.notes || undefined }
    if (t === 'entrega') {
      ch.recipient = d.recipient
      ch.area = d.area
    }
    if (t === 'devolucion') {
      ch.status = d.status
      ch.reason = d.reason || undefined
    }
    if (t === 'ingreso') ch.supplier = d.supplier
    const r = act.correctMovement(movement.id, ch, why)
    if (r.error) return setErr(r.error)
    toast({ tone: 'ok', title: 'Movimiento corregido', body: 'Se conservó el valor anterior en el historial de auditoría.' })
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Corregir ${MOVE_LABEL[t].toLowerCase()}`}
      subtitle={`${fdate(movement.date)} · ${movement.qty} disco(s) · ${movement.reference ? referenceFull(s, movement.reference) : ''}`}
      size="md"
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" icon={PencilLine} onClick={save}>
            Guardar corrección
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Alert tone="info">
          La corrección actualiza los discos, las existencias y los indicadores, pero conserva el valor anterior y la justificación en el historial.
        </Alert>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t === 'devolucion' ? 'Fecha final' : t === 'entrega' ? 'Fecha de entrega' : t === 'ingreso' ? 'Fecha de ingreso' : 'Fecha'}>
            <input type="date" className="input" value={d.date ?? ''} max={today()} onChange={(e) => setD({ ...d, date: e.target.value })} />
          </Field>
          {t === 'ingreso' && (
            <Field label="Proveedor">
              <Select value={d.supplier} onChange={(v) => setD({ ...d, supplier: v })} placeholder="Sin proveedor" options={opt(s.catalogs.suppliers)} />
            </Field>
          )}
          {t === 'entrega' && (
            <Field label="Persona que recibió">
              <input className="input" value={d.recipient} onChange={(e) => setD({ ...d, recipient: e.target.value })} />
            </Field>
          )}
          {t === 'entrega' && (
            <Field label="Área">
              <Select value={d.area} onChange={(v) => setD({ ...d, area: v })} options={opt(s.catalogs.areas)} />
            </Field>
          )}
          {t === 'devolucion' && d.status === 'eliminado' && (
            <Field label="Estado final">
              <Segmented
                value={d.status}
                onChange={(v) => setD({ ...d, status: v })}
                options={[
                  { value: 'retirado', label: 'Retirado' },
                  { value: 'eliminado', label: 'Eliminado' },
                ]}
              />
            </Field>
          )}
          {t === 'devolucion' && (
            <Field label="Motivo de retiro">
              <Select value={d.reason} onChange={(v) => setD({ ...d, reason: v })} placeholder="Sin motivo" options={opt(s.catalogs.retireReasons)} />
            </Field>
          )}
          <Field label="Observaciones" className="sm:col-span-2">
            <input className="input" value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} />
          </Field>
        </div>
        <Field label="Justificación de la corrección" required>
          <textarea
            rows={3}
            className="input h-auto py-2"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder="Ej.: La entrega fue el lunes, no el martes."
          />
        </Field>
        {movement.corrections?.length ? (
          <div className="rounded-xl bg-canvas p-3 text-xs">
            <p className="mb-1 font-semibold">Correcciones anteriores</p>
            {movement.corrections.map((c, i) => (
              <p key={i} className="text-ink-2">
                {fdatetime(c.at)} · {c.reason}
              </p>
            ))}
          </div>
        ) : null}
        {err && <Alert tone="bad">{err}</Alert>}
      </div>
    </Modal>
  )
}

// ---------- Tabla de movimientos ----------
const CORRECTABLE = new Set(['entrega', 'devolucion', 'ingreso', 'importacion'])
export function MovementsTable({
  rows,
  onCorrect,
  pageSize = 15,
}: {
  rows: InventoryMovement[]
  onCorrect?: (m: InventoryMovement) => void
  pageSize?: number
}) {
  const { s } = useApp()
  /** Solo se muestran números de disco (los ingresos se expresan en cantidad). */
  const discsCell = (m: InventoryMovement) => {
    if (m.type === 'ingreso') return <span className="text-xs text-ink-3">—</span>
    const ds = m.discIds.map((id) => s.discs.find((d) => d.id === id)).filter(Boolean) as Disc[]
    if (!ds.length) return <span className="text-xs text-ink-3">—</span>
    return (
      <span className="flex flex-wrap gap-1">
        {ds.slice(0, 4).map((d) => (
          <a
            key={d.id}
            href={'#/discos/' + d.id}
            onClick={(e) => e.stopPropagation()}
            className={cx('text-xs font-semibold hover:underline', d.number ? 'text-brand' : 'italic text-warn')}
          >
            {d.number ?? PENDING_NUMBER}
          </a>
        ))}
        {ds.length > 4 && <span className="text-xs text-ink-3">+{ds.length - 4}</span>}
      </span>
    )
  }
  const extra = (m: InventoryMovement) =>
    [
      m.supplier && `Proveedor: ${nm(s.catalogs.suppliers, m.supplier)}`,
      m.recipient && `Recibe: ${m.recipient}`,
      m.area && nm(s.catalogs.areas, m.area),
      m.reason && (s.catalogs.retireReasons.find((r) => r.id === m.reason)?.name ?? m.reason),
      m.notes,
    ]
      .filter(Boolean)
      .join(' · ')
  return (
    <DataTable
      rows={rows}
      rowKey={(m) => m.id}
      pageSize={pageSize}
      empty="Sin movimientos con los filtros seleccionados."
      columns={[
        { key: 'f', label: 'Fecha', render: (m) => <span className="whitespace-nowrap">{fdate(m.date)}</span> },
        {
          key: 't',
          label: 'Movimiento',
          render: (m) => (
            <span className="flex flex-wrap items-center gap-1">
              <Badge tone={MOVE_TONE[m.type]}>{MOVE_LABEL[m.type]}</Badge>
              {!!m.corrections?.length && <Badge tone="warn">Corregido</Badge>}
            </span>
          ),
        },
        { key: 'r', label: 'Referencia', render: (m) => <span className="text-sm">{m.reference ? referenceFull(s, m.reference) : '—'}</span> },
        { key: 'q', label: 'Cant.', align: 'right', render: (m) => <b>{m.qty}</b> },
        { key: 'u', label: 'Disco', render: discsCell },
        {
          key: 'st',
          label: 'Estado',
          render: (m) => (
            <span className="whitespace-nowrap text-xs text-ink-2">
              {m.fromStatus ? DISC_STATUS_LABEL[m.fromStatus] : '—'} <ArrowRight className="inline h-3 w-3" />{' '}
              {m.toStatus ? DISC_STATUS_LABEL[m.toStatus] : '—'}
            </span>
          ),
        },
        { key: 'b', label: 'Responsable', render: (m) => <span className="text-xs text-ink-2">{m.by}</span> },
        {
          key: 'o',
          label: 'Observaciones',
          render: (m) => (
            <span className="block max-w-[280px] text-xs text-ink-2">
              {m.type === 'correccion' ? (
                <>
                  <b>Justificación:</b> {m.reason} · {m.notes}
                </>
              ) : (
                extra(m) || '—'
              )}
            </span>
          ),
        },
        {
          key: 'a',
          label: '',
          render: (m) =>
            onCorrect && CORRECTABLE.has(m.type) ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => {
                  e.stopPropagation()
                  onCorrect(m)
                }}
              >
                Corregir
              </Button>
            ) : null,
        },
      ]}
      mobileCard={(m) => (
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <Badge tone={MOVE_TONE[m.type]}>{MOVE_LABEL[m.type]}</Badge>
              <b className="text-sm">
                {m.qty} × {m.reference ? referenceFull(s, m.reference) : 'disco'}
              </b>
            </span>
            <span className="text-xs text-ink-3">{fdate(m.date)}</span>
          </div>
          <div className="mt-1">{discsCell(m)}</div>
          <p className="mt-0.5 text-xs text-ink-3">
            {m.type === 'correccion' ? `Justificación: ${m.reason}` : extra(m)}
            {m.corrections?.length ? ' · corregido' : ''}
          </p>
          {onCorrect && CORRECTABLE.has(m.type) && (
            <Button size="sm" variant="ghost" className="mt-1 -ml-2" onClick={() => onCorrect(m)}>
              Corregir
            </Button>
          )}
        </div>
      )}
    />
  )
}

// ---------- Línea de tiempo visual del ciclo del disco ----------
export function DiscLifecycle({ d }: { d: Disc }) {
  const { s } = useApp()
  const storeDays = daysBetween(d.receivedAt, d.deliveredAt ?? (d.status === 'disponible' ? today() : undefined))
  const useDays = daysBetween(d.deliveredAt, d.finishedAt ?? (d.status === 'en_uso' ? today() : undefined))
  const final = d.status === 'retirado' || d.status === 'eliminado'
  const steps = [
    {
      icon: PackagePlus,
      title: 'Ingreso',
      date: d.receivedAt,
      sub: d.origin === 'ingreso' ? (d.supplier ? `Proveedor ${nm(s.catalogs.suppliers, d.supplier)}` : 'Ingreso registrado') : 'Ingreso no documentado',
      done: !!d.receivedAt,
      muted: d.origin !== 'ingreso',
    },
    { icon: Hash, title: 'Número de disco', date: undefined, sub: d.number ?? PENDING_NUMBER, done: !!d.number },
    {
      icon: PackageCheck,
      title: 'Entrega',
      date: d.deliveredAt,
      sub: d.deliveredTo
        ? `A ${d.deliveredTo}${d.area ? ' · ' + nm(s.catalogs.areas, d.area) : ''}`
        : d.status === 'disponible'
          ? 'En inventario'
          : 'Fecha no registrada',
      done: d.status !== 'disponible',
    },
    {
      icon: final ? Flag : CalendarCheck,
      title: final ? DISC_STATUS_LABEL[d.status] : 'Fin de utilización',
      date: d.finishedAt,
      sub: final ? (d.retireReason ? nm(s.catalogs.retireReasons, d.retireReason) : 'Sin motivo') : d.status === 'en_uso' ? 'En utilización' : 'Pendiente',
      done: final,
    },
  ]
  return (
    <div>
      <ol className="grid gap-3 sm:grid-cols-4">
        {steps.map((st, i) => (
          <li key={st.title} className="relative">
            {i < steps.length - 1 && (
              <span
                className={cx(
                  'absolute left-[18px] top-9 h-[calc(100%-20px)] w-0.5 sm:left-9 sm:top-[18px] sm:h-0.5 sm:w-[calc(100%-24px)]',
                  steps[i + 1].done ? 'bg-brand' : 'bg-line',
                )}
              />
            )}
            <div className="relative flex gap-3 sm:flex-col sm:gap-2">
              <span
                className={cx(
                  'z-[1] flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                  st.done ? 'bg-brand text-white' : 'border-2 border-dashed border-line bg-surface text-ink-3',
                )}
              >
                <st.icon className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold">{st.title}</p>
                <p className="text-xs text-ink-2">{st.date ? fdate(st.date) : st.title === 'Número de disco' ? '' : '—'}</p>
                <p className={cx('text-xs', st.muted || !st.done ? 'text-ink-3' : 'text-ink-2')}>{st.sub}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        {storeDays !== null && (
          <Badge tone="mute">
            En inventario: {storeDays} días{d.status === 'disponible' ? ' (hasta hoy)' : ''}
          </Badge>
        )}
        {useDays !== null ? (
          <Badge tone="brand">
            Utilización: {useDays} días{d.status === 'en_uso' ? ' (en curso)' : ''}
          </Badge>
        ) : (
          d.status !== 'disponible' && <Badge tone="mute">Duración de utilización: sin fechas suficientes</Badge>
        )}
        <span className="flex items-center gap-1 text-ink-3">
          <AlertTriangle className="h-3 w-3" />
          No se estima desgaste ni capacidad restante: no hay información suficiente para calcularlos.
        </span>
      </div>
    </div>
  )
}
export const useStockMap = () => {
  const { s } = useApp()
  return useMemo(() => stockByReference(s), [s])
}
