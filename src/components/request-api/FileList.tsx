// ===== Archivos del cliente: los guardados se descargan; los del formulario se abren en Drive =====
import { useState } from 'react'
import { Download, ExternalLink, Trash2 } from 'lucide-react'
import { Alert, Button } from '../ui'
import { errorMessage } from '../QueryState'
import { fileDetail, type OrderFileApi } from '../../domain/requestApi'
import { saveBlob } from '../../services/download'
import { downloadOrderFile } from '../../services/queries/requests'

/** Sin `onRemove` la lista es solo para abrir y descargar. */
export function FileList({ orderId, files, onRemove }: { orderId: string; files: OrderFileApi[]; onRemove?: (f: OrderFileApi) => void }) {
  const [problem, setProblem] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const download = (f: OrderFileApi) => {
    setProblem(null)
    setBusy(f.id)
    downloadOrderFile(orderId, f.id)
      .then((blob) => saveBlob(blob, f.name!))
      .catch((e: unknown) => setProblem(errorMessage(e)))
      .finally(() => setBusy(null))
  }
  return (
    <>
      {problem && <Alert tone="bad">{problem}</Alert>}
      <ul className="divide-y divide-line">
        {files.map((f) => {
          const label = `Archivo ${f.position}`
          return (
            <li key={f.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{label}</span>
                <span className="block truncate text-xs text-ink-3">{fileDetail(f)}</span>
              </span>
              {f.url ? (
                <a
                  href={f.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
                  aria-label={`Abrir ${label} en Drive`}
                >
                  <ExternalLink size={16} aria-hidden /> Abrir
                </a>
              ) : (
                <Button size="sm" icon={Download} loading={busy === f.id} onClick={() => download(f)} aria-label={`Descargar ${label}`}>
                  Descargar
                </Button>
              )}
              {onRemove && <Button size="sm" variant="ghost" icon={Trash2} onClick={() => onRemove(f)} aria-label={`Quitar ${label}`} title="Quitar" />}
            </li>
          )
        })}
      </ul>
    </>
  )
}
