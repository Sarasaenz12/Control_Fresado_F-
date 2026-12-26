// ===== Ficha de un disco, desde el servidor =====
// Qué es (número, referencia, estado), de dónde salió (proveedor y factura), por qué manos pasó (entregas y
// devoluciones) y qué se fresó con él (verificaciones y reprocesos, con su orden). Lo revertido se ve tachado y no suma.
import { Fragment, useState } from 'react'
import { ClipboardList, FileText, History, ListChecks, PencilLine, Route, Undo2 } from 'lucide-react'
import { go, useApp } from '../../store/store'
import { BackButton, Badge, Button, Card, DataTable, Stat, cx } from '../ui'
import { QueryState } from '../QueryState'
import { ReturnFormApi } from '../inventory-api'
import { fdate, fdatetime, plural, today } from '../../domain/labels'
import { RETURN_OUTCOME_LABEL, returnSummary } from '../../domain/returnDraft'
import { DISC_STATUS_API_LABEL, DISC_STATUS_API_TONE, discMillingStats, discTitle, periodDuration, periodsOfUse, type UsePeriod } from '../../domain/discsApi'
import { useDiscAuditQuery, useDiscHistoryQuery, useDiscQuery, type DiscApi, type DiscHistoryApi, type DiscUseApi } from '../../services/queries/discs'
import { parseDiscNumber } from '../../domain/numberCorrection'
import { AuditEntry } from '../history-api/AuditEntry'
import { CorrectNumberModal } from './CorrectNumberModal'
import { DiscLifecycle } from './DiscLifecycle'
import { DiscSpecs } from './DiscSpecs'
import { AREA_LABEL } from '../../domain/orderListApi'
import { useDiscMillingQuery, type DiscMillingApi } from '../../services/queries/verification'

type MillingRow = (DiscMillingApi['verifications'][number] | DiscMillingApi['reprocesses'][number]) & { kind: 'Fresado' | 'Reproceso'; at: string }

/** Fresados y reprocesos en una sola lista, los más recientes primero. */
const millingRows = (m: DiscMillingApi): MillingRow[] =>
  [
    ...m.verifications.map((v) => ({ ...v, kind: 'Fresado' as const, at: v.verifiedAt })),
    ...m.reprocesses.map((r) => ({ ...r, kind: 'Reproceso' as const, at: r.createdAt })),
  ].sort((a, b) => b.at.localeCompare(a.at))

const struck = (r: { revertedAt: string | null }) => cx(r.revertedAt && 'text-ink-3 line-through')

export function DiscDetailFromApi({ id }: { id: string }) {
  const disc = useDiscQuery(id)
  const back = <BackButton onClick={() => go('/discos')}>Discos</BackButton>
  return (
    <div className="anim-in">
      {back}
      <QueryState query={disc} loadingLabel="Cargando disco…">
        {(d) => <DiscFile disc={d} />}
      </QueryState>
    </div>
  )
}

function DiscFile({ disc: d }: { disc: DiscApi }) {
  const { toast } = useApp()
  const history = useDiscHistoryQuery(d.id)
  const milling = useDiscMillingQuery(d.id)
  const audit = useDiscAuditQuery(d.id)
  const [ret, setRet] = useState(false)
  const [fix, setFix] = useState(false)
  // Solo un número de serie se corrige (un código histórico es otra cosa); un disco eliminado no se toca.
  const canFix = d.status !== 'DELETED' && parseDiscNumber(d.number) !== null
  const st = milling.data && discMillingStats(milling.data)
  return (
    <>
      <div className="card mb-4 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold">
              {discTitle(d)}
              <Badge tone={DISC_STATUS_API_TONE[d.status]}>{DISC_STATUS_API_LABEL[d.status]}</Badge>
            </h1>
            <p className="text-sm text-ink-2">
              {d.reference}
              {d.number && d.historicalCode && ` · código histórico ${d.historicalCode}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canFix && (
              <Button icon={PencilLine} variant="ghost" onClick={() => setFix(true)}>
                Corregir número
              </Button>
            )}
            {d.status === 'IN_USE' && (
              <Button icon={Undo2} onClick={() => setRet(true)}>
                Registrar devolución
              </Button>
            )}
          </div>
        </div>
        <DiscSpecs referenceId={d.referenceId} />
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Fresados vigentes" value={st?.jobs ?? '—'} />
          <Stat label="Piezas válidas" value={st?.pieces ?? '—'} />
          <Stat label="Órdenes" value={st?.orders ?? '—'} />
          <Stat label="Piezas rehechas" value={st?.remade ?? '—'} tone={st?.remade ? 'warn' : undefined} />
        </div>
      </div>

      <Card title="Ciclo de vida" icon={Route} className="mb-4">
        <QueryState query={history} loadingLabel="Cargando ciclo de vida…">
          {(h) => <DiscLifecycle disc={d} history={h} />}
        </QueryState>
      </Card>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card title="Ingreso" icon={FileText}>
          <QueryState query={history} loadingLabel="Cargando ingreso…">
            {(h) => <Origin history={h} />}
          </QueryState>
        </Card>
        <Card title="Periodos de uso" icon={History}>
          <QueryState
            query={history}
            isEmpty={(h) => !h.uses.length}
            loadingLabel="Cargando entregas…"
            emptyTitle={history.data?.historical ? 'Se usó antes de Vantia' : 'Aún no se ha entregado'}
            emptyBody={history.data?.historical ? 'Lo que se conoce está al lado, en «Ingreso».' : 'Se entrega desde Inventario, con su número ya asignado.'}
          >
            {(h) => {
              // Un disco reutilizable vuelve a disponible con el mismo número: cada entrega abre un periodo nuevo (P4).
              const { periods, totalDays } = periodsOfUse(h.uses, today())
              return (
                <>
                  <p className="mb-2 text-xs text-ink-3">
                    {plural(periods.length, 'uso', 'usos')} · {plural(totalDays, 'día', 'días')} en uso
                  </p>
                  <ul className="space-y-2 text-sm">
                    {periods.map((p) => (
                      <UseRow key={p.use.deliveredAt} p={p} total={periods.length} />
                    ))}
                  </ul>
                </>
              )
            }}
          </QueryState>
        </Card>
      </div>

      <Card title="Fresados con este disco" icon={ClipboardList} pad={false}>
        <QueryState
          query={milling}
          isEmpty={(m) => !m.verifications.length && !m.reprocesses.length}
          loadingLabel="Cargando fresados…"
          emptyTitle="Este disco aún no tiene fresados"
          emptyBody="Aparecen aquí cuando se verifica un procedimiento con él."
        >
          {(m) => (
            <DataTable
              rows={millingRows(m)}
              rowKey={(r) => r.id}
              onRow={(r) => go('/ordenes/' + r.orderId)}
              columns={[
                { key: 'f', label: 'Fecha', render: (r) => <span className={struck(r)}>{fdatetime(r.at)}</span> },
                { key: 'k', label: 'Tipo', render: (r) => <Badge tone={r.kind === 'Fresado' ? 'info' : 'warn'}>{r.kind}</Badge> },
                { key: 'o', label: 'Orden', render: (r) => <span className="font-bold text-brand">{r.orderNumber}</span> },
                { key: 'c', label: 'Cliente', render: (r) => r.client },
                { key: 'w', label: 'Trabajo', render: (r) => r.workType },
                { key: 'p', label: 'Piezas', align: 'right', render: (r) => <span className={struck(r)}>{r.pieces}</span> },
                { key: 'e', label: 'Estado', render: (r) => (r.revertedAt ? `Revertido: ${r.revertReason}` : 'Vigente') },
              ]}
              mobileCard={(r) => (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-brand">{r.orderNumber}</span>
                    <Badge tone={r.kind === 'Fresado' ? 'info' : 'warn'}>{r.kind}</Badge>
                  </div>
                  <p className={cx('text-sm', struck(r))}>
                    {r.workType} · {r.pieces} pieza(s) · {r.client}
                  </p>
                  <p className="text-xs text-ink-3">
                    {fdatetime(r.at)}
                    {r.revertedAt && ` · Revertido: ${r.revertReason}`}
                  </p>
                </div>
              )}
            />
          )}
        </QueryState>
      </Card>

      <section role="region" aria-label="Historial del disco" className="mt-4">
        <Card title="Historial del disco" icon={ListChecks} pad={false}>
          <QueryState
            query={audit}
            isEmpty={(items) => !items.length}
            loadingLabel="Cargando historial…"
            emptyTitle="Sin movimientos registrados"
            emptyBody="Aquí aparecen la asignación y las correcciones del número, con su motivo."
          >
            {(items) => (
              <ul>
                {items.map((e) => (
                  <AuditEntry key={e.id} e={e} />
                ))}
              </ul>
            )}
          </QueryState>
        </Card>
      </section>

      {fix && <CorrectNumberModal disc={d} onClose={() => setFix(false)} />}
      <ReturnFormApi
        open={ret}
        disc={d}
        onClose={() => setRet(false)}
        onDone={(r) => {
          toast({ tone: 'ok', title: 'Devolución registrada', body: returnSummary(r) })
          setRet(false)
        }}
      />
    </>
  )
}

const NOT_KNOWN = 'No se conoce'

/** La compra de la que salió o, si es un disco histórico, lo que se anotó al registrarlo. */
function Origin({ history: { intake, historical } }: { history: DiscHistoryApi }) {
  const day = (iso: string | null) => (iso ? fdate(iso) : NOT_KNOWN)
  const rows = intake
    ? [
        ['Proveedor', intake.supplier],
        ['Factura', intake.invoiceNumber],
        ['Fecha', fdate(intake.date)],
      ]
    : [
        ['Compra', 'No documentada'],
        ['Área', historical ? AREA_LABEL[historical.area] : NOT_KNOWN],
        ['Entrega', day(historical?.deliveredOn ?? null)],
        ['Fecha final', day(historical?.endedOn ?? null)],
        ['Observaciones', historical?.notes ?? '—'],
      ]
  return (
    <dl className="grid grid-cols-2 gap-2 text-sm">
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <dt className="text-ink-3">{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  )
}

function UseRow({ p, total }: { p: UsePeriod<DiscUseApi>; total: number }) {
  const u = p.use
  return (
    <li className="rounded-xl bg-canvas px-3 py-2">
      <p className="text-xs font-semibold text-ink-2">
        Uso {p.cycle} de {total} · {periodDuration(p.days, p.ongoing)}
      </p>
      <p>
        Entregado a <b>{u.recipient}</b> el {fdatetime(u.deliveredAt)} <span className="text-ink-3">por {u.deliveredBy}</span>
      </p>
      <p className="text-xs text-ink-2">
        {u.endedOn && u.outcome
          ? `Devuelto el ${fdate(u.endedOn)} · ${RETURN_OUTCOME_LABEL[u.outcome].split(',')[0]} · registró ${u.returnedBy ?? '—'}`
          : 'Sigue en uso'}
      </p>
    </li>
  )
}
