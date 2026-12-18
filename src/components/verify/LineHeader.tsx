import { Layers } from 'lucide-react'
import type { OrderLine } from '../../models/types'
import { useApp } from '../../store/store'
import { Button } from '../ui'
import { DiscChip, nm, procName } from '../domain'
import { fdatetime } from '../../domain/labels'
import type { MillingRecord } from '../../models/types'

/** Procedimiento elegido (con «Cambiar») y los registros anteriores, que se conservan. */
export function LineHeader({ line, prevRecs, onChange }: { line: OrderLine; prevRecs: MillingRecord[]; onChange: () => void }) {
  const { s } = useApp()
  return (
    <>
      <div className="card flex items-center gap-3 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand">
          <Layers className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{procName(s, line.procedure)}</p>
          <p className="text-xs text-ink-3">
            Solicitadas {line.requested} · autorizadas {line.authorized} · material {line.material ? nm(s.catalogs.materials, line.material) : 'no indicado'}
            {line.teeth ? (
              <>
                {' '}
                · dientes <b>{line.teeth}</b>
              </>
            ) : (
              ''
            )}
          </p>
        </div>
        <Button size="sm" variant="ghost" onClick={onChange}>
          Cambiar
        </Button>
      </div>
      {prevRecs.length > 0 && (
        <div className="card p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-3">Registros anteriores (se conservan)</p>
          <div className="flex flex-wrap gap-1.5">
            {prevRecs.map((r) => (
              <DiscChip key={r.id} s={s} id={r.discId} qty={r.qty} />
            ))}
            <span className="self-center text-xs text-ink-3">· {fdatetime(prevRecs[prevRecs.length - 1].registeredAt)}</span>
          </div>
        </div>
      )}
    </>
  )
}
