import React, { useMemo, useState } from 'react'
import { Plus, SlidersHorizontal, X, RotateCcw, Layers, Percent, PencilLine, Ban, BarChart3, ArrowRight } from 'lucide-react'
import type { Dimension, Filters, Reprocess } from '../models/types'
import { go, useApp } from '../store/store'
import { Badge, Button, ConfirmDialog, DataTable, Kpi, PageHeader, Segmented, Select, cx } from '../components/ui'
import { FilterBar, PRESETS } from '../components/FilterBar'
import { ChartCard, SimpleChart } from '../components/charts'
import { DiscChip, nm, patientName, procName } from '../components/domain'
import { MillingAuthBadge, ReprocessModal } from '../components/editors'
import { aggregate, applyFilters, total } from '../domain/analytics'
import { fdate } from '../domain/labels'

export function ReprocessesPage() {
  const { s, act, toast } = useApp()
  const [f, setF] = useState<Filters>({})
  const [dim, setDim] = useState<Dimension>('motivo')
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState<Reprocess | undefined>()
  const [voiding, setVoiding] = useState<Reprocess | null>(null)
  const [auth, setAuth] = useState<'' | 'si' | 'no'>('')
  const [showFilters, setShowFilters] = useState(false)
  const c = s.catalogs
  const FDEF: [keyof Filters, string, { id: string; name: string }[]][] = [
    ['area', 'Área', c.areas],
    ['procedure', 'Procedimiento', c.procedures],
    ['material', 'Material', c.materials],
  ]
  const activeF: (readonly [string, string, string, () => void])[] = [
    ...FDEF.filter(([k]) => f[k]).map(([k, label, list]) => [k as string, label, nm(list, f[k] as string), () => setF({ ...f, [k]: undefined })] as const),
    ...(auth ? [['auth', 'Fresado autorizado', auth === 'si' ? 'Sí' : 'No', () => setAuth('')] as const] : []),
  ]
  const periodId = PRESETS.find((x) => (x.from() || undefined) === f.from && !f.to)?.id ?? 'todo'
  const DIMS: { value: Dimension; label: string }[] = [
    { value: 'motivo', label: 'Motivo' },
    { value: 'procedimiento', label: 'Procedimiento' },
    { value: 'material', label: 'Material' },
    { value: 'disco', label: 'Disco' },
    { value: 'fecha', label: 'Periodo' },
  ]
  const list = useMemo(
    () =>
      s.reprocesses
        .filter((r) => {
          const d = s.discs.find((x) => x.id === r.discId)
          const o = s.orders.find((x) => x.id === r.orderId)
          const l = o?.lines.find((x) => x.id === r.lineId)
          const day = r.date.slice(0, 10)
          return (
            (!auth || (auth === 'si') === !!r.millingAuthorized) &&
            (!f.from || day >= f.from) &&
            (!f.to || day <= f.to) &&
            (!f.area || d?.area === f.area) &&
            (!f.material || d?.material === f.material) &&
            (!f.procedure || l?.procedure === f.procedure)
          )
        })
        .sort((a, b) => b.date.localeCompare(a.date)),
    [s, f, auth],
  )
  const units = list.filter((r) => !r.voided).reduce((a, r) => a + r.qty, 0)
  const phys = total(s, 'physical', f)
  return (
    <div className="anim-in">
      <PageHeader
        title="Reprocesos"
        subtitle="Trabajos que debieron fresarse nuevamente, vinculados a su orden y procedimiento original."
        actions={
          <Button
            variant="primary"
            icon={Plus}
            onClick={() => {
              setEdit(undefined)
              setOpen(true)
            }}
          >
            Registrar reproceso
          </Button>
        }
      />
      <div className="card mb-4">
        <div className="flex items-end gap-2 p-3 sm:items-center sm:p-4">
          <label className="min-w-0 flex-1 sm:w-56 sm:flex-none">
            <span className="label sm:hidden">Periodo</span>
            <Select
              aria-label="Periodo"
              value={periodId}
              onChange={(v) => setF({ ...f, from: PRESETS.find((x) => x.id === v)?.from() || undefined, to: undefined })}
              options={PRESETS.map((x) => ({ value: x.id, label: x.label }))}
            />
          </label>
          <div className="hidden flex-1 sm:block" />
          <Button
            icon={SlidersHorizontal}
            onClick={() => setShowFilters(!showFilters)}
            aria-expanded={showFilters}
            className={cx('shrink-0', activeF.length > 0 && 'border-brand text-brand')}
          >
            Filtros{activeF.length > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] text-white">{activeF.length}</span>}
          </Button>
        </div>
        {showFilters && (
          <div className="flex flex-wrap items-end gap-2 border-t border-line bg-canvas/40 p-3 sm:p-4 anim-in">
            <FilterBar
              s={s}
              value={{ ...f, from: undefined, to: undefined }}
              onChange={(v) => setF({ ...v, from: f.from, to: f.to })}
              keys={['area', 'procedure', 'material']}
              className="contents"
            />
            <label className="min-w-[calc(50%-4px)] flex-1 sm:min-w-0 sm:flex-none">
              <span className="label">Fresado autorizado</span>
              <Select
                value={auth}
                onChange={(v) => setAuth(v as '' | 'si' | 'no')}
                placeholder="Todos"
                options={[
                  { value: 'si', label: 'Sí' },
                  { value: 'no', label: 'No' },
                ]}
                className={cx('sm:w-40', auth && 'border-brand/50 bg-brand-50/40 font-semibold text-brand')}
              />
            </label>
          </div>
        )}
        {activeF.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-3 py-2 sm:px-4">
            {activeF.map(([k, label, val, clear]) => (
              <button
                key={k}
                onClick={clear}
                title={`Quitar filtro ${label}`}
                className="inline-flex items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-[11px] font-semibold text-accent-600 transition hover:bg-accent/20"
              >
                {label}: {val}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              onClick={() => {
                setF({ from: f.from, to: f.to })
                setAuth('')
              }}
              className="px-2 text-[11px] font-semibold text-ink-3 hover:text-ink"
            >
              Limpiar
            </button>
          </div>
        )}
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Reprocesos" value={list.filter((r) => !r.voided).length} icon={RotateCcw} tone="warn" />
        <Kpi label="Unidades reprocesadas" value={units} icon={Layers} hint="Fresados físicos adicionales" />
        <Kpi label="Tasa de reproceso" value={`${phys ? ((units / phys) * 100).toFixed(1) : 0}%`} icon={Percent} hint="Sobre unidades físicas" />
        <Kpi label="Pendientes de verificar" value={list.filter((r) => r.result === 'pendiente' && !r.voided).length} icon={RotateCcw} tone="info" />
      </div>
      <ChartCard
        title="Estadísticas de reprocesos"
        icon={BarChart3}
        className="mb-4"
        action={
          <div className="hidden sm:block">
            <Segmented size="sm" value={dim} onChange={setDim} options={DIMS} />
          </div>
        }
      >
        <label className="mb-3 block sm:hidden">
          <span className="label">Agrupar por</span>
          <Select value={dim} onChange={(v) => setDim(v as Dimension)} options={DIMS} />
        </label>
        <SimpleChart
          data={aggregate(s, 'reprocesses', dim, f, 'mes')}
          type={dim === 'fecha' ? 'line' : 'hbar'}
          valueName="Reprocesos"
          height={220}
          color="#AA7838"
        />
      </ChartCard>
      <div className="card">
        <DataTable
          rows={list}
          rowKey={(r) => r.id}
          columns={[
            {
              key: 'o',
              label: 'Orden',
              render: (r) => (
                <a href={'#/ordenes/' + r.orderId + '?tab=reprocesos'} className="font-bold text-accent-600 hover:underline">
                  {r.orderId}
                </a>
              ),
            },
            {
              key: 'p',
              label: 'Paciente',
              render: (r) => {
                const o = s.orders.find((x) => x.id === r.orderId)
                return o ? patientName(s, o.patient) : '—'
              },
            },
            {
              key: 'pr',
              label: 'Procedimiento original',
              render: (r) => {
                const l = s.orders.find((x) => x.id === r.orderId)?.lines.find((x) => x.id === r.lineId)
                return l ? procName(s, l.procedure) : '—'
              },
            },
            {
              key: 'di',
              label: 'Disco inicial → reproceso',
              render: (r) => (
                <span className="flex items-center gap-1">
                  {r.originalDiscId ? (
                    <DiscChip s={s} id={r.originalDiscId} onClick={() => go('/discos/' + r.originalDiscId)} />
                  ) : (
                    <span className="text-xs text-ink-3">—</span>
                  )}
                  <ArrowRight className="h-3 w-3 text-ink-3" />
                  <DiscChip s={s} id={r.discId} onClick={() => go('/discos/' + r.discId)} />
                </span>
              ),
            },
            { key: 'q', label: 'Cant.', align: 'right', render: (r) => <b>{r.qty}</b> },
            { key: 'm', label: 'Motivo', render: (r) => nm(s.catalogs.reasons, r.reason) },
            { key: 'f', label: 'Fecha', render: (r) => fdate(r.date) },
            {
              key: 'au',
              label: 'Fresado autorizado',
              render: (r) =>
                r.millingAuthorized === undefined ? (
                  <span className="text-xs text-ink-3">Sin indicar</span>
                ) : (
                  <Badge tone={r.millingAuthorized ? 'ok' : 'bad'} dot>
                    {r.millingAuthorized ? 'Sí' : 'No'}
                  </Badge>
                ),
            },
            {
              key: 'r',
              label: 'Resultado',
              render: (r) =>
                r.voided ? (
                  <Badge tone="mute">Anulado</Badge>
                ) : (
                  <Badge tone={r.result === 'valido' ? 'ok' : r.result === 'no_valido' ? 'bad' : 'warn'}>
                    {r.result === 'valido' ? 'Válido' : r.result === 'no_valido' ? 'No válido' : 'Pendiente'}
                  </Badge>
                ),
            },
            {
              key: 'a',
              label: '',
              render: (r) =>
                r.voided ? null : (
                  <span className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={PencilLine}
                      onClick={() => {
                        setEdit(r)
                        setOpen(true)
                      }}
                      aria-label="Editar"
                    />
                    <Button size="sm" variant="ghost" icon={Ban} onClick={() => setVoiding(r)} aria-label="Anular" />
                  </span>
                ),
            },
          ]}
          mobileCard={(r) => {
            const o = s.orders.find((x) => x.id === r.orderId)
            const l = o?.lines.find((x) => x.id === r.lineId)
            return (
              <div className={cx(r.voided && 'opacity-50')}>
                <div className="flex items-center justify-between">
                  <a href={'#/ordenes/' + r.orderId} className="font-bold text-brand">
                    {r.orderId}
                  </a>
                  <Badge tone={r.result === 'valido' ? 'ok' : r.result === 'no_valido' ? 'bad' : 'warn'}>
                    {r.voided ? 'Anulado' : r.result === 'valido' ? 'Válido' : r.result === 'no_valido' ? 'No válido' : 'Pendiente'}
                  </Badge>
                </div>
                <p className="text-sm font-semibold">
                  {r.qty} × {l ? procName(s, l.procedure) : ''} · {nm(s.catalogs.reasons, r.reason)}
                </p>
                <p className="text-xs text-ink-3">
                  {o ? patientName(s, o.patient) : ''} · {fdate(r.date)}
                </p>
                <div className="mt-1.5">
                  <MillingAuthBadge r={r} />
                </div>
                <div className="mt-2 flex items-center gap-1">
                  {r.originalDiscId && <DiscChip s={s} id={r.originalDiscId} />}
                  <ArrowRight className="h-3 w-3 text-ink-3" />
                  <DiscChip s={s} id={r.discId} />
                  {!r.voided && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="ml-auto"
                      onClick={() => {
                        setEdit(r)
                        setOpen(true)
                      }}
                    >
                      Editar
                    </Button>
                  )}
                </div>
              </div>
            )
          }}
        />
      </div>
      <ReprocessModal open={open} onClose={() => setOpen(false)} edit={edit} />
      <ConfirmDialog
        open={!!voiding}
        onClose={() => setVoiding(null)}
        danger
        requireReason
        title="Anular reproceso"
        confirmLabel="Anular"
        body="El reproceso se marcará como anulado (eliminación lógica) y dejará de contar en las estadísticas."
        onConfirm={(r) => {
          act.voidReprocess(voiding!.id, r)
          toast({ tone: 'ok', title: 'Reproceso anulado' })
        }}
      />
    </div>
  )
}
