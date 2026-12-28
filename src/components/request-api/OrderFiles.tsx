// ===== Archivos de una orden (STL y fotos): subir, descargar y quitar =====
// Quitar uno lo borra de verdad (puede ser de otro paciente) y deja el motivo en el historial.
import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { useApp } from '../../store/store'
import { Alert, Button, Card, Field, Modal } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fileReasonError, orderFilesError, ORDER_FILE_ACCEPT, type OrderFileApi } from '../../domain/requestApi'
import type { OrderApi } from '../../services/queries/orders'
import { useBriefQuery, useRemoveOrderFile, useUploadOrderFiles } from '../../services/queries/requests'
import { FileList } from './FileList'

export function OrderFiles({ o }: { o: OrderApi }) {
  const query = useBriefQuery(o.id)
  const upload = useUploadOrderFiles()
  const input = useRef<HTMLInputElement>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [progress, setProgress] = useState('')
  const [removing, setRemoving] = useState<OrderFileApi | null>(null)
  const send = (files: File[]) => {
    const error = orderFilesError(files)
    setProblem(error)
    if (error) return
    setProgress('')
    upload.mutate(
      { orderId: o.id, files, onProgress: (n, percent) => setProgress(`Subiendo ${n} de ${files.length}: ${percent} %`) },
      { onError: (e) => setProblem(errorMessage(e)) },
    )
  }
  return (
    <div role="region" aria-label="Archivos">
      <Card title="Archivos">
        <div className="space-y-3 text-sm">
          {problem && <Alert tone="bad">{problem}</Alert>}
          <QueryState
            query={query}
            isEmpty={(b) => !b.files.length}
            loadingLabel="Cargando archivos…"
            emptyTitle="Sin archivos"
            emptyBody="Los STL y las fotos que mande el doctor van aquí."
          >
            {(b) => <FileList orderId={o.id} files={b.files} onRemove={setRemoving} />}
          </QueryState>
          {!o.cancellation && (
            <>
              <Button size="sm" variant="primary" icon={Upload} loading={upload.isPending} onClick={() => input.current?.click()}>
                Subir archivos
              </Button>
              <input
                ref={input}
                type="file"
                multiple
                className="hidden"
                aria-label="Archivos de la orden"
                accept={ORDER_FILE_ACCEPT}
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])]
                  e.target.value = '' // permite volver a elegir el mismo archivo
                  if (files.length) send(files)
                }}
              />
              {upload.isPending && (
                <p role="status" className="text-xs text-ink-3">
                  {progress || 'Subiendo…'}
                </p>
              )}
            </>
          )}
        </div>
      </Card>
      {removing && <RemoveFileModal orderId={o.id} f={removing} onClose={() => setRemoving(null)} />}
    </div>
  )
}

function RemoveFileModal({ orderId, f, onClose }: { orderId: string; f: OrderFileApi; onClose: () => void }) {
  const { toast } = useApp()
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const mutation = useRemoveOrderFile()
  const label = `Archivo ${f.position}`
  const save = () => {
    const problem = fileReasonError(reason)
    setError(problem)
    if (problem) return
    mutation.mutate(
      { orderId, fileId: f.id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast({ tone: 'ok', title: `${label} quitado` })
          onClose()
        },
      },
    )
  }
  return (
    <Modal
      open
      onClose={onClose}
      title={`Quitar ${label}`}
      subtitle={f.name ?? undefined}
      footer={
        <>
          <Button onClick={onClose}>Volver</Button>
          <Button variant="primary" onClick={save} loading={mutation.isPending}>
            Quitar archivo
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-sm">
        {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
        <p>{f.url ? 'Se quita el enlace de la orden. El archivo sigue en Drive: bórralo allá si no debe estar.' : 'Se borra y no se puede recuperar.'}</p>
        <Field label="Motivo" error={error ?? undefined} required>
          <input aria-label="Motivo" className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Modal>
  )
}
