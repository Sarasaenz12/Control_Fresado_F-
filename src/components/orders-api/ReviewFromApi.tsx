// ===== Revisión documental leída del servidor =====
// Camila sube los PDF (orden de trabajo o ticket de precios). El servidor los asocia solo por el número del nombre;
// los que no puede quedan aquí con su motivo y lo que alcanzó a leer, para que ella los asocie a mano. Nada se
// completa con lo leído: es una propuesta para revisar.
import { useState } from 'react'
import { ArrowLeft, CheckCircle2, Download, FileText, Link2, Upload } from 'lucide-react'
import { go } from '../../store/store'
import { Alert, Badge, Button, Card, Empty, Field, Select, Spinner } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdatetime } from '../../domain/labels'
import {
  assignNumberError,
  DOCUMENT_KIND_LABEL,
  fileSize,
  readingLines,
  REVIEW_REASON_LABEL,
  uploadError,
  type DocumentKindApi,
} from '../../domain/reviewDocsApi'
import { downloadDocument, useAssignDocument, usePendingDocumentsQuery, useUploadDocument, type OrderDocumentApi } from '../../services/queries/orderDocuments'

const KIND_OPTIONS = Object.entries(DOCUMENT_KIND_LABEL).map(([value, label]) => ({ value, label }))

/** Guarda el PDF en el equipo con su nombre original. */
async function saveDocument(d: OrderDocumentApi) {
  const url = URL.createObjectURL(await downloadDocument(d.id))
  const a = document.createElement('a')
  a.href = url
  a.download = d.name
  a.click()
  URL.revokeObjectURL(url)
}

export function ReviewFromApi() {
  const query = usePendingDocumentsQuery()
  return (
    <div className="space-y-4">
      <UploadCard />
      <div className="card">
        <QueryState
          query={query}
          isEmpty={(docs) => !docs.length}
          loadingLabel="Cargando la bandeja…"
          emptyTitle="Bandeja vacía"
          emptyBody="Todos los PDF quedaron asociados a su orden."
        >
          {(docs) => (
            <div className="grid gap-3 p-3 md:grid-cols-2 xl:grid-cols-3">
              {docs.map((d) => (
                <PendingCard key={d.id} d={d} />
              ))}
            </div>
          )}
        </QueryState>
      </div>
    </div>
  )
}

function UploadCard() {
  const [file, setFile] = useState<File | null>(null)
  const [kind, setKind] = useState<DocumentKindApi>('WORK_ORDER')
  const [tried, setTried] = useState(false)
  const mutation = useUploadDocument()
  const error = uploadError(file)
  const submit = () => {
    setTried(true)
    if (!error && file) mutation.mutate({ file, kind }, { onSuccess: () => (setFile(null), setTried(false)) })
  }
  const done = mutation.data
  return (
    <Card title="Subir un PDF" icon={Upload}>
      <div className="grid gap-3 sm:grid-cols-[1fr_14rem_auto] sm:items-end">
        <Field label="Archivo" error={tried ? (error ?? undefined) : undefined} hint="El número de la orden se toma del nombre (00026).">
          <input
            key={done?.id ?? 'nuevo'}
            type="file"
            accept="application/pdf,.pdf"
            className="input"
            onChange={(e) => (setFile(e.target.files?.[0] ?? null), mutation.reset())}
          />
        </Field>
        <Field label="Clase">
          <Select value={kind} onChange={(v) => setKind(v as DocumentKindApi)} options={KIND_OPTIONS} />
        </Field>
        <Button variant="primary" icon={Upload} loading={mutation.isPending} disabled={mutation.isPending} onClick={submit}>
          Subir
        </Button>
      </div>
      {mutation.isError && (
        <div className="mt-3">
          <Alert tone="bad">{errorMessage(mutation.error)}</Alert>
        </div>
      )}
      {done && (
        <div className="mt-3">
          {done.status === 'LINKED' ? (
            <Alert tone="ok">«{done.name}» quedó asociado a su orden.</Alert>
          ) : (
            <Alert tone="warn">
              «{done.name}» quedó en revisión: {done.reviewReason ? REVIEW_REASON_LABEL[done.reviewReason].toLowerCase() : 'no se pudo asociar'}.
            </Alert>
          )}
        </div>
      )}
    </Card>
  )
}

function PendingCard({ d, onLinked }: { d: OrderDocumentApi; onLinked?: () => void }) {
  const [number, setNumber] = useState(d.reading?.number ?? d.detectedNumber ?? '')
  const [tried, setTried] = useState(false)
  const [downloadFailed, setDownloadFailed] = useState<unknown>(null)
  const mutation = useAssignDocument()
  const error = assignNumberError(number)
  const lines = readingLines(d.reading)
  return (
    <div className="card space-y-3 p-4">
      <div className="flex items-start gap-2">
        <FileText className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            className="block max-w-full truncate text-left font-semibold hover:text-brand"
            title={d.name}
            onClick={() => go('/ordenes/revision/' + d.id)}
          >
            {d.name}
          </button>
          <p className="text-xs text-ink-3">
            {DOCUMENT_KIND_LABEL[d.kind]} · {fileSize(d.size)} · {fdatetime(d.uploadedAt)}
          </p>
        </div>
      </div>
      {d.reviewReason && <Badge tone="warn">{REVIEW_REASON_LABEL[d.reviewReason]}</Badge>}
      {lines.length > 0 && (
        <div className="rounded-xl bg-brand-50 p-3 text-xs">
          <p className="mb-1 font-semibold text-ink-2">Leído del PDF (orden {d.reading?.number}) — revísalo antes de asociar</p>
          <ul className="list-disc space-y-0.5 pl-4">
            {lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      )}
      <Field label={`N.º de orden para ${d.name}`} error={tried ? (error ?? undefined) : undefined}>
        <input className="input" inputMode="numeric" value={number} onChange={(e) => (setNumber(e.target.value), mutation.reset())} placeholder="00026" />
      </Field>
      {mutation.isError && <Alert tone="bad">{errorMessage(mutation.error)}</Alert>}
      {downloadFailed !== null && <Alert tone="bad">{errorMessage(downloadFailed)}</Alert>}
      <div className="flex justify-between gap-2">
        <Button size="sm" variant="ghost" icon={Download} onClick={() => saveDocument(d).catch(setDownloadFailed)}>
          Descargar
        </Button>
        <Button
          size="sm"
          variant="primary"
          icon={Link2}
          loading={mutation.isPending}
          disabled={mutation.isPending}
          onClick={() => (setTried(true), !error && mutation.mutate({ id: d.id, number }, { onSuccess: onLinked }))}
        >
          Asociar
        </Button>
      </div>
    </div>
  )
}

/**
 * Ficha de un PDF en revisión. El servidor no tiene consulta de un solo documento: se toma de la bandeja.
 * Si ya no está en ella (otra persona lo asoció), se dice y se vuelve a la bandeja.
 */
export function ReviewDocFromApi({ id }: { id: string }) {
  const query = usePendingDocumentsQuery()
  const back = () => go('/ordenes/revision')
  const d = query.data?.find((x) => x.id === id)
  return (
    <div className="anim-in mx-auto max-w-2xl">
      <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={back} className="mb-2">
        Revisión documental
      </Button>
      {query.isPending ? (
        <Spinner label="Cargando el documento…" />
      ) : d ? (
        <PendingCard d={d} onLinked={back} />
      ) : query.isError ? (
        <Alert tone="bad">{errorMessage(query.error)}</Alert>
      ) : (
        <div className="card">
          <Empty
            icon={CheckCircle2}
            title="Este PDF ya no está en revisión"
            body="Ya quedó asociado a su orden."
            action={<Button onClick={back}>Volver a la bandeja</Button>}
          />
        </div>
      )}
    </div>
  )
}
