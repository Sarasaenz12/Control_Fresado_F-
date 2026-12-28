// ===== Tablero de producción, desde el servidor =====
// Columnas Recibida → En producción → Lista → Entregada, una tarjeta por procedimiento, en el orden del servidor
// (Prime primero, luego la orden más antigua). En el celular las columnas se desplazan de lado. Lo ven Camila y Edgar:
// cada tarjeta avanza un paso o regresa uno (P6); una Entregada solo la reabre Camila, con motivo. Mover no toca los
// fresados ni el pago: solo el estado de producción.
import React, { useState } from 'react'
import { ArrowLeft, Paperclip } from 'lucide-react'
import { useApp } from '../../store/store'
import { useAuth } from '../../auth/AuthProvider'
import { Badge, Button, PageHeader, SearchInput, Segmented, Select, cx } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdate, today } from '../../domain/labels'
import { AREA_LABEL } from '../../domain/orderListApi'
import {
  PRODUCTION_STATES,
  STATE_LABEL,
  UNASSIGNED,
  boardTotals,
  filterBoard,
  isLate,
  moveOptions,
  unassignedOrders,
  type BoardApi,
  type BoardCardApi,
  type BoardFilter,
  type MoveOption,
  type ProductionStateApi,
} from '../../domain/productionBoardApi'
import { OrderBriefModal } from '../request-api'
import { ReopenWorkModal } from './ReopenWorkModal'
import { TechnicianSelect } from './TechnicianSelect'
import { useBoardQuery, useMoveProcedure, useTechniciansQuery } from '../../services/queries/production'

const AREA_OPTIONS: { value: BoardFilter['area']; label: string }[] = [
  { value: '', label: 'Todas' },
  { value: 'LAB', label: AREA_LABEL.LAB },
  { value: 'CLINIC', label: AREA_LABEL.CLINIC },
]

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function BoardCard({
  card,
  late,
  options,
  onMove,
  onBrief,
  moving,
  assignable,
}: {
  card: BoardCardApi
  /** Compromiso vencido y sin entregar. */
  late: boolean
  options: MoveOption[]
  onMove: (m: MoveOption) => void
  onBrief: () => void
  moving: boolean
  /** Quien la ve puede cambiar su técnico. */
  assignable: boolean
}) {
  const main = options.find((m) => m.kind !== 'back')
  const back = options.find((m) => m.kind === 'back')
  const quoting = card.authorization === 'PENDING_QUOTE'
  return (
    <article data-card className={cx('rounded-xl border bg-surface p-3 shadow-sm', card.priority === 'PRIME' ? 'border-accent' : 'border-line')}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-brand">Orden {card.orderNumber}</span>
        {card.priority === 'PRIME' && <Badge tone="warn">Prime</Badge>}
      </div>
      <p className="mt-1 text-sm font-medium">
        {card.workType} · {plural(card.pieces, 'pieza', 'piezas')}
      </p>
      {(card.teeth || card.color) && (
        <p className="text-xs text-ink-2">{[card.teeth && `Dientes ${card.teeth}`, card.color && `color ${card.color}`].filter(Boolean).join(' · ')}</p>
      )}
      {card.details && <p className="text-xs text-ink-2">{card.details}</p>}
      <p className="text-xs text-ink-3">
        {card.client} · {AREA_LABEL[card.area]} · recibida {fdate(card.receivedAt)}
      </p>
      <p className={cx('text-xs', late ? 'font-semibold text-bad' : 'text-ink-2')}>Compromiso {fdate(card.dueDate)}</p>
      {(quoting || late || card.missingInfo) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {late && <Badge tone="bad">Atrasada</Badge>}
          {quoting && <Badge tone="mute">Por cotizar</Badge>}
          {card.missingInfo && <Badge tone="warn">Falta información</Badge>}
        </div>
      )}
      {card.changed && (
        <p className="mt-2 rounded-lg bg-warn-bg px-2 py-1 text-xs text-warn">
          <b>Cambió la orden:</b> {card.changed}
        </p>
      )}
      {card.missingInfo && <p className="mt-1 text-xs text-warn">{card.missingInfo}</p>}
      <Button
        size="sm"
        variant="ghost"
        icon={Paperclip}
        className="mt-2"
        onClick={onBrief}
        aria-label={`Observaciones y archivos de la orden ${card.orderNumber}`}
      >
        Observaciones y archivos
      </Button>
      {assignable && (
        <div className="mt-2">
          <TechnicianSelect orderId={card.orderId} orderNumber={card.orderNumber} technicianId={card.technician?.id ?? null} />
        </div>
      )}
      {options.length > 0 && (
        <div className="mt-2 flex gap-1.5">
          {back && (
            <Button size="sm" variant="ghost" icon={ArrowLeft} onClick={() => onMove(back)} disabled={moving} aria-label={back.label} title={back.label} />
          )}
          {main && (
            <Button size="sm" variant={main.to === 'DELIVERED' ? 'primary' : 'secondary'} className="flex-1" onClick={() => onMove(main)} loading={moving}>
              {main.label}
            </Button>
          )}
        </div>
      )}
    </article>
  )
}

function Column({ state, cards, totals, children }: { state: ProductionStateApi; cards: number; totals: { pieces: number }; children: React.ReactNode }) {
  const id = `col-${state}`
  return (
    <section aria-labelledby={id} className="flex w-[78vw] shrink-0 snap-start flex-col rounded-2xl bg-canvas/70 p-2 sm:w-72 lg:w-auto">
      <header className="px-2 pb-2 pt-1">
        <h2 id={id} className="text-sm font-semibold">
          {STATE_LABEL[state]}
        </h2>
        <p className="text-xs text-ink-3">
          {plural(cards, 'tarjeta', 'tarjetas')} · {plural(totals.pieces, 'pieza', 'piezas')}
        </p>
      </header>
      <div className="flex flex-col gap-2">{cards ? children : <p className="px-2 py-6 text-center text-xs text-ink-3">Sin tarjetas</p>}</div>
    </section>
  )
}

/** `technician`: filtro inicial, el de la dirección. */
export function ProductionBoardFromApi({ technician = '' }: { technician?: string }) {
  const { toast } = useApp()
  // Sin sesión conocida se asume el rol con menos permisos; el servidor decide de todos modos.
  const role = useAuth().user?.role ?? 'TECHNICIAN'
  const query = useBoardQuery()
  const canAssign = role !== 'TECHNICIAN'
  const technicians = useTechniciansQuery(canAssign).data ?? []
  // Con un solo técnico y todo asignado no hay nada que repartir: ni filtro ni selector.
  const sharing = canAssign && (technicians.length > 1 || (!!query.data && unassignedOrders(query.data) > 0))
  const day = today()
  const move = useMoveProcedure()
  const [f, setF] = useState<BoardFilter>({ q: '', area: '', technician })
  const [briefing, setBriefing] = useState<BoardCardApi | null>(null)
  const [reopening, setReopening] = useState<{ card: BoardCardApi; to: ProductionStateApi } | null>(null)
  const onMove = (card: BoardCardApi, m: MoveOption) => {
    if (m.kind === 'reopen') return setReopening({ card, to: m.to })
    move.mutate(
      { orderId: card.orderId, procedureId: card.procedureId, state: m.to },
      {
        onSuccess: () => toast({ tone: 'ok', title: `Orden ${card.orderNumber} · ${card.workType}: ${STATE_LABEL[m.to]}` }),
        onError: (e) => toast({ tone: 'bad', title: 'No se pudo mover', body: errorMessage(e) }),
      },
    )
  }
  const movingId = move.isPending ? move.variables?.procedureId : undefined
  return (
    <div className="anim-in">
      <PageHeader title="Producción" subtitle="Cada procedimiento de Recibida a Entregada. Prime primero, luego la orden más antigua." />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchInput value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="Orden, cliente o procedimiento…" className="flex-1" />
        {sharing && (
          <Select
            aria-label="Técnico"
            value={f.technician}
            onChange={(id) => setF({ ...f, technician: id })}
            placeholder="Todos los técnicos"
            options={[...technicians.map((t) => ({ value: t.id, label: t.name })), { value: UNASSIGNED, label: 'Sin asignar' }]}
            className="sm:w-48"
          />
        )}
        <Segmented size="sm" value={f.area} onChange={(area) => setF({ ...f, area })} options={AREA_OPTIONS} />
      </div>
      <QueryState<BoardApi>
        query={query}
        isEmpty={(b) => PRODUCTION_STATES.every((s) => !b[s].length)}
        loadingLabel="Cargando tablero…"
        emptyTitle="Nada en producción"
        emptyBody={canAssign ? 'Las órdenes nuevas aparecen aquí en Recibida.' : 'Las órdenes que te asignen aparecen aquí en Recibida.'}
      >
        {(all) => {
          const board = filterBoard(all, f)
          const totals = boardTotals(board)
          return (
            <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-4 lg:overflow-visible">
              {PRODUCTION_STATES.map((s) => (
                <Column key={s} state={s} cards={totals[s].cards} totals={totals[s]}>
                  {board[s].map((c) => (
                    <BoardCard
                      key={c.procedureId}
                      card={c}
                      late={isLate(s, c, day)}
                      options={moveOptions(s, role)}
                      onMove={(m) => onMove(c, m)}
                      onBrief={() => setBriefing(c)}
                      moving={movingId === c.procedureId}
                      assignable={sharing}
                    />
                  ))}
                </Column>
              ))}
            </div>
          )
        }}
      </QueryState>
      {briefing && <OrderBriefModal orderId={briefing.orderId} orderNumber={briefing.orderNumber} onClose={() => setBriefing(null)} />}
      {reopening && <ReopenWorkModal card={reopening.card} to={reopening.to} onClose={() => setReopening(null)} />}
    </div>
  )
}
