// ===== Bandeja de revisión documental =====
import { useState } from 'react'
import { ArrowLeft, CheckCircle2, FileQuestion, FileText, Link2, SearchX, Trash2 } from 'lucide-react'
import { go, useApp } from '../store/store'
import { Alert, Button, Card, ConfirmDialog, Empty, PageHeader, Segmented, Tabs, cx } from '../components/ui'
import { OrderPaper } from '../components/domain'
import { AmbiguousPanel, AssociateModal, CreateFromReview, ReviewCard, SheetsComparison } from '../components/review'
import { ISSUE_LABEL, fdatetime } from '../domain/labels'
import { reviewList, reviewOrder, reviewResolvedTitle } from '../domain/reviewDocs'
import { OrdersApiTabs, ReviewDocFromApi, ReviewFromApi } from '../components/orders-api'
import { USE_API } from '../services/dataSource'

/** En modo API la bandeja sale del servidor; en local, del almacén del prototipo. */
export function ReviewInbox() {
  return USE_API ? <ReviewApiPage /> : <ReviewInboxLocal />
}

function ReviewApiPage() {
  return (
    <div className="anim-in">
      <PageHeader title="Órdenes" subtitle="PDF que no se pudieron asociar solos. Nunca se completa información faltante." />
      <OrdersApiTabs value="revision" />
      <ReviewFromApi />
    </div>
  )
}

function ReviewInboxLocal() {
  const { s } = useApp()
  const [status, setStatus] = useState<'pendiente' | 'resueltos'>('pendiente')
  const list = reviewList(s, status)
  return (
    <div className="anim-in">
      <PageHeader title="Órdenes" subtitle="Documentos que no pudieron procesarse automáticamente. Nunca se inventa información faltante." />
      <div className="mb-4">
        <Tabs
          value="revision"
          onChange={(v) => v === 'lista' && go('/ordenes')}
          tabs={[
            { value: 'lista', label: 'Todas las órdenes', count: s.orders.length },
            { value: 'revision', label: 'Revisión documental', count: s.reviewDocs.filter((d) => d.status === 'pendiente').length, icon: FileQuestion },
          ]}
        />
      </div>
      <div className="mb-3 flex items-center justify-between">
        <Segmented
          value={status}
          onChange={setStatus}
          options={[
            { value: 'pendiente', label: 'Pendientes' },
            { value: 'resueltos', label: 'Resueltos' },
          ]}
        />
        <p className="hidden text-xs text-ink-3 sm:block">Las órdenes identificadas correctamente se crean solas, sin pasar por aquí.</p>
      </div>
      {list.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((d) => (
            <ReviewCard key={d.id} d={d} />
          ))}
        </div>
      ) : (
        <div className="card">
          <Empty
            icon={CheckCircle2}
            title={status === 'pendiente' ? 'Bandeja vacía' : 'Sin documentos resueltos'}
            body={status === 'pendiente' ? 'Todos los documentos se procesaron correctamente.' : undefined}
          />
        </div>
      )}
    </div>
  )
}

/** En modo API la ficha sale de la bandeja del servidor; en local, del almacén del prototipo. */
export function ReviewDetail({ id }: { id: string }) {
  return USE_API ? <ReviewDocFromApi id={id} /> : <ReviewDetailLocal id={id} />
}

function ReviewDetailLocal({ id }: { id: string }) {
  const { s, act, toast } = useApp()
  const doc = s.reviewDocs.find((d) => d.id === id)
  const [assoc, setAssoc] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [pane, setPane] = useState<'doc' | 'datos'>('datos')
  if (!doc) return <Empty icon={SearchX} title="Documento no encontrado" action={<Button onClick={() => go('/ordenes/revision')}>Volver</Button>} />
  const ex = doc.extracted
  const existing = reviewOrder(s, doc)
  const resolved = doc.status !== 'pendiente'
  return (
    <div className="anim-in">
      <button onClick={() => go('/ordenes/revision')} className="mb-3 flex items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-brand">
        <ArrowLeft className="h-4 w-4" />
        Revisión documental
      </button>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">{doc.fileName}</h1>
          <p className="text-sm text-ink-2">
            {doc.source} · recibido {fdatetime(doc.receivedAt)} · calidad de lectura {doc.quality}%
          </p>
        </div>
        {!resolved && (
          <div className="flex flex-wrap gap-2">
            <Button icon={Trash2} onClick={() => setDiscard(true)}>
              Descartar
            </Button>
            <Button icon={Link2} onClick={() => setAssoc(true)}>
              Asociar a orden existente
            </Button>
          </div>
        )}
      </div>
      <div className="mb-4">
        <Alert tone={resolved ? 'ok' : 'warn'} title={resolved ? reviewResolvedTitle(doc) : ISSUE_LABEL[doc.issue]}>
          {doc.issueDetail}
        </Alert>
      </div>
      <div className="mb-3 lg:hidden">
        <Segmented
          value={pane}
          onChange={setPane}
          options={[
            { value: 'doc', label: 'Documento original' },
            { value: 'datos', label: 'Datos extraídos' },
          ]}
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className={cx(pane !== 'doc' && 'hidden lg:block')}>
          <Card title="Documento original" icon={FileText}>
            <div className="rounded-xl bg-canvas p-3">
              <OrderPaper
                s={s}
                fileName={doc.fileName}
                blur={doc.issue === 'baja_calidad' ? 1.6 : 0}
                illegible={doc.issue === 'ilegible'}
                patientLabel={ex.patient}
                order={{ id: ex.orderId, client: ex.client, createdAt: ex.date }}
                rawLines={ex.lines.map((l) => l.raw)}
              />
            </div>
          </Card>
        </div>
        <div className={cx('space-y-4', pane !== 'datos' && 'hidden lg:block')}>
          {doc.sheetsData && <SheetsComparison sheets={doc.sheetsData} ex={ex} existing={existing} />}
          {doc.issue === 'autorizacion_ambigua' && existing && !resolved ? (
            <AmbiguousPanel doc={doc} />
          ) : !resolved ? (
            <CreateFromReview doc={doc} existing={existing} />
          ) : (
            <Card>
              <Empty
                icon={CheckCircle2}
                title="Documento resuelto"
                body={doc.resolvedAt ? 'Resuelto ' + fdatetime(doc.resolvedAt) : ''}
                action={
                  doc.resultOrderId ? (
                    <Button variant="primary" onClick={() => go('/ordenes/' + doc.resultOrderId)}>
                      Abrir orden {doc.resultOrderId}
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          )}
        </div>
      </div>
      <AssociateModal open={assoc} onClose={() => setAssoc(false)} doc={doc} suggested={existing?.id} />
      <ConfirmDialog
        open={discard}
        onClose={() => setDiscard(false)}
        danger
        requireReason
        title="Descartar documento"
        confirmLabel="Descartar"
        body="El documento se marcará como descartado. Se conserva en la bandeja de resueltos y en el historial."
        onConfirm={(reason) => {
          act.resolveReview(doc.id, 'descartado', { reason })
          toast({ tone: 'ok', title: 'Documento descartado' })
          go('/ordenes/revision')
        }}
      />
    </div>
  )
}
