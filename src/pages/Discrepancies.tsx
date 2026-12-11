import React, { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ScanLine, PencilLine, X, History, ExternalLink } from 'lucide-react'
import type { Discrepancy } from '../models/types'
import { go, useApp } from '../store/store'
import { Alert, Badge, Button, ConfirmDialog, DataTable, Kpi, PageHeader, SearchInput, Segmented, Select, Stat, cx } from '../components/ui'
import { DiscChip, patientName, procName } from '../components/domain'
import { CorrectRecordModal, Timeline } from '../components/editors'
import { lineRecords, validQty, diffLabel } from '../domain/rules'
import { DISC_TYPE_LABEL, fdate, fdatetime } from '../domain/labels'
import type { MillingRecord } from '../models/types'

export function DiscrepanciesPage({ focus }: { focus?: string }) {
  const { s } = useApp()
  const [status, setStatus] = useState<'abierta' | 'resuelta' | 'todas'>('abierta')
  const ST_OPTS: { value: typeof status; label: string }[] = [
    { value: 'abierta', label: 'Abiertas' },
    { value: 'resuelta', label: 'Resueltas' },
    { value: 'todas', label: 'Todas' },
  ]
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | undefined>(focus)
  useEffect(() => {
    if (focus) {
      setSel(focus)
      const d = s.discrepancies.find((x) => x.id === focus)
      if (d?.status === 'resuelta') setStatus('todas')
    }
  }, [focus]) // eslint-disable-line
  const rows = useMemo(
    () =>
      s.discrepancies
        .filter((d) => {
          if (status !== 'todas' && d.status !== status) return false
          if (type && d.type !== type) return false
          if (q) {
            const o = s.orders.find((x) => x.id === d.orderId)
            if (!(d.orderId + ' ' + (o ? patientName(s, o.patient) : '')).toLowerCase().includes(q.toLowerCase())) return false
          }
          return true
        })
        .sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)),
    [s, status, type, q],
  )
  const open = s.discrepancies.filter((d) => d.status === 'abierta')
  const selected = s.discrepancies.find((d) => d.id === sel)
  const info = (d: Discrepancy) => {
    const o = s.orders.find((x) => x.id === d.orderId)
    const l = o?.lines.find((x) => x.id === d.lineId)
    return { o, l }
  }

  return (
    <div className="anim-in">
      <PageHeader title="Discrepancias" subtitle="Diferencias entre las unidades autorizadas y las realmente fresadas." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Abiertas" value={open.length} icon={AlertTriangle} tone="bad" onClick={() => setStatus('abierta')} active={status === 'abierta'} />
        <Kpi
          label="Faltantes"
          value={open.filter((d) => d.type === 'faltante').length}
          icon={AlertTriangle}
          tone="warn"
          onClick={() => {
            setStatus('abierta')
            setType('faltante')
          }}
        />
        <Kpi label="Excedentes / información" value={open.filter((d) => d.type !== 'faltante').length} icon={AlertTriangle} tone="info" />
        <Kpi
          label="Resueltas"
          value={s.discrepancies.filter((d) => d.status === 'resuelta').length}
          icon={CheckCircle2}
          tone="ok"
          onClick={() => setStatus('resuelta')}
          active={status === 'resuelta'}
        />
      </div>
      <div className={cx('grid gap-4', selected && 'xl:grid-cols-[1fr_440px]')}>
        <div className="card min-w-0">
          <div className="flex flex-col gap-2 border-b border-line p-3 sm:p-4 xl:flex-row xl:items-center">
            <SearchInput value={q} onChange={setQ} placeholder="Orden o paciente" className="flex-1" />
            <div className="flex items-end gap-2">
              <label className="min-w-0 flex-1 sm:w-56 sm:flex-none">
                <span className="label sm:hidden">Tipo</span>
                <Select
                  value={type}
                  onChange={setType}
                  placeholder="Todos los tipos"
                  options={Object.entries(DISC_TYPE_LABEL).map(([value, label]) => ({ value, label }))}
                />
              </label>
              <label className="min-w-0 flex-1 sm:hidden">
                <span className="label">Estado</span>
                <Select value={status} onChange={(v) => setStatus((v || 'abierta') as typeof status)} options={ST_OPTS} />
              </label>
              <div className="hidden sm:block">
                <Segmented value={status} onChange={setStatus} options={ST_OPTS} />
              </div>
            </div>
          </div>
          <DataTable
            rows={rows}
            rowKey={(d) => d.id}
            onRow={(d) => setSel(d.id)}
            empty={
              <div className="py-12 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-ok" />
                <p className="mt-2 font-semibold">Sin discrepancias {status === 'abierta' ? 'abiertas' : ''}</p>
                <p className="text-sm text-ink-2">Las cantidades válidas coinciden con las autorizadas.</p>
              </div>
            }
            columns={[
              { key: 'o', label: 'Orden', render: (d) => <b className="text-brand">{d.orderId}</b> },
              {
                key: 'p',
                label: 'Paciente',
                render: (d) => {
                  const { o } = info(d)
                  return o ? patientName(s, o.patient) : '—'
                },
              },
              {
                key: 'pr',
                label: 'Procedimiento',
                render: (d) => {
                  const { l } = info(d)
                  return l ? procName(s, l.procedure) : '—'
                },
              },
              { key: 'a', label: 'Autoriz.', align: 'right', render: (d) => d.authorized },
              { key: 'f', label: 'Fresadas', align: 'right', render: (d) => d.milled },
              {
                key: 'd',
                label: 'Dif.',
                align: 'right',
                render: (d) => <b className={d.milled !== d.authorized ? 'text-bad' : 'text-ok'}>{diffLabel(d.authorized, d.milled)}</b>,
              },
              { key: 't', label: 'Tipo', render: (d) => <span className="text-xs">{DISC_TYPE_LABEL[d.type]}</span> },
              { key: 'dt', label: 'Detección', render: (d) => <span className="text-ink-2">{fdate(d.detectedAt)}</span> },
              {
                key: 'n',
                label: 'Observaciones',
                render: (d) => <span className="block max-w-[200px] truncate text-xs text-ink-3">{d.notes ?? d.resolution ?? '—'}</span>,
              },
              {
                key: 's',
                label: 'Estado',
                render: (d) => (
                  <Badge tone={d.status === 'abierta' ? 'bad' : 'ok'} dot>
                    {d.status === 'abierta' ? 'Abierta' : 'Resuelta'}
                  </Badge>
                ),
              },
            ]}
            mobileCard={(d) => {
              const { o, l } = info(d)
              return (
                <div className="flex items-start gap-3">
                  <AlertTriangle className={cx('mt-0.5 h-5 w-5', d.status === 'abierta' ? 'text-bad' : 'text-ok')} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      Orden {d.orderId} · {l ? procName(s, l.procedure) : ''}
                    </p>
                    <p className="text-xs text-ink-3">
                      {o ? patientName(s, o.patient) : ''} · {DISC_TYPE_LABEL[d.type]}
                    </p>
                    <p className="mt-1 text-xs">
                      Autorizadas {d.authorized} · fresadas {d.milled} · <b className="text-bad">{diffLabel(d.authorized, d.milled)}</b>
                    </p>
                  </div>
                  <Badge tone={d.status === 'abierta' ? 'bad' : 'ok'}>{d.status === 'abierta' ? 'Abierta' : 'Resuelta'}</Badge>
                </div>
              )
            }}
          />
        </div>
        {selected && <DiscrepancyPanel d={selected} onClose={() => setSel(undefined)} />}
      </div>
    </div>
  )
}

function DiscrepancyPanel({ d, onClose }: { d: Discrepancy; onClose: () => void }) {
  const { s, act, toast } = useApp()
  const [resolve, setResolve] = useState(false)
  const [edit, setEdit] = useState<MillingRecord | null>(null)
  const o = s.orders.find((x) => x.id === d.orderId)!
  const l = o.lines.find((x) => x.id === d.lineId)!
  const recs = lineRecords(s, l)
  const current = validQty(s, l)
  const events = s.audit
    .filter((e) => e.orderId === d.orderId && ['verificacion', 'discrepancia', 'correccion', 'eliminacion', 'reproceso'].includes(e.type))
    .slice(-8)
    .reverse()
  return (
    <aside className="card fixed inset-0 z-50 overflow-y-auto rounded-none p-4 anim-side xl:static xl:z-auto xl:rounded-2xl xl:p-5 xl:anim-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-3">Discrepancia</p>
          <h2 className="text-lg font-semibold">
            Orden {o.id} · {procName(s, l.procedure)}
          </h2>
          <p className="text-xs text-ink-3">
            {patientName(s, o.patient)} · detectada {fdatetime(d.detectedAt)}
          </p>
        </div>
        <button onClick={onClose} className="rounded-lg p-2 text-ink-3 hover:bg-canvas" aria-label="Cerrar">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="Autorizadas" value={l.authorized} />
        <Stat label="Fresadas válidas" value={current} />
        <Stat label="Diferencia" value={diffLabel(l.authorized, current)} tone={current !== l.authorized ? 'bad' : 'ok'} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Badge tone="bad">{DISC_TYPE_LABEL[d.type]}</Badge>
        <Badge tone={d.status === 'abierta' ? 'bad' : 'ok'} dot>
          {d.status === 'abierta' ? 'Abierta' : 'Resuelta'}
        </Badge>
        {!d.auto && <Badge tone="info">Registro manual</Badge>}
      </div>
      {d.notes && <p className="mt-3 rounded-xl bg-canvas p-3 text-sm text-ink-2">{d.notes}</p>}
      {d.status === 'resuelta' && (
        <Alert tone="ok" title={`Resuelta ${fdatetime(d.resolvedAt)}`}>
          {d.resolution}
        </Alert>
      )}
      <p className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wide text-ink-3">Origen: fresados registrados</p>
      <div className="space-y-2">
        {recs.map((r) => (
          <div key={r.id} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
            <DiscChip s={s} id={r.discId} qty={r.qty} />
            <span className="flex-1 text-xs text-ink-3">{fdatetime(r.registeredAt)}</span>
            {d.status === 'abierta' && (
              <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => setEdit(r)}>
                Corregir
              </Button>
            )}
          </div>
        ))}
      </div>
      {d.status === 'abierta' && (
        <div className="mt-5 space-y-2">
          {d.auto && d.type === 'faltante' && (
            <Button variant="primary" size="lg" className="w-full" icon={ScanLine} onClick={() => go(`/ordenes/${o.id}/verificar?linea=${l.id}`)}>
              Registrar fresado adicional
            </Button>
          )}
          {d.auto && (
            <p className="text-xs text-ink-3">
              Se resolverá automáticamente cuando las unidades válidas coincidan con las autorizadas (por fresado adicional o corrección justificada).
            </p>
          )}
          {!d.auto && (
            <Button variant="primary" size="lg" className="w-full" icon={CheckCircle2} onClick={() => setResolve(true)}>
              Marcar como resuelta
            </Button>
          )}
          <Button className="w-full" icon={ExternalLink} onClick={() => go('/ordenes/' + o.id)}>
            Abrir orden
          </Button>
        </div>
      )}
      <p className="mb-2 mt-6 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-3">
        <History className="h-3.5 w-3.5" />
        Historial de cambios
      </p>
      <Timeline s={s} events={events} />
      <ConfirmDialog
        open={resolve}
        onClose={() => setResolve(false)}
        requireReason
        reasonLabel="Descripción de la resolución"
        title="Resolver discrepancia"
        confirmLabel="Resolver"
        onConfirm={(r) => {
          act.resolveDiscrepancy(d.id, r)
          toast({ tone: 'ok', title: 'Discrepancia resuelta' })
        }}
      />
      <CorrectRecordModal record={edit} onClose={() => setEdit(null)} />
    </aside>
  )
}
