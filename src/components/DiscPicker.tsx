// ===== Selector de disco con autocompletado, asignación de número y creación rápida en línea =====
// Usa los mismos discos del inventario: el valor es el identificador interno estable; se busca por número de fresado.
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Plus, Disc3, Hash, History } from 'lucide-react'
import type { Disc } from '../models/types'
import { useApp } from '../store/store'
import { Badge, Button, Field, Select, cx } from './ui'
import { focusOnMount } from './focus'
import { DiscSpecs, DiscStatusBadge, matColor, nm } from './domain'
import { NUMBER_RE, PENDING_NUMBER, findDisc, normalizeNumber, referenceFull } from '../domain/inventory'
import { today } from '../domain/labels'

export const normalizeDisc = normalizeNumber
const STATUS_ORDER = { en_uso: 0, retirado: 1, eliminado: 2, disponible: 3 } as const

export function DiscPicker({
  value,
  onChange,
  material,
  autoFocus,
  placeholder,
}: {
  value: string
  onChange: (id: string) => void
  material?: string
  autoFocus?: boolean
  placeholder?: string
}) {
  const { s } = useApp()
  const selected = s.discs.find((d) => d.id === value)
  const [q, setQ] = useState(selected?.number ?? selected?.id ?? value)
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<null | 'crear' | 'asignar'>(null)
  useEffect(() => {
    const d = s.discs.find((x) => x.id === value)
    setQ(d ? (d.number ?? d.id) : value)
  }, [value]) // eslint-disable-line
  const typed = normalizeNumber(q)
  const disc = typed ? findDisc(s, typed) : undefined
  const exists = !!disc && disc.status !== 'disponible'
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase().replace(/x/g, '×')
    const list = s.discs
      .filter((d) => d.status !== 'disponible')
      .filter((d) => {
        if (!t) return true
        const ref = s.catalogs.references.find((r) => r.id === d.reference)
        return [d.number ?? '', d.id, ref?.name ?? '', nm(s.catalogs.brands, d.brand)].join(' ').toLowerCase().includes(t)
      })
    return list
      .sort(
        (a, b) =>
          STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
          (a.material === material ? -1 : 0) - (b.material === material ? -1 : 0) ||
          (a.number ?? 'zz').localeCompare(b.number ?? 'zz'),
      )
      .slice(0, 8)
  }, [q, s.discs, s.catalogs, material])
  const pendingNumber = s.discs.filter((d) => d.status === 'en_uso' && !d.number)
  const canBeNumber = typed && NUMBER_RE.test(typed) && !disc

  const commit = (d?: Disc) => {
    if (d && d.status !== 'disponible') {
      setQ(d.number ?? d.id)
      onChange(d.id)
    } else onChange('')
    setOpen(false)
  }

  return (
    <div className="relative">
      <div className="relative">
        <Disc3 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" />
        <input
          ref={autoFocus ? focusOnMount : undefined}
          value={q}
          placeholder={placeholder ?? 'Número de disco, ej. 252'}
          autoCapitalize="characters"
          spellCheck={false}
          onChange={(e) => {
            setQ(e.target.value)
            setOpen(true)
            setMode(null)
            const d = findDisc(s, normalizeNumber(e.target.value))
            onChange(d && d.status !== 'disponible' ? d.id : '')
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit(disc)
            }
          }}
          className={cx('input h-11 pl-9 font-semibold uppercase tracking-wide', exists && 'border-ok/60 bg-ok-bg/30')}
          aria-label="Número de disco"
        />
        {exists && <CheckCircle2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ok" />}
      </div>
      {open && !exists && (matches.length > 0 || canBeNumber) && (
        <div role="listbox" className="absolute left-0 right-0 top-12 z-30 max-h-80 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-pop">
          {matches.map((d) => (
            <button
              key={d.id}
              role="option"
              type="button"
              onMouseDown={() => commit(d)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-canvas"
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: matColor(d.material) }} />
              <span className={cx('text-sm font-semibold', !d.number && 'italic text-warn')}>{d.number ?? PENDING_NUMBER}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-ink-3">
                {d.reference
                  ? referenceFull(s, d.reference)
                  : `${nm(s.catalogs.materials, d.material)} · ${nm(s.catalogs.brands, d.brand)} · ${nm(s.catalogs.colors, d.color)} · ${nm(s.catalogs.thicknesses, d.thickness)}`}
              </span>
              {d.status !== 'en_uso' ? (
                <DiscStatusBadge s={d.status} />
              ) : material && d.material === material ? (
                <span className="text-[10px] font-semibold text-ok">Material sugerido</span>
              ) : null}
            </button>
          ))}
          {canBeNumber && (
            <>
              {pendingNumber.length > 0 && (
                <button
                  type="button"
                  onMouseDown={() => {
                    setMode('asignar')
                    setOpen(false)
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-brand hover:bg-brand-50"
                >
                  <Hash className="h-4 w-4" />
                  Asignar «{typed}» a un disco entregado sin número ({pendingNumber.length})
                </button>
              )}
              <button
                type="button"
                onMouseDown={() => {
                  setMode('crear')
                  setOpen(false)
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-ink-2 hover:bg-canvas"
              >
                <Plus className="h-4 w-4" />
                Registrar «{typed}» como disco sin ingreso documentado
              </button>
            </>
          )}
        </div>
      )}
      {exists && (
        <div className="mt-2 flex flex-wrap items-center gap-2 anim-in">
          {disc!.status !== 'en_uso' && <DiscStatusBadge s={disc!.status} />}
          <DiscSpecs s={s} d={disc!} compact />
        </div>
      )}
      {disc && disc.status === 'disponible' && (
        <p className="mt-1.5 text-xs text-bad">Ese disco sigue en el inventario disponible. Registra primero su entrega en Inventario.</p>
      )}
      {!disc && typed && !open && !mode && (
        <p className="mt-1.5 text-xs text-warn">
          El disco {typed} no existe.{' '}
          {canBeNumber && pendingNumber.length > 0 && (
            <>
              <button type="button" className="font-semibold underline" onClick={() => setMode('asignar')}>
                Asignarlo a un disco entregado
              </button>{' '}
              o{' '}
            </>
          )}
          <button type="button" className="font-semibold underline" onClick={() => setMode('crear')}>
            registrarlo ahora
          </button>
        </p>
      )}
      {mode === 'asignar' && (
        <AssignInline
          number={typed}
          onCancel={() => setMode(null)}
          onDone={(id) => {
            setMode(null)
            setQ(typed)
            onChange(id)
          }}
        />
      )}
      {mode === 'crear' && (
        <QuickDiscForm
          id={typed}
          material={material}
          onCancel={() => setMode(null)}
          onCreated={(id) => {
            setMode(null)
            setQ(typed)
            onChange(id)
          }}
        />
      )}
    </div>
  )
}

/** Asigna el número tecleado a una unidad entregada que aún no lo tiene (caso típico: Edgar ya marcó el disco). */
function AssignInline({ number, onCancel, onDone }: { number: string; onCancel: () => void; onDone: (id: string) => void }) {
  const { s, act, toast } = useApp()
  const list = s.discs.filter((d) => d.status === 'en_uso' && !d.number)
  const [pick, setPick] = useState(list.length === 1 ? list[0].id : '')
  const [err, setErr] = useState('')
  return (
    <div className="mt-3 rounded-xl border border-brand/30 bg-brand-50/40 p-3 anim-in">
      <p className="mb-2 text-sm font-semibold text-brand">Asignar el número {number}</p>
      <div className="space-y-1.5">
        {list.map((d) => (
          <label
            key={d.id}
            className={cx(
              'flex cursor-pointer items-center gap-2.5 rounded-lg border bg-surface px-3 py-2 text-sm',
              pick === d.id ? 'border-brand' : 'border-line',
            )}
          >
            <input type="radio" name="assign" aria-label={`Disco ${referenceFull(s, d.reference)}`} checked={pick === d.id} onChange={() => setPick(d.id)} />
            <span className="flex-1">
              <b>{referenceFull(s, d.reference)}</b>
              <span className="block text-xs text-ink-3">
                Entregado {d.deliveredAt ? d.deliveredAt.slice(0, 10) : '—'} a {d.deliveredTo ?? '—'}
              </span>
            </span>
          </label>
        ))}
      </div>
      {err && <p className="mt-2 text-xs text-bad">{err}</p>}
      <div className="mt-3 flex justify-end gap-2">
        <Button size="sm" onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          size="sm"
          variant="primary"
          disabled={!pick}
          onClick={() => {
            const r = act.assignNumber(pick, number)
            if (r.error) return setErr(r.error)
            toast({ tone: 'ok', title: `Número ${number} asignado`, body: 'El disco ya puede usarse en las verificaciones.' })
            onDone(pick)
          }}
        >
          Asignar número
        </Button>
      </div>
    </div>
  )
}

/** Registro de un disco cuyo ingreso no está documentado (no incrementa las existencias disponibles). */
export function QuickDiscForm({
  id: initialId,
  material,
  onCancel,
  onCreated,
  full,
}: {
  id?: string
  material?: string
  onCancel: () => void
  onCreated: (id: string) => void
  full?: boolean
}) {
  const { s, act, toast } = useApp()
  const c = s.catalogs
  const [d, setD] = useState({
    id: initialId ?? '',
    material: material ?? '',
    brand: '',
    color: '',
    thickness: '',
    area: s.settings.inventory.defaultArea,
    notes: '',
    reference: '',
    type: '',
    diameter: '',
    deliveredAt: '',
    status: 'en_uso' as 'en_uso' | 'retirado',
    finishedAt: '',
  })
  const [err, setErr] = useState<Record<string, string>>({})
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [])
  const opt = (l: { id: string; name: string; active: boolean }[]) => l.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name }))
  const setRef = (id: string) => {
    const r = c.references.find((x) => x.id === id)
    setD(
      r
        ? { ...d, reference: id, material: r.material, brand: r.brand, color: r.color, thickness: r.thickness, type: r.type, diameter: r.diameter }
        : { ...d, reference: '' },
    )
  }
  const save = () => {
    const e: Record<string, string> = {}
    const id = normalizeNumber(d.id)
    if (!NUMBER_RE.test(id)) e.id = 'Usa un número entero (ej. 252) o el identificador histórico del disco (ej. ZR-00160).'
    else if (findDisc(s, id)) e.id = 'Ya existe un disco con ese número. El número de disco es único.'
    ;(['material', 'brand', 'color', 'thickness', 'area'] as const).forEach((k) => {
      if (!d[k]) e[k] = 'Requerido'
    })
    if (d.deliveredAt && d.deliveredAt > today()) e.deliveredAt = 'No puede ser futura.'
    if (full && d.status === 'retirado' && d.finishedAt && d.deliveredAt && d.finishedAt < d.deliveredAt) e.finishedAt = 'No puede ser anterior a la entrega.'
    setErr(e)
    if (Object.keys(e).length) return
    const newId = act.createDisc({
      id,
      number: id,
      material: d.material,
      brand: d.brand,
      color: d.color,
      thickness: d.thickness,
      area: d.area,
      notes: d.notes || undefined,
      reference: d.reference || undefined,
      type: d.type || undefined,
      diameter: d.diameter || undefined,
      deliveredAt: d.deliveredAt || undefined,
      origin: full ? 'historico' : 'manual',
      status: full ? d.status : 'en_uso',
      finishedAt: full && d.status === 'retirado' ? d.finishedAt || undefined : undefined,
    })
    toast({ tone: 'ok', title: `Disco ${id} registrado`, body: 'Sin ingreso documentado: no suma al inventario disponible.' })
    onCreated(newId)
  }
  return (
    <div ref={ref} className={cx('anim-in', !full && 'mt-3 rounded-xl border border-brand/30 bg-brand-50/40 p-3')}>
      {!full && <p className="mb-1 text-sm font-semibold text-brand">Nuevo disco (ingreso no documentado)</p>}
      <p className="mb-2 flex items-start gap-1.5 text-xs text-ink-2">
        <History className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Para discos nuevos de bodega usa «Registrar ingreso» en Inventario. Este registro no incrementa las existencias.
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Field label="Número de disco" error={err.id} className="col-span-2 sm:col-span-1">
          <input className="input font-semibold uppercase" value={d.id} onChange={(e) => setD({ ...d, id: e.target.value })} />
        </Field>
        <Field label="Referencia (opcional)" className="col-span-2">
          <Select
            value={d.reference}
            onChange={setRef}
            placeholder="Sin referencia"
            options={c.references.filter((r) => r.active).map((r) => ({ value: r.id, label: referenceFull(s, r.id) }))}
          />
        </Field>
        <Field label="Material" error={err.material}>
          <Select value={d.material} onChange={(v) => setD({ ...d, material: v })} placeholder="—" options={opt(c.materials)} />
        </Field>
        <Field label="Marca" error={err.brand}>
          <Select value={d.brand} onChange={(v) => setD({ ...d, brand: v })} placeholder="—" options={opt(c.brands)} />
        </Field>
        <Field label="Tipo">
          <Select value={d.type} onChange={(v) => setD({ ...d, type: v })} placeholder="—" options={opt(c.discTypes)} />
        </Field>
        <Field label="Color" error={err.color}>
          <Select value={d.color} onChange={(v) => setD({ ...d, color: v })} placeholder="—" options={opt(c.colors)} />
        </Field>
        <Field label="Altura" error={err.thickness}>
          <Select value={d.thickness} onChange={(v) => setD({ ...d, thickness: v })} placeholder="—" options={opt(c.thicknesses)} />
        </Field>
        <Field label="Área" error={err.area}>
          <Select value={d.area} onChange={(v) => setD({ ...d, area: v })} placeholder="—" options={opt(c.areas)} />
        </Field>
        <Field label="Fecha de entrega (si se conoce)" error={err.deliveredAt}>
          <input type="date" className="input" value={d.deliveredAt} max={today()} onChange={(e) => setD({ ...d, deliveredAt: e.target.value })} />
        </Field>
        {full && (
          <Field label="Estado">
            <Select
              value={d.status}
              onChange={(v) => setD({ ...d, status: v as 'en_uso' })}
              options={[
                { value: 'en_uso', label: 'En utilización' },
                { value: 'retirado', label: 'Retirado' },
              ]}
            />
          </Field>
        )}
        {full && d.status === 'retirado' && (
          <Field label="Fecha final (si se conoce)" error={err.finishedAt}>
            <input type="date" className="input" value={d.finishedAt} max={today()} onChange={(e) => setD({ ...d, finishedAt: e.target.value })} />
          </Field>
        )}
        <Field label="Observaciones" className="col-span-2 sm:col-span-3">
          <input className="input" value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} placeholder="Opcional" />
        </Field>
      </div>
      {d.reference && (
        <div className="mt-2">
          <Badge tone="brand">{referenceFull(s, d.reference)}</Badge>
        </div>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button size="sm" onClick={onCancel}>
          Cancelar
        </Button>
        <Button size="sm" variant="primary" onClick={save}>
          Registrar disco
        </Button>
      </div>
    </div>
  )
}
