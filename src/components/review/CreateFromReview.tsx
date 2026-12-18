import type { ReviewDoc } from '../../models/types'
import { go, useApp } from '../../store/store'
import { Alert, Card } from '../ui'
import { clientName, patientName } from '../domain'
import { OrderForm } from '../orders/OrderForm'
import { materializePatient } from '../../domain/orderForm'
import type { Order } from '../../models/types'
import { reviewDraft } from '../../domain/reviewDocs'

/** Formulario para crear la orden con lo leído del documento; avisa si ya existe o hay un procedimiento sin reconocer. */
export function CreateFromReview({ doc, existing }: { doc: ReviewDoc; existing?: Order }) {
  const { s, act, toast } = useApp()
  const ex = doc.extracted
  return (
    <Card title="Información extraída y editable" subtitle="Completa o corrige solo con información verificable. Los campos vacíos no se pudieron leer.">
      {doc.issue === 'duplicada' && existing && (
        <div className="mb-3">
          <Alert tone="warn" title={`La orden ${existing.id} ya existe`}>
            {patientName(s, existing.patient)} · {clientName(s, existing.client)}. Lo habitual es asociar el documento a la orden existente o descartarlo.
          </Alert>
        </div>
      )}
      {ex.lines.some((l) => !l.procedure) && (
        <div className="mb-3">
          <Alert tone="info" title="Procedimiento no reconocido">
            «{ex.lines.find((l) => !l.procedure)?.raw}». Selecciona el procedimiento equivalente o agrégalo al catálogo en Configuración.
          </Alert>
        </div>
      )}
      <OrderForm
        key={doc.id}
        s={s}
        initial={reviewDraft(doc)}
        submitLabel="Confirmar creación de orden"
        onSubmit={(o) => {
          if (s.orders.some((x) => x.id === o.id)) {
            toast({ tone: 'bad', title: 'La orden ya existe', body: 'Usa «Asociar a orden existente».' })
            return
          }
          const { order, newPatient } = materializePatient(s, { ...o, origin: 'pdf' })
          if (newPatient) act.addPatient(newPatient)
          act.resolveReview(doc.id, 'creado', { order })
          toast({ tone: 'ok', title: `Orden ${order.id} creada`, body: 'El documento original quedó asociado.' })
          go('/ordenes/' + order.id)
        }}
      />
    </Card>
  )
}
