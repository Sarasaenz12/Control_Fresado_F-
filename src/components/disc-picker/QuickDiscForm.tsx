import { useEffect, useRef, useState } from 'react'
import { History } from 'lucide-react'
import { useApp } from '../../store/store'
import { Badge, Button, Field, Select, cx } from '../ui'
import { referenceFull } from '../../domain/inventory'
import { today } from '../../domain/labels'
import { applyReference, newQuickDisc, quickDiscInput, validateQuickDisc, type QuickDisc } from '../../domain/discPicker'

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
  const [d, setD] = useState<QuickDisc>(() => newQuickDisc(s, initialId, material))
  const [err, setErr] = useState<Record<string, string>>({})
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [])
  const opt = (l: { id: string; name: string; active: boolean }[]) => l.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name }))
  const save = () => {
    const e = validateQuickDisc(s, d, !!full, today())
    setErr(e)
    if (Object.keys(e).length) return
    const input = quickDiscInput(d, !!full)
    const newId = act.createDisc(input)
    toast({ tone: 'ok', title: `Disco ${input.id} registrado`, body: 'Sin ingreso documentado: no suma al inventario disponible.' })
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
            onChange={(id) => setD(applyReference(c, d, id))}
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
