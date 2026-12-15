import { useEffect, useState } from 'react'
import { PackageMinus, Plus, Minus, Search, Disc3, Wand2 } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Segmented } from '../ui'
import { nm } from '../domain'
import { focusOnMount } from '../focus'
import { minStockOf, nextDiscNumbers, numberError, referenceFull, stockByReference } from '../../domain/inventory'
import { today } from '../../domain/labels'
import { opt } from './shared'
import { normQ } from './shared'
import { StockBadge } from './shared'
import { DiscNumberInput } from './shared'
import { RefSummary } from './shared'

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
