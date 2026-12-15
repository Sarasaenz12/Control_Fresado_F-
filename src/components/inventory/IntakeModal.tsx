import { useEffect, useState } from 'react'
import { PackagePlus, Trash2, Plus, Minus, FileText } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select } from '../ui'
import { nm } from '../domain'
import { referenceFull, stockByReference } from '../../domain/inventory'
import { today } from '../../domain/labels'
import { NewReferenceModal } from './NewReferenceModal'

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
