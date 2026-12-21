// ===== Ficha de un ingreso: sus líneas y el documento de la factura (subir con avance, reintentar, descargar, quitar) =====
import { useRef, useState } from 'react'
import { Download, Paperclip, RefreshCw, Trash2 } from 'lucide-react'
import { Button, Modal } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { useApp } from '../../store/store'
import { fdate } from '../../domain/labels'
import { ATTACHMENT_ACCEPT, attachmentError, attachmentLabel } from '../../domain/intakeAttachmentApi'
import { downloadIntakeAttachment, useIntakeAttachment, useIntakeQuery, type IntakeView } from '../../services/queries/inventory'
import { saveBlob } from '../../services/download'

/** Abre el ingreso `id` (o nada si es `null`). */
export function IntakeDetailFromApi({ id, onClose }: { id: string | null; onClose: () => void }) {
  const query = useIntakeQuery(id)
  const intake = query.data
  return (
    <Modal
      open={!!id}
      onClose={onClose}
      title={intake ? `Factura ${intake.invoiceNumber}` : 'Ingreso'}
      subtitle={intake ? `${fdate(intake.date)} · ${intake.supplier}` : undefined}
    >
      {id && (
        <QueryState query={query} loadingLabel="Cargando ingreso…">
          {(i) => (
            <div className="space-y-4">
              <ul className="divide-y divide-line/70 rounded-xl border border-line">
                {i.items.map((l) => (
                  <li key={l.referenceId} className="flex justify-between px-3 py-2 text-sm">
                    <span>{l.name}</span>
                    <b>{l.quantity}</b>
                  </li>
                ))}
              </ul>
              <InvoiceDocument intake={i} />
            </div>
          )}
        </QueryState>
      )}
    </Modal>
  )
}

/** El documento es opcional: sin él se ofrece adjuntar; con él, descargar, reemplazar o quitar. */
function InvoiceDocument({ intake }: { intake: IntakeView }) {
  const { toast } = useApp()
  const { upload, remove } = useIntakeAttachment(intake.id)
  const input = useRef<HTMLInputElement>(null)
  // El último archivo elegido se guarda para poder reintentar la subida sin volver a buscarlo.
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)
  const doc = intake.attachment

  const send = (f: File) => {
    setError(null)
    setProgress(0)
    upload.mutate(
      { file: f, onProgress: setProgress },
      {
        onSuccess: () => {
          setFile(null)
          toast({ tone: 'ok', title: 'Documento adjuntado', body: f.name })
        },
        onError: (e) => setError(errorMessage(e)),
        onSettled: () => setProgress(null),
      },
    )
  }

  const choose = (f: File | null) => {
    const problem = attachmentError(f)
    setFile(problem ? null : f)
    if (problem) setError(problem)
    else send(f!)
  }

  const download = async () => {
    try {
      saveBlob(await downloadIntakeAttachment(intake.id), doc!.name)
    } catch (e) {
      toast({ tone: 'bad', title: 'No se pudo descargar el documento', body: errorMessage(e) })
    }
  }

  const busy = progress !== null
  return (
    <section aria-label="Documento de la factura" className="space-y-3 rounded-xl border border-line p-3">
      <p className="text-sm font-semibold">Documento de la factura</p>
      {doc ? <p className="text-sm">{attachmentLabel(doc)}</p> : <p className="text-sm text-ink-3">Sin documento. PDF, PNG o JPG de hasta 5 MB.</p>}
      <input
        ref={input}
        type="file"
        accept={ATTACHMENT_ACCEPT}
        aria-label="Archivo de la factura"
        className="sr-only"
        onChange={(e) => {
          choose(e.target.files?.[0] ?? null)
          e.target.value = '' // permite volver a elegir el mismo archivo
        }}
      />
      {busy && (
        <div
          role="progressbar"
          aria-label="Subiendo documento"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2 overflow-hidden rounded-full bg-line"
        >
          <div className="h-2 bg-brand transition-all" style={{ width: `${progress}%` }} />
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">¿Quitar el documento? El ingreso se conserva.</span>
          <Button
            size="sm"
            variant="danger"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(undefined, {
                onSuccess: () => setConfirming(false),
                onError: (e) => toast({ tone: 'bad', title: 'No se pudo quitar el documento', body: errorMessage(e) }),
              })
            }
          >
            Sí, quitar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
            Cancelar
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {error && file && (
            <Button size="sm" icon={RefreshCw} onClick={() => send(file)}>
              Reintentar
            </Button>
          )}
          {doc && (
            <Button size="sm" icon={Download} onClick={download}>
              Descargar
            </Button>
          )}
          <Button size="sm" icon={Paperclip} disabled={busy} onClick={() => input.current?.click()}>
            {doc ? 'Reemplazar' : 'Adjuntar'}
          </Button>
          {doc && (
            <Button size="sm" variant="ghost" icon={Trash2} disabled={busy} onClick={() => setConfirming(true)}>
              Quitar
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
