// ===== Historial diario de producción, desde el servidor (solo Camila) =====
// Los cambios de estado de un día, el más reciente primero tal como los da el servidor, con quién los hizo; los
// retrocesos y las reaperturas se marcan y muestran su motivo. Filtra por día y por persona.
import { useState } from 'react'
import { Badge, Card, Field, Select } from '../ui'
import { QueryState } from '../QueryState'
import { today } from '../../domain/labels'
import { STATE_LABEL } from '../../domain/productionBoardApi'
import { MOVE_KIND_LABEL, historyParams, historySummary, moveKind, type HistoryEntryApi } from '../../domain/productionHistoryApi'
import { useProductionHistoryQuery } from '../../services/queries/production'
import { useUsersQuery } from '../../services/queries/users'

const KIND_TONE = { advance: 'mute', back: 'warn', reopen: 'bad' } as const

// Hora local del cambio (el servidor la da en UTC).
const time = (iso: string) => new Date(iso).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })

function Change({ c }: { c: HistoryEntryApi }) {
  const kind = moveKind(c)
  return (
    <li className="border-b border-line px-4 py-3 last:border-0">
      <div className="flex flex-wrap items-center gap-2">
        <time className="w-12 text-xs tabular-nums text-ink-3" dateTime={c.changedAt}>
          {time(c.changedAt)}
        </time>
        <span className="font-semibold text-brand">Orden {c.orderNumber ?? '—'}</span>
        <span className="text-sm">
          {c.workType ?? 'Procedimiento'}
          {c.pieces !== null && ` · ${c.pieces} ${c.pieces === 1 ? 'pieza' : 'piezas'}`}
        </span>
        {kind !== 'advance' && <Badge tone={KIND_TONE[kind]}>{MOVE_KIND_LABEL[kind]}</Badge>}
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 pl-14 text-xs text-ink-2">
        <span>{`${STATE_LABEL[c.from]} → ${STATE_LABEL[c.to]}`}</span>
        <span>por {c.changedByName ?? 'usuario desconocido'}</span>
      </div>
      {c.reason && <p className="mt-1 pl-14 text-xs text-ink-2">Motivo: {c.reason}</p>}
    </li>
  )
}

export function ProductionHistoryFromApi() {
  const [f, setF] = useState({ date: today(), userId: '' })
  const query = useProductionHistoryQuery(historyParams(f))
  const users = useUsersQuery()
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:flex">
        <Field label="Día" className="sm:w-44">
          <input
            aria-label="Día"
            type="date"
            className="input"
            value={f.date}
            max={today()}
            onChange={(e) => e.target.value && setF({ ...f, date: e.target.value })}
          />
        </Field>
        <Field label="Persona" className="sm:w-56">
          <Select
            aria-label="Persona"
            value={f.userId}
            onChange={(userId) => setF({ ...f, userId })}
            placeholder="Todas"
            options={(users.data ?? []).map((u) => ({ value: u.id, label: u.name }))}
          />
        </Field>
      </div>
      <Card title="Cambios de estado" pad={false}>
        <QueryState query={query} isEmpty={(h) => !h.changes.length} loadingLabel="Cargando historial…" emptyTitle="Sin cambios ese día">
          {(h) => {
            const s = historySummary(h.changes)
            return (
              <>
                <p className="border-b border-line px-4 py-3 text-xs text-ink-2">
                  {s.changes} {s.changes === 1 ? 'cambio' : 'cambios'} · {s.advances} avances · {s.backs} retrocesos · {s.reopens} reaperturas ·{' '}
                  <b>{s.deliveredPieces} piezas entregadas</b>
                </p>
                <ul>
                  {h.changes.map((c) => (
                    <Change key={c.id} c={c} />
                  ))}
                </ul>
              </>
            )
          }}
        </QueryState>
      </Card>
    </div>
  )
}
