import { DiscrepanciesFromApi } from '../components/verification-api'
import { USE_API } from '../services/dataSource'
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import type { Discrepancy } from '../models/types'
import { useApp } from '../store/store'
import { DataTable, Kpi, PageHeader, SearchInput, Segmented, Select, cx } from '../components/ui'
import { patientName, procName } from '../components/domain'
import { DiscrepancyBadge, DiscrepancyCard, DiscrepancyPanel } from '../components/discrepancies'
import { diffLabel } from '../domain/rules'
import { DISC_TYPE_LABEL, fdate } from '../domain/labels'
import { discrepancyCounts, discrepancyLine, filterDiscrepancies, focusStatus, type DiscrepancyStatusFilter } from '../domain/discrepancyView'

/** En modo API la bandeja sale del servidor; en local, del almacén del prototipo. */
export function DiscrepanciesPage(props: { focus?: string }) {
  return USE_API ? (
    <div className="anim-in">
      <PageHeader title="Discrepancias" subtitle="Procedimientos con piezas válidas de menos o de más. Se corrigen desde la verificación de la orden." />
      <DiscrepanciesFromApi />
    </div>
  ) : (
    <DiscrepanciesLocalPage {...props} />
  )
}

function DiscrepanciesLocalPage({ focus }: { focus?: string }) {
  const { s } = useApp()
  const [status, setStatus] = useState<DiscrepancyStatusFilter>('abierta')
  const ST_OPTS: { value: typeof status; label: string }[] = [
    { value: 'abierta', label: 'Abiertas' },
    { value: 'resuelta', label: 'Resueltas' },
    { value: 'todas', label: 'Todas' },
  ]
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<string | undefined>(focus)
  useEffect(() => {
    if (!focus) return
    setSel(focus)
    if (focusStatus(s, focus) === 'todas') setStatus('todas')
  }, [focus]) // eslint-disable-line
  const rows = useMemo(() => filterDiscrepancies(s, { status, type, q }), [s, status, type, q])
  const k = discrepancyCounts(s)
  const selected = s.discrepancies.find((d) => d.id === sel)
  const info = (d: Discrepancy) => discrepancyLine(s, d)

  return (
    <div className="anim-in">
      <PageHeader title="Discrepancias" subtitle="Diferencias entre las unidades autorizadas y las realmente fresadas." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Abiertas" value={k.open} icon={AlertTriangle} tone="bad" onClick={() => setStatus('abierta')} active={status === 'abierta'} />
        <Kpi
          label="Faltantes"
          value={k.missing}
          icon={AlertTriangle}
          tone="warn"
          onClick={() => {
            setStatus('abierta')
            setType('faltante')
          }}
        />
        <Kpi label="Excedentes / información" value={k.other} icon={AlertTriangle} tone="info" />
        <Kpi label="Resueltas" value={k.resolved} icon={CheckCircle2} tone="ok" onClick={() => setStatus('resuelta')} active={status === 'resuelta'} />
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
                render: (d) => <DiscrepancyBadge status={d.status} dot />,
              },
            ]}
            mobileCard={(d) => <DiscrepancyCard d={d} />}
          />
        </div>
        {selected && <DiscrepancyPanel d={selected} onClose={() => setSel(undefined)} />}
      </div>
    </div>
  )
}
