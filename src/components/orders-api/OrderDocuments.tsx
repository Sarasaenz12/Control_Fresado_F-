// ===== Documentos de la orden =====
// Los PDF asociados (orden de trabajo y ticket de precios). Los archivos del formulario llegarán aquí más adelante.
import { useState } from 'react'
import { Download, FileText } from 'lucide-react'
import { go } from '../../store/store'
import { Alert, Button, Card } from '../ui'
import { QueryState, errorMessage } from '../QueryState'
import { fdatetime } from '../../domain/labels'
import { DOCUMENT_KIND_LABEL, fileSize } from '../../domain/reviewDocsApi'
import { useOrderDocumentsQuery } from '../../services/queries/orderDocuments'
import { saveDocument } from './saveDocument'

export function OrderDocuments({ orderId }: { orderId: string }) {
  const query = useOrderDocumentsQuery(orderId)
  const [failed, setFailed] = useState<unknown>(null)
  return (
    <Card title="Documentos de la orden" icon={FileText} pad={false}>
      {failed !== null && (
        <div className="p-3">
          <Alert tone="bad">{errorMessage(failed)}</Alert>
        </div>
      )}
      <QueryState
        query={query}
        isEmpty={(docs) => !docs.length}
        loadingLabel="Cargando documentos…"
        emptyTitle="Sin documentos"
        emptyBody="Los PDF se suben en «Revisión documental» y se unen solos por el número de la orden."
      >
        {(docs) => (
          <ul className="divide-y divide-line">
            {docs.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 p-4">
                <FileText className="h-5 w-5 shrink-0 text-brand" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold" title={d.name}>
                    {d.name}
                  </p>
                  <p className="text-xs text-ink-3">
                    {DOCUMENT_KIND_LABEL[d.kind]} · {fileSize(d.size)} · {fdatetime(d.uploadedAt)}
                  </p>
                </div>
                <Button size="sm" icon={Download} aria-label={`Descargar ${d.name}`} onClick={() => (setFailed(null), void saveDocument(d).catch(setFailed))}>
                  Descargar
                </Button>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
      <div className="border-t border-line p-3">
        <Button size="sm" onClick={() => go('/ordenes/revision')}>
          Subir un PDF
        </Button>
      </div>
    </Card>
  )
}
