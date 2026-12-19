import { DiscDetailFromApi } from '../discs-api'
import { USE_API } from '../../services/dataSource'
import { useState } from 'react'
import { ArrowLeft, Disc3, PencilLine, SearchX, ClipboardList, Hash, Undo2, PackageMinus, History, FileText, Route, Info } from 'lucide-react'
import type { MillingRecord } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Button, Card, Empty, Stat } from '../ui'
import { DiscIcon, DiscSpecs, DiscStatusBadge, nm } from '../domain'
import { AssignNumberModal, CorrectMovementModal, DeliverModal, DiscLifecycle, MovementsTable, ReturnModal } from '../inventory'
import { DISC_STATUS_LABEL, ORIGIN_LABEL_DISC, PENDING_NUMBER, daysBetween, findDisc, movementsOf, referenceFull } from '../../domain/inventory'
import type { InventoryMovement } from '../../models/types'
import { CorrectRecordModal } from '../editors'
import { fdate, today } from '../../domain/labels'
import { discHistory, discRelations, discStats } from '../../domain/discs'
import { DiscHistoryTable } from './DiscHistoryTable'
import { DiscRelatedCards } from './DiscRelatedCards'
import { EditDiscModal } from './EditDiscModal'

/** En modo API la ficha sale del servidor; en local, del almacén del prototipo. */
export function DiscDetail({ id }: { id: string }) {
  return USE_API ? <DiscDetailFromApi id={id} /> : <DiscDetailLocal id={id} />
}

function DiscDetailLocal({ id }: { id: string }) {
  const { s, act, toast } = useApp()
  const d = findDisc(s, id)
  const [edit, setEdit] = useState(false)
  const [rec, setRec] = useState<MillingRecord | null>(null)
  const [assign, setAssign] = useState(false)
  const [ret, setRet] = useState(false)
  const [deliver, setDeliver] = useState(false)
  const [corr, setCorr] = useState<InventoryMovement | null>(null)
  if (!d) return <Empty icon={SearchX} title={`El disco ${id} no existe`} action={<Button onClick={() => go('/discos')}>Volver a discos</Button>} />
  const moves = movementsOf(s, d.id)
  const useDays = daysBetween(d.deliveredAt, d.finishedAt ?? (d.status === 'en_uso' ? today() : undefined))
  const st = discStats(s, d.id)
  const rel = discRelations(s, st)
  const history = discHistory(s, st)
  return (
    <div className="anim-in">
      <button
        onClick={() => (history.length && window.history.length > 1 ? window.history.back() : go('/discos'))}
        className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Discos
      </button>
      <div className="card mb-4 p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-3">
            <DiscIcon material={d.material} className="h-12 w-12" />
            <div>
              <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
                {d.number ?? <span className="text-ink-3">{PENDING_NUMBER}</span>}
                <DiscStatusBadge s={d.status} />
              </h1>
              <p className="text-xs text-ink-3">
                {d.reference ? referenceFull(s, d.reference) : 'Sin referencia de catálogo'}
                {d.notes && ' · ' + d.notes}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {d.status === 'disponible' && d.reference && (
              <Button variant="primary" icon={PackageMinus} onClick={() => setDeliver(true)}>
                Entregar esta referencia
              </Button>
            )}
            {d.status !== 'disponible' && (
              <Button icon={Hash} onClick={() => setAssign(true)}>
                {d.number ? 'Corregir número' : 'Asignar número'}
              </Button>
            )}
            {d.status === 'en_uso' && (
              <Button icon={Undo2} onClick={() => setRet(true)}>
                Registrar devolución
              </Button>
            )}
            <Button icon={PencilLine} onClick={() => setEdit(true)}>
              Editar características
            </Button>
          </div>
        </div>
        <div className="mt-4">
          <DiscSpecs s={s} d={d} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Stat label="Trabajos registrados" value={st.jobs} />
          <Stat label="Unidades fresadas" value={st.units} />
          <Stat label="Órdenes" value={rel.orders.length} />
          <Stat label="Reprocesos" value={st.reps.length} tone={st.reps.length ? 'warn' : undefined} />
          <Stat
            label={d.status === 'en_uso' ? 'Días en utilización' : 'Duración de utilización'}
            value={<span className="text-base">{useDays !== null ? `${useDays} días` : '—'}</span>}
          />
        </div>
      </div>
      <Card title="Ciclo de vida del disco" icon={Route} className="mb-4">
        <DiscLifecycle d={d} />
      </Card>
      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card title="Ingreso y origen" icon={FileText}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-ink-3">Origen</dt>
            <dd>{ORIGIN_LABEL_DISC[d.origin]}</dd>
            <dt className="text-ink-3">Fecha de ingreso</dt>
            <dd>{d.receivedAt ? fdate(d.receivedAt) : 'No documentada'}</dd>
            <dt className="text-ink-3">Proveedor</dt>
            <dd>{d.supplier ? nm(s.catalogs.suppliers, d.supplier) : (s.invoices.find((i) => i.id === d.invoiceId)?.supplier ?? '—')}</dd>
            <dt className="text-ink-3">Factura de compra</dt>
            <dd>{s.invoices.find((i) => i.id === d.invoiceId)?.number ?? '—'}</dd>
            <dt className="text-ink-3">Código comercial</dt>
            <dd>{s.catalogs.references.find((r) => r.id === d.reference)?.code ?? '—'}</dd>
          </dl>
        </Card>
        <Card title="Utilización" icon={Info}>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-ink-3">Estado actual</dt>
            <dd>
              <DiscStatusBadge s={d.status} />
            </dd>
            <dt className="text-ink-3">Entregado a</dt>
            <dd>
              {d.deliveredTo ?? '—'}
              {d.area ? ` · ${nm(s.catalogs.areas, d.area)}` : ''}
            </dd>
            <dt className="text-ink-3">Fecha de entrega</dt>
            <dd>{d.deliveredAt ? fdate(d.deliveredAt) : '—'}</dd>
            <dt className="text-ink-3">Fecha final</dt>
            <dd>{d.finishedAt ? fdate(d.finishedAt) : d.status === 'en_uso' ? 'En curso' : '—'}</dd>
            <dt className="text-ink-3">Motivo de retiro</dt>
            <dd>{d.retireReason ? nm(s.catalogs.retireReasons, d.retireReason) : '—'}</dd>
            <dt className="text-ink-3">Observaciones finales</dt>
            <dd>{d.finalNotes ?? '—'}</dd>
          </dl>
          {(d.status === 'retirado' || d.status === 'eliminado') && (
            <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-ink-2">
              Disco {DISC_STATUS_LABEL[d.status].toLowerCase()}: no admite trabajos nuevos. Solo se aceptan registros retrospectivos con fecha de fresado dentro
              de su periodo de utilización.
            </p>
          )}
        </Card>
      </div>
      <Card title="Historial de movimientos" icon={History} pad={false} className="mb-4">
        {moves.length ? (
          <MovementsTable rows={moves} onCorrect={setCorr} pageSize={8} />
        ) : (
          <p className="p-4 text-sm text-ink-3">Sin movimientos de inventario.</p>
        )}
      </Card>
      <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Card title="Historial completo de trabajos" icon={ClipboardList} pad={false}>
          {history.length ? (
            <DiscHistoryTable s={s} history={history} onCorrect={setRec} />
          ) : (
            <Empty icon={Disc3} title="Este disco aún no tiene trabajos" body="Aparecerán aquí cuando se registre un fresado." />
          )}
        </Card>
        <DiscRelatedCards s={s} d={d} st={st} rel={rel} />
      </div>
      <EditDiscModal
        open={edit}
        disc={d}
        onClose={() => setEdit(false)}
        onSave={(nd, reason) => {
          act.updateDisc(nd, reason)
          toast({ tone: 'ok', title: 'Disco actualizado' })
        }}
      />
      <CorrectRecordModal record={rec} onClose={() => setRec(null)} />
      {assign && <AssignNumberModal disc={d} onClose={() => setAssign(false)} />}
      <ReturnModal open={ret} onClose={() => setRet(false)} discId={d.id} />
      <DeliverModal open={deliver} onClose={() => setDeliver(false)} initialRef={d.reference} />
      <CorrectMovementModal movement={corr} onClose={() => setCorr(null)} />
    </div>
  )
}
