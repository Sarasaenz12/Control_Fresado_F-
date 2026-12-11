// ===== Flujo central: verificación de fresados (optimizado para celular) =====
import React, { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, ChevronRight, Minus, Plus, Trash2, ScanLine, CheckCircle2, AlertTriangle, Disc3, Clock, CloudOff, Lock, Layers } from 'lucide-react'
import type { Order, OrderLine } from '../models/types'
import { go, useApp } from '../store/store'
import { Alert, Badge, Button, ConfirmDialog, Empty, Field, SearchInput, Segmented, Stepper, cx } from '../components/ui'
import { AuthBadge, DiscChip, LineBadge, VerifBadge, nm, patientName, clientName, procName } from '../components/domain'
import { DiscPicker } from '../components/DiscPicker'
import { isMillable, lineRecords, lineStatus, orderStatus, validQty, requiresMilling } from '../domain/rules'
import { fdate, fdatetime, today } from '../domain/labels'
import { discLabelById, millingCheck, referenceFull } from '../domain/inventory'

type Mode = 'uno' | 'varios' | 'ninguno'
interface Entry {
  key: number
  disc: string
  qty: number
}
const STEPS = ['Orden', 'Procedimiento', 'Cantidades y discos', 'Resumen']

export function VerifyFlow({ orderId, lineId }: { orderId: string; lineId?: string }) {
  const { s, act, connection, toast } = useApp()
  const order = s.orders.find((o) => o.id === orderId)
  const [line, setLine] = useState<OrderLine | undefined>(order?.lines.find((l) => l.id === lineId && isMillable(s, l)))
  const [step, setStep] = useState(line ? 2 : 1)
  const [mode, setMode] = useState<Mode>('uno')
  const [entries, setEntries] = useState<Entry[]>([{ key: 1, disc: '', qty: 0 }])
  const [notes, setNotes] = useState('')
  const [milledAt, setMilledAt] = useState(today())
  const [knowDate, setKnowDate] = useState(true)
  const [confirm, setConfirm] = useState(false)
  const [dupOk, setDupOk] = useState(false)
  const [done, setDone] = useState<null | { qty: number; line: OrderLine }>(null)
  const offline = connection === 'offline'

  // Al elegir un procedimiento, proponer la cantidad pendiente
  const pick = (l: OrderLine) => {
    setLine(l)
    setStep(2)
    setMode('uno')
    setDupOk(false)
    setNotes('')
    const remaining = Math.max(l.authorized - validQty(s, l), 0)
    setEntries([{ key: 1, disc: '', qty: remaining }])
    go(`/ordenes/${orderId}/verificar?linea=${l.id}`)
  }
  useEffect(() => {
    if (line && entries.length === 1 && entries[0].qty === 0 && !entries[0].disc)
      setEntries([{ key: 1, disc: '', qty: Math.max(line.authorized - validQty(s, line), 0) }])
  }, []) // eslint-disable-line

  if (!order) return <OrderPicker />
  const prev = line ? validQty(s, line) : 0
  const prevRecs = line ? lineRecords(s, line) : []
  const used = mode === 'ninguno' ? [] : entries
  const thisQty = used.reduce((a, e) => a + (e.qty > 0 ? e.qty : 0), 0)
  const totalValid = prev + thisQty
  const diff = line ? totalValid - line.authorized : 0
  const discIds = used.map((e) => e.disc).filter(Boolean)
  const discs = discIds.map((id) => s.discs.find((d) => d.id === id)!).filter(Boolean)
  const areas = new Set([...discs.map((d) => d.area), ...prevRecs.map((r) => s.discs.find((d) => d.id === r.discId)?.area)].filter(Boolean))
  const repeated = discIds.length !== new Set(discIds).size
  const matMismatch = line?.material ? discs.filter((d) => d.material !== line.material) : []
  const duplicate = line ? used.some((e) => prevRecs.some((r) => r.discId === e.disc && r.qty === e.qty && r.registeredAt.slice(0, 10) === today())) : false

  const checks = used.filter((e) => e.disc).map((e) => millingCheck(s, e.disc, knowDate ? milledAt : undefined))
  const warnings = checks.map((c) => c.warning).filter(Boolean) as string[]
  const errors: string[] = []
  if (mode !== 'ninguno') {
    if (used.some((e) => !e.disc)) errors.push('Indica el número de disco de cada fila (o créalo si es nuevo).')
    if (used.some((e) => e.qty < 0)) errors.push('No se permiten cantidades negativas.')
    if (used.some((e) => e.qty === 0)) errors.push('Cada disco debe tener al menos 1 unidad fresada.')
    if (repeated) errors.push('Hay discos repetidos: combina sus cantidades en una sola fila.')
    checks.forEach((c) => c.error && errors.push(c.error))
    if (duplicate && !dupOk) errors.push('Posible registro duplicado: ya existe hoy un registro idéntico para este procedimiento.')
  }

  const setEntry = (k: number, p: Partial<Entry>) => setEntries((es) => es.map((e) => (e.key === k ? { ...e, ...p } : e)))
  const save = () => {
    if (!line) return
    act.verify({
      orderId: order.id,
      lineId: line.id,
      entries: used.map((e) => ({ discId: e.disc, qty: e.qty })),
      notes: notes || undefined,
      milledAt: knowDate ? milledAt : undefined,
    })
    setDone({ qty: thisQty, line })
    toast({
      tone: offline ? 'warn' : 'ok',
      title: offline ? 'Verificación guardada en el dispositivo' : 'Verificación registrada',
      body: offline ? 'Se sincronizará automáticamente al recuperar la conexión.' : `${thisQty} unidades en ${discIds.length} disco(s).`,
    })
  }

  if (done)
    return (
      <DoneScreen
        order={order}
        line={done.line}
        qty={done.qty}
        onNext={(l) => {
          setDone(null)
          pick(l)
        }}
      />
    )

  return (
    <div className="mx-auto max-w-5xl anim-in pb-20 md:pb-0">
      <button onClick={() => go('/ordenes/' + order.id)} className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand">
        <ArrowLeft className="h-4 w-4" />
        Orden {order.id}
      </button>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold sm:text-2xl">
            <ScanLine className="h-6 w-6 text-brand" />
            Verificar fresados
          </h1>
          <p className="text-sm text-ink-2">
            Orden <b className="text-ink">{order.id}</b> · {patientName(s, order.patient)} · {clientName(s, order.client)}
          </p>
        </div>
        <Stepper steps={STEPS} current={step} />
      </div>
      {offline && (
        <div className="mb-4">
          <Alert tone="warn" title="Trabajando sin conexión">
            Puedes registrar la verificación; se guardará en el dispositivo y se sincronizará sin duplicados al reconectar.
          </Alert>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-2.5">
          <p className="text-sm font-semibold text-ink-2">Selecciona el procedimiento que deseas verificar</p>
          {order.lines.map((l) => {
            const st = lineStatus(s, l)
            const ok = isMillable(s, l)
            const v = validQty(s, l)
            const why = !requiresMilling(s, l.procedure)
              ? 'No requiere fresado'
              : l.authStatus === 'pendiente_cotizacion'
                ? 'Pendiente de cotización: no autorizado aún'
                : l.authStatus === 'rechazado'
                  ? 'Procedimiento rechazado'
                  : ''
            return (
              <button
                key={l.id}
                disabled={!ok}
                onClick={() => pick(l)}
                className={cx(
                  'card flex w-full items-center gap-4 p-4 text-left transition',
                  ok ? 'hover:border-brand hover:shadow-pop' : 'cursor-not-allowed opacity-60',
                )}
              >
                <span
                  className={cx(
                    'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
                    st === 'verificado' ? 'bg-ok-bg text-ok' : ok ? 'bg-brand-50 text-brand' : 'bg-mute-bg text-mute',
                  )}
                >
                  {st === 'verificado' ? <Check className="h-5 w-5" /> : ok ? <Layers className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {procName(s, l.procedure)}{' '}
                    <span className="font-normal text-ink-3">
                      · {l.material ? nm(s.catalogs.materials, l.material) : 'material no indicado'}
                      {l.teeth ? ` · dientes ${l.teeth}` : ''}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-2">
                    {ok ? (
                      <>
                        Autorizadas <b>{l.authorized}</b> · fresadas <b>{v}</b>
                        {l.authorized - v > 0 && (
                          <>
                            {' '}
                            · faltan <b>{l.authorized - v}</b>
                          </>
                        )}
                      </>
                    ) : (
                      why
                    )}
                  </span>
                </span>
                <span className="hidden sm:block">
                  <LineBadge s={st} />
                </span>
                {ok && <ChevronRight className="h-5 w-5 text-ink-3" />}
              </button>
            )
          })}
        </div>
      )}

      {step >= 2 && line && (
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <div className="card flex items-center gap-3 p-4">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand">
                <Layers className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{procName(s, line.procedure)}</p>
                <p className="text-xs text-ink-3">
                  Solicitadas {line.requested} · autorizadas {line.authorized} · material{' '}
                  {line.material ? nm(s.catalogs.materials, line.material) : 'no indicado'}
                  {line.teeth ? (
                    <>
                      {' '}
                      · dientes <b>{line.teeth}</b>
                    </>
                  ) : (
                    ''
                  )}
                </p>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setStep(1)
                  setLine(undefined)
                  go(`/ordenes/${orderId}/verificar`)
                }}
              >
                Cambiar
              </Button>
            </div>
            {prevRecs.length > 0 && (
              <div className="card p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-3">Registros anteriores (se conservan)</p>
                <div className="flex flex-wrap gap-1.5">
                  {prevRecs.map((r) => (
                    <DiscChip key={r.id} s={s} id={r.discId} qty={r.qty} />
                  ))}
                  <span className="self-center text-xs text-ink-3">· {fdatetime(prevRecs[prevRecs.length - 1].registeredAt)}</span>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="card space-y-4 p-4 sm:p-5">
                <div>
                  <p className="label">¿Cómo se fresó?</p>
                  <Segmented
                    value={mode}
                    onChange={(m) => {
                      setMode(m)
                      if (m === 'varios' && entries.length < 2) setEntries([...entries, { key: Date.now(), disc: '', qty: 0 }])
                      if (m === 'uno') setEntries([{ ...entries[0], qty: entries.reduce((a, e) => a + e.qty, 0) }])
                    }}
                    options={[
                      { value: 'uno', label: 'Un solo disco' },
                      { value: 'varios', label: 'Varios discos' },
                      { value: 'ninguno', label: 'Aún no fresado' },
                    ]}
                  />
                </div>
                {mode === 'ninguno' ? (
                  <Alert tone="info" title="El procedimiento todavía no se ha fresado">
                    No se registrará ningún fresado y el procedimiento seguirá pendiente de verificar. Puedes volver más tarde.
                  </Alert>
                ) : (
                  <div className="space-y-3">
                    {entries.map((e, i) => (
                      <div key={e.key} className="rounded-xl border border-line p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs font-semibold text-ink-2">{mode === 'varios' ? `Disco ${i + 1}` : 'Disco utilizado'}</span>
                          {mode === 'varios' && entries.length > 1 && (
                            <button
                              onClick={() => setEntries(entries.filter((x) => x.key !== e.key))}
                              className="rounded-lg p-1.5 text-ink-3 hover:bg-bad-bg hover:text-bad"
                              aria-label="Quitar disco"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                        <div className="grid gap-3 xl:grid-cols-[1fr_auto]">
                          <DiscPicker value={e.disc} onChange={(d) => setEntry(e.key, { disc: d })} material={line.material} autoFocus={i === 0 && !e.disc} />
                          <QtyStepper value={e.qty} onChange={(q) => setEntry(e.key, { qty: q })} />
                        </div>
                      </div>
                    ))}
                    {mode === 'varios' && (
                      <Button icon={Plus} className="w-full" onClick={() => setEntries([...entries, { key: Date.now(), disc: '', qty: 0 }])}>
                        Agregar otro disco
                      </Button>
                    )}
                  </div>
                )}
                {mode !== 'ninguno' && (
                  <div className="grid gap-3 xl:grid-cols-2">
                    <Field label="Fecha real de fresado" hint="La fecha de registro se asigna automáticamente.">
                      <div className="flex gap-2">
                        <input
                          type="date"
                          className="input"
                          disabled={!knowDate}
                          value={milledAt}
                          max={today()}
                          onChange={(e) => setMilledAt(e.target.value)}
                        />
                        <button
                          onClick={() => setKnowDate(!knowDate)}
                          className={cx(
                            'shrink-0 rounded-xl border px-3 text-xs font-semibold',
                            !knowDate ? 'border-brand bg-brand-50 text-brand' : 'border-line text-ink-2',
                          )}
                        >
                          No la sé
                        </button>
                      </div>
                    </Field>
                    <Field label="Observaciones">
                      <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" />
                    </Field>
                  </div>
                )}
                {duplicate && (
                  <label className="flex items-start gap-2 rounded-xl bg-warn-bg p-3 text-sm text-warn">
                    <input type="checkbox" checked={dupOk} onChange={(e) => setDupOk(e.target.checked)} className="mt-0.5" />
                    <span>Ya existe hoy un registro con el mismo disco y cantidad. Confirmo que es un fresado distinto y no un duplicado.</span>
                  </label>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="card space-y-3 p-4 sm:p-5">
                <p className="font-semibold">Resumen de la verificación</p>
                <div className="divide-y divide-line rounded-xl border border-line">
                  {used.map((e) => {
                    const d = s.discs.find((x) => x.id === e.disc)!
                    return (
                      <div key={e.key} className="flex items-center gap-3 px-3 py-2.5">
                        <Disc3 className="h-4 w-4 text-brand" />
                        <span className="font-semibold">{discLabelById(s, e.disc)}</span>
                        <span className="flex-1 truncate text-xs text-ink-3">
                          {d.reference ? referenceFull(s, d.reference) + ' · ' : ''}
                          {nm(s.catalogs.materials, d.material)} · {nm(s.catalogs.brands, d.brand)} · {nm(s.catalogs.colors, d.color)} ·{' '}
                          {nm(s.catalogs.thicknesses, d.thickness)} · {nm(s.catalogs.areas, d.area)}
                        </span>
                        <span className="font-semibold">{e.qty} u.</span>
                      </div>
                    )
                  })}
                </div>
                <p className="text-sm text-ink-2">
                  Fecha de fresado: <b>{knowDate ? fdate(milledAt) : 'no registrada'}</b> · Fecha de registro: <b>automática (ahora)</b>
                  {notes && <> · Obs.: {notes}</>}
                </p>
              </div>
            )}
          </div>

          {/* Panel de cálculo automático (fijo abajo en celular) */}
          <div className="lg:sticky lg:top-20 lg:self-start">
            <div className="card p-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-3">Cálculo automático</p>
              <dl className="space-y-1.5 text-sm">
                {[
                  ['Solicitadas', line.requested],
                  ['Autorizadas', line.authorized],
                  ['Registradas antes', prev],
                  ['Esta verificación', thisQty],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between">
                    <dt className="text-ink-2">{k}</dt>
                    <dd className="font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
                <div className="flex justify-between border-t border-line pt-1.5">
                  <dt className="font-semibold">Fresadas (válidas)</dt>
                  <dd className="font-bold tabular-nums">{totalValid}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="font-semibold">Diferencia</dt>
                  <dd className={cx('font-bold tabular-nums', diff === 0 ? 'text-ok' : 'text-bad')}>{diff > 0 ? '+' + diff : diff}</dd>
                </div>
              </dl>
              <div
                className={cx(
                  'mt-3 rounded-xl px-3 py-2.5 text-sm font-semibold',
                  mode === 'ninguno' ? 'bg-info-bg text-info' : diff === 0 ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad',
                )}
              >
                {mode === 'ninguno'
                  ? 'Resultado: sigue pendiente'
                  : diff === 0
                    ? 'Resultado: verificación completa'
                    : diff < 0
                      ? `Resultado: faltan ${-diff} u. → se registrará una discrepancia`
                      : `Resultado: sobran ${diff} u. → se registrará una discrepancia`}
              </div>
              <div className="mt-3 space-y-2">
                {mode !== 'ninguno' && thisQty > 0 && diff !== 0 && <Alert tone="warn">Las cantidades no coinciden con las autorizadas.</Alert>}
                {areas.size > 1 && (
                  <Alert tone="warn" title="Discos de áreas diferentes">
                    Se combinan discos de {[...areas].map((a) => nm(s.catalogs.areas, a)).join(' y ')}. Confirma que es correcto (regla pendiente de
                    definición).
                  </Alert>
                )}
                {matMismatch.length > 0 && (
                  <Alert tone="info">
                    El material de {matMismatch.map((d) => d.number ?? d.id).join(', ')} difiere del solicitado ({nm(s.catalogs.materials, line.material)}).
                  </Alert>
                )}
                {mode !== 'ninguno' &&
                  warnings.map((w) => (
                    <Alert key={w} tone="warn">
                      {w}
                    </Alert>
                  ))}
                {step === 2 && errors.length > 0 && thisQty > 0 && <Alert tone="bad">{errors[0]}</Alert>}
              </div>
            </div>
            <div className="fixed inset-x-0 bottom-16 z-30 border-t border-line bg-surface/95 p-3 backdrop-blur md:static md:mt-3 md:border-0 md:bg-transparent md:p-0">
              {step === 2 && mode === 'ninguno' && (
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full"
                  icon={Clock}
                  onClick={() => {
                    toast({ tone: 'info', title: 'Procedimiento sigue pendiente', body: 'No se registró ningún fresado.' })
                    go('/ordenes/' + order.id)
                  }}
                >
                  Mantener pendiente
                </Button>
              )}
              {step === 2 && mode !== 'ninguno' && (
                <Button variant="primary" size="lg" className="w-full" disabled={errors.length > 0} onClick={() => setStep(3)}>
                  Ver resumen <ChevronRight className="h-4 w-4" />
                </Button>
              )}
              {step === 3 && (
                <div className="flex gap-2">
                  <Button size="lg" onClick={() => setStep(2)}>
                    Atrás
                  </Button>
                  <Button variant="primary" size="lg" className="flex-1" icon={offline ? CloudOff : Check} onClick={() => setConfirm(true)}>
                    Confirmar registro
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="¿Confirmar verificación?"
        confirmLabel="Guardar verificación"
        body={
          <>
            Se registrarán <b>{thisQty} unidades</b> de {line && procName(s, line.procedure)} en {discIds.map((id) => discLabelById(s, id)).join(', ')}.
            {diff !== 0 && (
              <>
                <br />
                <span className="text-bad">La diferencia de {diff > 0 ? '+' + diff : diff} generará una discrepancia.</span>
              </>
            )}
          </>
        }
        onConfirm={save}
      />
    </div>
  )
}

function QtyStepper({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <div className="flex h-11 items-center rounded-xl border border-line bg-surface">
      <button
        onClick={() => onChange(Math.max(0, value - 1))}
        className="flex h-full w-12 items-center justify-center text-ink-2 hover:text-brand"
        aria-label="Restar"
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        type="number"
        min={0}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(Math.max(0, Math.floor(+e.target.value || 0)))}
        className="h-full w-14 border-x border-line text-center text-lg font-semibold outline-none"
        aria-label="Cantidad fresada"
      />
      <button onClick={() => onChange(value + 1)} className="flex h-full w-12 items-center justify-center text-ink-2 hover:text-brand" aria-label="Sumar">
        <Plus className="h-4 w-4" />
      </button>
    </div>
  )
}

function DoneScreen({ order, line, qty, onNext }: { order: Order; line: OrderLine; qty: number; onNext: (l: OrderLine) => void }) {
  const { s } = useApp()
  const o = s.orders.find((x) => x.id === order.id)!
  const st = orderStatus(s, o)
  const lst = lineStatus(
    s,
    o.lines.find((l) => l.id === line.id)!,
  )
  const next = o.lines.filter((l) => isMillable(s, l) && lineStatus(s, l) === 'pendiente')
  return (
    <div className="mx-auto max-w-lg py-6 text-center anim-in">
      <span className={cx('mx-auto flex h-16 w-16 items-center justify-center rounded-full', lst === 'verificado' ? 'bg-ok-bg text-ok' : 'bg-bad-bg text-bad')}>
        {lst === 'verificado' ? <CheckCircle2 className="h-9 w-9" /> : <AlertTriangle className="h-9 w-9" />}
      </span>
      <h2 className="mt-4 text-xl font-semibold">{lst === 'verificado' ? 'Procedimiento verificado' : 'Verificación registrada con discrepancia'}</h2>
      <p className="mt-1 text-sm text-ink-2">
        {qty} × {procName(s, line.procedure)} · Orden {o.id}
      </p>
      <div className="mt-4 flex items-center justify-center gap-2">
        <span className="text-sm text-ink-2">Estado de la orden:</span>
        <VerifBadge s={st} />
      </div>
      {o.lines.some((l) => l.authStatus === 'pendiente_cotizacion') && (
        <p className="mt-2 text-xs text-warn">La orden permanece parcialmente completa mientras existan procedimientos pendientes de cotización.</p>
      )}
      <div className="mt-6 space-y-2">
        {next.map((l) => (
          <Button key={l.id} variant="primary" size="lg" className="w-full" onClick={() => onNext(l)}>
            Verificar {procName(s, l.procedure)} ({l.authorized})
          </Button>
        ))}
        {lst === 'discrepancia' && (
          <Button size="lg" className="w-full" onClick={() => go('/discrepancias')}>
            Ver discrepancias
          </Button>
        )}
        <Button size="lg" className="w-full" onClick={() => go('/ordenes/' + o.id)}>
          Volver a la orden
        </Button>
        <Button size="lg" variant="ghost" className="w-full" onClick={() => go('/ordenes?estado=pendiente')}>
          Siguiente orden pendiente
        </Button>
      </div>
    </div>
  )
}

function OrderPicker() {
  const { s } = useApp()
  const [q, setQ] = useState('')
  const list = useMemo(
    () =>
      s.orders.filter(
        (o) =>
          ['pendiente', 'parcial', 'discrepancias'].includes(orderStatus(s, o)) &&
          (!q || o.id.includes(q) || patientName(s, o.patient).toLowerCase().includes(q.toLowerCase())),
      ),
    [s, q],
  )
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-3 text-xl font-semibold">Selecciona una orden para verificar</h1>
      <SearchInput value={q} onChange={setQ} placeholder="Número de orden o paciente" autoFocus />
      <div className="mt-3 space-y-2">
        {list.length ? (
          list.map((o) => (
            <a key={o.id} href={`#/ordenes/${o.id}/verificar`} className="card flex items-center gap-3 p-3 hover:border-brand">
              <b className="text-brand">{o.id}</b>
              <span className="flex-1 text-sm">{patientName(s, o.patient)}</span>
              <VerifBadge s={orderStatus(s, o)} />
            </a>
          ))
        ) : (
          <Empty title="No hay órdenes por verificar" />
        )}
      </div>
    </div>
  )
}
