import { useRef } from 'react'
import { Loader2, Sheet, UploadCloud } from 'lucide-react'
import { Alert } from '../ui'

/** Paso 2: hoja de ejemplo o archivo propio (Excel/CSV). */
export function StepFile({
  loading,
  err,
  sheetFile,
  onDemo,
  onFile,
}: {
  loading: boolean
  err: string
  sheetFile: string
  onDemo: () => void
  onFile: (f?: File) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button
        type="button"
        onClick={onDemo}
        disabled={loading}
        className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-brand/40 bg-brand-50/40 p-6 text-center hover:border-brand"
      >
        {loading ? <Loader2 className="h-8 w-8 animate-spin text-brand" /> : <Sheet className="h-8 w-8 text-brand" />}
        <b>Usar hoja de ejemplo</b>
        <span className="text-xs text-ink-3">«{sheetFile}» con datos ficticios y casos a revisar</span>
      </button>
      <button
        type="button"
        onClick={() => input.current?.click()}
        className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line p-6 text-center hover:border-brand/50"
      >
        <UploadCloud className="h-8 w-8 text-ink-3" />
        <b>Subir Excel o CSV</b>
        <span className="text-xs text-ink-3">Si el libro tiene varias hojas se usa la que coincide con el nombre elegido</span>
      </button>
      <input ref={input} type="file" accept=".csv,.xlsx" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      {err && (
        <div className="sm:col-span-2">
          <Alert tone="bad">{err}</Alert>
        </div>
      )}
    </div>
  )
}
