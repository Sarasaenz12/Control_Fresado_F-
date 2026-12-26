// ===== Con qué discos se fresó y cuántas piezas salieron de cada uno =====
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '../ui'
import { QtyStepper } from '../verify'
import type { VerifyEntry } from '../../domain/verification'
import { DiscPickerFromApi } from './DiscPickerFromApi'

export const nextKey = (entries: VerifyEntry[]) => Math.max(0, ...entries.map((e) => e.key)) + 1

export function DiscRows({ entries, onChange, many }: { entries: VerifyEntry[]; onChange: (e: VerifyEntry[]) => void; many: boolean }) {
  const set = (key: number, patch: Partial<VerifyEntry>) => onChange(entries.map((e) => (e.key === key ? { ...e, ...patch } : e)))
  return (
    <div className="space-y-3">
      {entries.map((e, i) => {
        const label = many ? `Disco ${i + 1}` : 'Disco utilizado'
        return (
          <div key={e.key} role="group" aria-label={label} className="rounded-xl border border-line p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-ink-2">{label}</span>
              {entries.length > 1 && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  onClick={() => onChange(entries.filter((x) => x.key !== e.key))}
                  aria-label={`Quitar ${label.toLowerCase()}`}
                />
              )}
            </div>
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-56 flex-1">
                <DiscPickerFromApi label={label} value={e.disc} onChange={(disc) => set(e.key, { disc })} />
              </div>
              <QtyStepper value={e.qty} onChange={(qty) => set(e.key, { qty })} />
            </div>
          </div>
        )
      })}
      {many && (
        <Button icon={Plus} className="w-full" onClick={() => onChange([...entries, { key: nextKey(entries), disc: '', qty: 0 }])}>
          Agregar otro disco
        </Button>
      )}
    </div>
  )
}
