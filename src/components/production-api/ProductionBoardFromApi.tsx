// ===== Tablero de producción, desde el servidor =====
// Columnas Recibida → En producción → Lista → Entregada, una tarjeta por procedimiento, en el orden del servidor
// (Prime primero, luego la orden más antigua). En el celular las columnas se desplazan de lado. Lo ven Camila y Edgar;
// cada tarjeta tiene un solo botón: avanzar al siguiente estado.
import React, { useState } from 'react'
import { useApp } from '../../store/store'
import { Badge, Button, PageHeader, SearchInput, Segmented, cx } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdate } from '../../domain/labels'
import { AREA_LABEL } from '../../domain/orderListApi'
import {
  PRODUCTION_STATES,
  STATE_LABEL,
  boardTotals,
  filterBoard,
  nextMove,
  type BoardApi,
  type BoardCardApi,
  type BoardFilter,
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
  state,
  onMove,
  moving,
}: {
  card: BoardCardApi
  state: ProductionStateApi
  onMove: (to: ProductionStateApi) => void
  moving: boolean
}) {
  const move = nextMove(state, card)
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
      {card.blocked && (
        <div className="mt-2">
          <Badge tone="mute">Pendiente de cotización</Badge>
        </div>
      )}
      {move && (
        <Button size="sm" variant={state === 'READY' ? 'primary' : 'secondary'} className="mt-2 w-full" onClick={() => onMove(move.to)} loading={moving}>
          {move.label}
        </Button>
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

export function ProductionBoardFromApi() {
  const { toast } = useApp()
  const query = useBoardQuery()
  const move = useMoveProcedure()
  const [f, setF] = useState<BoardFilter>({ q: '', area: '' })
  const onMove = (card: BoardCardApi, to: ProductionStateApi) =>
    move.mutate(
      { orderId: card.orderId, procedureId: card.procedureId, state: to },
      {
        onSuccess: () => toast({ tone: 'ok', title: `Orden ${card.orderNumber} · ${card.workType}: ${STATE_LABEL[to]}` }),
        onError: (e) => toast({ tone: 'bad', title: 'No se pudo mover', body: errorMessage(e) }),
      },
    )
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
            <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-4 lg:overflow-visible">
              {PRODUCTION_STATES.map((s) => (
                <Column key={s} state={s} cards={totals[s].cards} totals={totals[s]}>
                  {board[s].map((c) => (
                    <BoardCard key={c.procedureId} card={c} state={s} onMove={(to) => onMove(c, to)} moving={movingId === c.procedureId} />
                  ))}
                </Column>
              ))}
            </div>
          )
        }}
      </QueryState>
    </div>
  )
}
