import { useRef } from 'react'
import { Sheet, FileText, UploadCloud } from 'lucide-react'
import { Button } from '../ui'
import { activateOnKey } from '../focus'
import type { ImportSource } from '../../domain/millingImport'

/** Paso 2: hoja de demostración (Sheets) o archivo local; se procesa en el dispositivo. */
export function FileStep({ source, loading, onDemo, onFile }: { source: ImportSource; loading: boolean; onDemo: () => void; onFile: (f?: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="space-y-4">
      {source === 'sheets' ? (
        <div className="rounded-2xl border border-line p-5">
          <p className="font-semibold">Seleccionar hoja de cálculo</p>
          <p className="text-sm text-ink-2">La conexión con Google Sheets está simulada. Se cargará la hoja de demostración con respuestas de Google Forms.</p>
          <Button variant="primary" className="mt-3" icon={Sheet} loading={loading} onClick={onDemo}>
            Cargar «Fresados Camila (Forms)»
          </Button>
        </div>
      ) : (
        <>
          <div
            role="button"
            tabIndex={0}
            aria-label="Seleccionar un archivo"
            onClick={() => input.current?.click()}
            onKeyDown={activateOnKey(() => input.current?.click())}
            className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-line px-6 py-10 text-center hover:border-brand/50"
          >
            <UploadCloud className="h-9 w-9 text-brand" />
            <p className="mt-2 font-semibold">Selecciona un archivo {source === 'excel' ? 'Excel' : 'CSV'}</p>
            <p className="text-xs text-ink-3">Se procesa localmente en tu dispositivo</p>
            <input
              ref={input}
              type="file"
              accept={source === 'excel' ? '.xlsx' : '.csv,text/csv'}
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </div>
          <Button icon={FileText} loading={loading} onClick={onDemo}>
            Usar archivo de demostración
          </Button>
        </>
      )}
    </div>
  )
}
