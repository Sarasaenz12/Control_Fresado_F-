// ===== Tablero de producción, desde el servidor =====
// Columnas Recibida → En producción → Lista → Entregada, una tarjeta por procedimiento, en el orden del servidor
// (Prime primero, luego la orden más antigua). En el celular las columnas se desplazan de lado. Lo ven Camila y Edgar:
// cada tarjeta avanza un paso o regresa uno (P6); una Entregada solo la reabre Camila, con motivo. Mover no toca los
// fresados ni el pago: solo el estado de producción.
import React, { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useApp } from '../../store/store'
import { useAuth } from '../../auth/AuthProvider'
import { Alert, Badge, Button, Field, Modal, PageHeader, SearchInput, Segmented, cx } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdate, today } from '../../domain/labels'
import { AREA_LABEL } from '../../domain/orderListApi'
import {
  PRODUCTION_STATES,
  STATE_LABEL,
  boardTotals,
  filterBoard,
  isLate,
  moveOptions,
  reopenReasonError,
  type BoardApi,
  type BoardCardApi,
  type BoardFilter,
  type MoveOption,
  type ProductionStateApi,
} from '../../domain/productionBoardApi'
import { useBoardQuery, useMoveProcedure } from '../../services/queries/production'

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
  moving,
}: {
  card: BoardCardApi
  /** Compromiso vencido y sin entregar. */
  late: boolean
  options: MoveOption[]
  onMove: (m: MoveOption) => void
  moving: boolean
}) {
  const main = options.find((m) => m.kind !== 'back')
  const back = options.find((m) => m.kind === 'back')
  return (
    <article data-card className={cx('rounded-xl border bg-surface p-3 shadow-sm', card.priority === 'PRIME' ? 'border-accent' : 'border-line')}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-brand">Orden {card.orderNumber}</span>
        {card.priority === 'PRIME' && <Badge tone="warn">Prime</Badge>}
      </div>
      <p className="mt-1 text-sm font-medium">
        {card.workType} · {plural(card.pieces, 'pieza', 'piezas')}
      </p>
      <p className="text-xs text-ink-3">
        {card.client} · {AREA_LABEL[card.area]} · recibida {fdate(card.receivedAt)}
      </p>
      <p className={cx('text-xs', late ? 'font-semibold text-bad' : 'text-ink-2')}>Compromiso {fdate(card.dueDate)}</p>
      {(card.blocked || late || card.missingInfo) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {late && <Badge tone="bad">Atrasada</Badge>}
          {card.blocked && <Badge tone="mute">Pendiente de cotización</Badge>}
          {card.missingInfo && <Badge tone="warn">Falta información</Badge>}
        </div>
      )}
      {card.missingInfo && <p className="mt-1 text-xs text-warn">{card.missingInfo}</p>}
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

/** Reabrir una Entregada (solo Camila): pide el motivo, que queda en el historial, y la devuelve a Lista. */
function ReopenModal({ card, to, onClose }: { card: BoardCardApi; to: ProductionStateApi; onClose: () => void }) {
  const { toast } = useApp()
  const move = useMoveProcedure()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const save = () => {
    const invalid = reopenReasonError(reason)
    setError(invalid)
    if (invalid) return
    move.mutate(
      { orderId: card.orderId, procedureId: card.procedureId, state: to, reason: reason.trim() },
      { onSuccess: () => (toast({ tone: 'ok', title: `Orden ${card.orderNumber} · ${card.workType}: reabierta en ${STATE_LABEL[to]}` }), onClose()) },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`Reabrir orden ${card.orderNumber}`}
      subtitle={`${card.workType} vuelve a ${STATE_LABEL[to]}. El motivo queda en el historial.`}
      footer={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={save} loading={move.isPending}>
            Reabrir orden
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        {move.isError && <Alert tone="bad">{errorMessage(move.error)}</Alert>}
        <Field label="Motivo" error={error ?? undefined} required>
          <textarea aria-label="Motivo" className="input min-h-20" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}

export function ProductionBoardFromApi() {
  const { toast } = useApp()
  // Sin sesión conocida se asume el rol con menos permisos; el servidor decide de todos modos.
  const role = useAuth().user?.role ?? 'TECHNICIAN'
  const query = useBoardQuery()
  const day = today()
  const move = useMoveProcedure()
  const [f, setF] = useState<BoardFilter>({ q: '', area: '' })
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
        <Segmented size="sm" value={f.area} onChange={(area) => setF({ ...f, area })} options={AREA_OPTIONS} />
      </div>
      <QueryState<BoardApi>
        query={query}
        isEmpty={(b) => PRODUCTION_STATES.every((s) => !b[s].length)}
        loadingLabel="Cargando tablero…"
        emptyTitle="Nada en producción"
        emptyBody="Las órdenes nuevas aparecen aquí en Recibida."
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
                      options={moveOptions(s, c, role)}
                      onMove={(m) => onMove(c, m)}
                      moving={movingId === c.procedureId}
                    />
                  ))}
                </Column>
              ))}
            </div>
          )
        }}
      </QueryState>
      {reopening && <ReopenModal card={reopening.card} to={reopening.to} onClose={() => setReopening(null)} />}
    </div>
  )
}
