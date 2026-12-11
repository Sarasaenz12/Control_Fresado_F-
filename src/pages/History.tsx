import React, { useEffect, useMemo, useState } from 'react'
import { SlidersHorizontal, X, History as HistoryIcon, ListOrdered, PencilLine, Ban, FileSpreadsheet } from 'lucide-react'
import type { AuditType, Filters, MillingRecord } from '../models/types'
import { go, useApp } from '../store/store'
import { Badge, Button, Card, ConfirmDialog, DataTable, Empty, PageHeader, Pager, SearchInput, Select, Tabs, cx } from '../components/ui'
import { FilterBar, PeriodRange, activeFilterChips } from '../components/FilterBar'
import { DiscChip, clientName, nm, patientName, procName } from '../components/domain'
import { CorrectRecordModal, EV_LABEL, Timeline } from '../components/editors'
import { fdate, fdatetime } from '../domain/labels'
import { exportRecordsXlsx } from '../services/exporter'

const PAGE = 20

export function HistoryPage() {
  const { s, act, toast } = useApp()
  const [tab, setTab] = useState<'eventos' | 'registros'>('eventos')
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filters>({})
  const [type, setType] = useState('')
  const [page, setPage] = useState(0)
  const [showFilters, setShowFilters] = useState(false)
  const chips = activeFilterChips(s, f, ['area', 'procedure', 'material'])
  const [edit, setEdit] = useState<MillingRecord | null>(null)
  const [voiding, setVoiding] = useState<MillingRecord | null>(null)
  const [showVoided, setShowVoided] = useState(true)

  const matchText = (orderId?: string | null, discId?: string, extra = '') => {
    const t = q.trim().toLowerCase()
    if (!t) return true
    const o = orderId ? s.orders.find((x) => x.id === orderId) : undefined
    const hay = [
      orderId ?? '',
      discId ?? '',
      o ? patientName(s, o.patient) : '',
      o ? clientName(s, o.client) : '',
      o ? o.lines.map((l) => procName(s, l.procedure)).join(' ') : '',
      extra,
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(t)
  }
  const records = useMemo(
    () =>
      s.records
        .filter((r) => {
          if (!showVoided && r.voided) return false
          const d = s.discs.find((x) => x.id === r.discId)
          const day = (r.milledAt ?? r.registeredAt).slice(0, 10)
          if (f.from && day < f.from) return false
          if (f.to && day > f.to) return false
          if (f.material && d?.material !== f.material) return false
          if (f.area && d?.area !== f.area) return false
          if (f.procedure && r.procedure !== f.procedure) return false
          return matchText(r.orderId, r.discId, procName(s, r.procedure) + ' ' + (r.notes ?? ''))
        })
        .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt)),
    [s, q, f, showVoided],
  ) // eslint-disable-line

  const events = useMemo(
    () =>
      s.audit
        .filter((e) => {
          if (type && e.type !== type) return false
          const day = e.at.slice(0, 10)
          if (f.from && day < f.from) return false
          if (f.to && day > f.to) return false
          if (f.procedure || f.material || f.area) {
            const o = e.orderId ? s.orders.find((x) => x.id === e.orderId) : undefined
            if (!o) return false
            if (f.procedure && !o.lines.some((l) => l.procedure === f.procedure)) return false
            if (f.material && !o.lines.some((l) => l.material === f.material)) return false
            if (f.area && s.clients.find((c) => c.id === o.client)?.area !== f.area) return false
          }
          return matchText(e.orderId, e.discId, e.title + ' ' + (e.detail ?? ''))
        })
        .slice()
        .reverse(),
    [s, q, f, type],
  ) // eslint-disable-line
  useEffect(() => setPage(0), [q, f, type])

  return (
    <div className="anim-in">
      <PageHeader
        title="Historial y auditoría"
        subtitle="Todos los eventos y registros. Las correcciones conservan los valores anteriores; nada se elimina definitivamente."
      />
      <div className="card mb-4 p-3 sm:p-4">
        <SearchInput value={q} onChange={setQ} placeholder="Orden, paciente, doctor, disco o procedimiento…" />
        <div className="mt-3 grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
          <PeriodRange value={f} onChange={setF} />
          <Button
            icon={SlidersHorizontal}
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            className={cx('col-span-2 sm:col-span-1', chips.length > 0 && 'border-brand text-brand')}
          >
            Filtros{chips.length > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-white">{chips.length}</span>}
          </Button>
        </div>
        {showFilters && (
          <div className="mt-3 rounded-xl bg-canvas/60 p-3 anim-in">
            <FilterBar
              s={s}
              value={{ ...f, from: undefined, to: undefined }}
              onChange={(v) => setF({ ...v, from: f.from, to: f.to })}
              keys={['area', 'procedure', 'material']}
            />
          </div>
        )}
        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {chips.map(([k, label, val]) => (
              <button
                key={k}
                onClick={() => setF({ ...f, [k]: undefined })}
                title={`Quitar filtro ${label}`}
                className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-[11px] font-semibold text-accent-600 transition hover:bg-accent/20"
              >
                {label}: {val}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button onClick={() => setF({ from: f.from, to: f.to })} className="px-2 text-[11px] font-semibold text-ink-3 hover:text-ink">
              Limpiar
            </button>
          </div>
        )}
      </div>
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'eventos', label: 'Línea de tiempo', icon: HistoryIcon, count: events.length },
            { value: 'registros', label: 'Registros de fresado', icon: ListOrdered, count: records.length },
          ]}
        />
      </div>
      {tab === 'eventos' ? (
        <Card
          title="Eventos"
          action={
            <Select
              value={type}
              onChange={setType}
              placeholder="Todos los eventos"
              options={Object.entries(EV_LABEL).map(([value, label]) => ({ value, label }))}
              className="w-48"
            />
          }
        >
          {events.length ? (
            <>
              <Timeline s={s} events={events.slice(page * PAGE, page * PAGE + PAGE)} showOrder />
              <Pager
                page={page}
                total={events.length}
                pageSize={PAGE}
                onPage={(p) => {
                  setPage(p)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className="-mx-4 mt-3 -mb-4 sm:-mx-5"
              />
            </>
          ) : (
            <Empty icon={HistoryIcon} title="Sin eventos" body="No hay eventos que coincidan con la búsqueda." />
          )}
        </Card>
      ) : (
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <label className="flex items-center gap-2 text-xs font-medium text-ink-2">
              <input type="checkbox" checked={showVoided} onChange={(e) => setShowVoided(e.target.checked)} />
              Mostrar registros anulados
            </label>
            <Button
              size="sm"
              icon={FileSpreadsheet}
              onClick={() => {
                exportRecordsXlsx(s, records, 'historial_fresados')
                toast({ tone: 'ok', title: 'Excel generado', body: 'Incluye los filtros aplicados.' })
              }}
            >
              Exportar Excel
            </Button>
          </div>
          <DataTable
            rows={records}
            rowKey={(r) => r.id}
            columns={[
              {
                key: 'o',
                label: 'Orden',
                render: (r) =>
                  r.orderId ? (
                    <a href={'#/ordenes/' + r.orderId} className="font-bold text-accent-600 hover:underline">
                      {r.orderId}
                    </a>
                  ) : (
                    <Badge tone="mute">Histórico</Badge>
                  ),
              },
              {
                key: 'p',
                label: 'Paciente',
                render: (r) => {
                  const o = s.orders.find((x) => x.id === r.orderId)
                  return o ? patientName(s, o.patient) : <span className="text-ink-3">—</span>
                },
              },
              { key: 'pr', label: 'Procedimiento', render: (r) => procName(s, r.procedure) },
              { key: 'd', label: 'Disco', render: (r) => <DiscChip s={s} id={r.discId} onClick={() => go('/discos/' + r.discId)} /> },
              { key: 'q', label: 'Cant.', align: 'right', render: (r) => <b className={cx(r.voided && 'line-through')}>{r.qty}</b> },
              { key: 'm', label: 'Material', render: (r) => nm(s.catalogs.materials, s.discs.find((d) => d.id === r.discId)?.material) },
              { key: 'f', label: 'Fresado', render: (r) => (r.milledAt ? fdate(r.milledAt) : <span className="text-ink-3">—</span>) },
              { key: 'rg', label: 'Registro', render: (r) => <span className="text-xs text-ink-3">{fdatetime(r.registeredAt)}</span> },
              {
                key: 's',
                label: 'Procedencia',
                render: (r) =>
                  r.voided ? (
                    <Badge tone="mute">Anulado</Badge>
                  ) : r.source === 'historico' ? (
                    <Badge tone="info">{r.historicSource?.split('·')[0] ?? 'Importado'}</Badge>
                  ) : (
                    <Badge tone="brand">Aplicativo</Badge>
                  ),
              },
              {
                key: 'a',
                label: '',
                render: (r) =>
                  r.voided ? null : (
                    <span className="flex gap-1">
                      <Button size="sm" variant="ghost" icon={PencilLine} onClick={() => setEdit(r)} aria-label="Corregir" />
                      <Button size="sm" variant="ghost" icon={Ban} onClick={() => setVoiding(r)} aria-label="Anular" />
                    </span>
                  ),
              },
            ]}
            mobileCard={(r) => (
              <div className={cx(r.voided && 'opacity-50')}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold">
                    {r.qty} × {procName(s, r.procedure)}
                  </span>
                  {r.orderId ? (
                    <a href={'#/ordenes/' + r.orderId} className="font-bold text-brand">
                      {r.orderId}
                    </a>
                  ) : (
                    <Badge tone="mute">Histórico</Badge>
                  )}
                </div>
                <p className="text-xs text-ink-3">
                  {fdatetime(r.registeredAt)}
                  {r.voided ? ' · anulado' : ''}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <DiscChip s={s} id={r.discId} />
                  {!r.voided && (
                    <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setEdit(r)}>
                      Corregir
                    </Button>
                  )}
                </div>
              </div>
            )}
          />
        </div>
      )}
      <CorrectRecordModal record={edit} onClose={() => setEdit(null)} />
      <ConfirmDialog
        open={!!voiding}
        onClose={() => setVoiding(null)}
        danger
        requireReason
        title="Anular registro"
        confirmLabel="Anular"
        body="Eliminación lógica: el registro se conserva en el historial pero deja de contar en estados y reportes."
        onConfirm={(r) => {
          act.voidRecord(voiding!.id, r)
          toast({ tone: 'ok', title: 'Registro anulado' })
        }}
      />
    </div>
  )
}
