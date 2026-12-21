import { useEffect, useMemo, useState } from 'react'
import { Factory, FileSpreadsheet, History as HistoryIcon, ListOrdered } from 'lucide-react'
import type { Filters, MillingRecord } from '../models/types'
import { useApp } from '../store/store'
import { Button, Card, ConfirmDialog, Empty, PageHeader, Pager, Select, Tabs } from '../components/ui'
import { CorrectRecordModal, Timeline } from '../components/editors'
import { HistoryFilters, RecordsTable } from '../components/history'
import { EV_LABEL } from '../domain/labels'
import { filterHistoryEvents, filterHistoryRecords } from '../domain/historyView'
import { exportRecordsXlsx } from '../services/exporter'
import { USE_API } from '../services/dataSource'
import { HistoryFromApi } from '../components/history-api'
import { ProductionHistoryFromApi } from '../components/production-api'

const PAGE = 20

/** En modo API el historial es la bitácora del servidor; en local, los eventos y registros del prototipo. */
export function HistoryPage() {
  return USE_API ? <HistoryApiPage /> : <HistoryLocalPage />
}

/** Con el servidor: la bitácora de todo el sistema y, aparte, los cambios de producción de un día (solo Camila). */
function HistoryApiPage() {
  const [tab, setTab] = useState<'bitacora' | 'produccion'>('bitacora')
  return (
    <div className="anim-in">
      <PageHeader title="Historial y auditoría" subtitle="Todo lo que se hizo en el sistema, quién y cuándo. La bitácora no se edita ni se borra." />
      <div className="mb-4">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: 'bitacora', label: 'Bitácora', icon: HistoryIcon },
            { value: 'produccion', label: 'Producción del día', icon: Factory },
          ]}
        />
      </div>
      {tab === 'bitacora' ? <HistoryFromApi /> : <ProductionHistoryFromApi />}
    </div>
  )
}

function HistoryLocalPage() {
  const { s, act, toast } = useApp()
  const [tab, setTab] = useState<'eventos' | 'registros'>('eventos')
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filters>({})
  const [type, setType] = useState('')
  const [page, setPage] = useState(0)
  const [edit, setEdit] = useState<MillingRecord | null>(null)
  const [voiding, setVoiding] = useState<MillingRecord | null>(null)
  const [showVoided, setShowVoided] = useState(true)

  const records = useMemo(() => filterHistoryRecords(s, { q, f, showVoided }), [s, q, f, showVoided])
  const events = useMemo(() => filterHistoryEvents(s, { q, f, type }), [s, q, f, type])
  useEffect(() => setPage(0), [q, f, type])

  return (
    <div className="anim-in">
      <PageHeader
        title="Historial y auditoría"
        subtitle="Todos los eventos y registros. Las correcciones conservan los valores anteriores; nada se elimina definitivamente."
      />
      <HistoryFilters q={q} setQ={setQ} f={f} setF={setF} />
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
          <RecordsTable records={records} onEdit={setEdit} onVoid={setVoiding} />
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
