import { useApp } from '../store/store'
import { Field, Select } from './ui'
import { nm } from './domain'
import { referenceName } from '../domain/inventory'

/** Campos de una referencia con nombre legible generado automáticamente. */
export function ReferenceFields({ d, setD }: { d: any; setD: (d: any) => void }) {
  const { s } = useApp()
  const c = s.catalogs
  const opt = (l: { id: string; name: string; active: boolean }[]) => l.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name }))
  const ready = d.diameter && d.thickness && d.color
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Material" required>
          <Select value={d.material} onChange={(v) => setD({ ...d, material: v })} placeholder="—" options={opt(c.materials)} />
        </Field>
        <Field label="Marca" required>
          <Select value={d.brand} onChange={(v) => setD({ ...d, brand: v })} placeholder="—" options={opt(c.brands)} />
        </Field>
        <Field label="Tipo de disco" required>
          <Select value={d.type} onChange={(v) => setD({ ...d, type: v })} placeholder="—" options={opt(c.discTypes)} />
        </Field>
        <Field label="Diámetro" required>
          <Select value={d.diameter} onChange={(v) => setD({ ...d, diameter: v })} placeholder="—" options={opt(c.diameters)} />
        </Field>
        <Field label="Altura" required>
          <Select value={d.thickness} onChange={(v) => setD({ ...d, thickness: v })} placeholder="—" options={opt(c.thicknesses)} />
        </Field>
        <Field label="Color" required>
          <Select value={d.color} onChange={(v) => setD({ ...d, color: v })} placeholder="—" options={opt(c.colors)} />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Código comercial" hint="Opcional, tal como aparece en el catálogo del proveedor.">
          <input className="input" value={d.code ?? ''} onChange={(e) => setD({ ...d, code: e.target.value })} placeholder="Ej.: AID-ST-98-18-A2" />
        </Field>
        <Field label="Stock mínimo" hint={`Vacío = mínimo general (${s.settings.inventory.minStock}).`}>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            className="input"
            value={d.minStock ?? ''}
            onChange={(e) => setD({ ...d, minStock: e.target.value === '' ? undefined : e.target.value })}
            placeholder={String(s.settings.inventory.minStock)}
          />
        </Field>
      </div>
      <div className="rounded-xl bg-canvas px-3 py-2.5 text-sm">
        <span className="text-xs text-ink-3">Nombre generado: </span>
        <b>{ready ? referenceName(c, d) : '—'}</b>
        {ready && d.brand && (
          <span className="text-ink-2">
            {' '}
            · {nm(c.brands, d.brand)} {nm(c.discTypes, d.type)}
          </span>
        )}
      </div>
    </div>
  )
}
