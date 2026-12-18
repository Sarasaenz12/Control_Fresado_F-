import { Sheet, FileSpreadsheet, FileText } from 'lucide-react'
import { cx } from '../ui'
import type { ImportSource } from '../../domain/millingImport'

/** Paso 1: origen del historial (Google Sheets simulado, Excel o CSV). */
export function SourceStep({ source, setSource }: { source: ImportSource; setSource: (s: ImportSource) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {(
        [
          ['sheets', Sheet, 'Google Sheets', 'Respuestas de Google Forms (simulado)'],
          ['excel', FileSpreadsheet, 'Excel', 'Archivo .xlsx'],
          ['csv', FileText, 'CSV', 'Archivo separado por comas'],
        ] as const
      ).map(([id, I, t, d]) => (
        <button
          key={id}
          onClick={() => setSource(id)}
          className={cx('rounded-2xl border-2 p-5 text-left transition', source === id ? 'border-brand bg-brand-50' : 'border-line hover:border-brand/40')}
        >
          <I className="h-7 w-7 text-brand" />
          <p className="mt-3 font-semibold">{t}</p>
          <p className="text-xs text-ink-2">{d}</p>
        </button>
      ))}
    </div>
  )
}
