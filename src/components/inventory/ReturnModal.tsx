import React, { useEffect, useState } from 'react'
import { Undo2, Search, Disc3 } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Field, Modal, Select } from '../ui'
import { DiscNumber, nm } from '../domain'
import { focusOnMount } from '../focus'
import { DISC_STATUS_LABEL, PENDING_NUMBER, daysBetween, discUsage, findDisc, referenceFull } from '../../domain/inventory'
import { fdate, today } from '../../domain/labels'
import { opt } from './shared'
import { normQ } from './shared'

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
