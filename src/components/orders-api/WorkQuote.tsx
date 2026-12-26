// ===== Cotización de un trabajo =====
// En qué va, poner o cambiar su valor y anotar la respuesta. Se usa en el precio de la orden y en cada trabajo.
import { useState } from 'react'
import { MessageSquare, Tag } from 'lucide-react'
import { Badge, Button } from '../ui'
import { QuoteAnswerModal, QuoteValueModal } from './QuoteModals'
import type { OrderApi, ProcedureApi } from '../../services/queries/orders'

/** No dibuja nada si el trabajo no se cotiza. */
export function WorkQuote({ o, work: p }: { o: OrderApi; work: ProcedureApi }) {
  const [editing, setEditing] = useState<'quote' | 'answer' | null>(null)
  if (!p.quote) return null
  const canEdit = !o.cancellation
  const close = () => setEditing(null)
  const waiting = p.quote === 'AWAITING_ANSWER'
  return (
    <span className="flex w-full flex-wrap items-center justify-end gap-2">
      {waiting && <Badge tone="warn">Esperando respuesta</Badge>}
      {p.quote === 'ACCEPTED' && <Badge tone="ok">Cotización aceptada</Badge>}
      {canEdit && (
        <>
          <Button
            size="sm"
            variant={p.quote === 'NEEDS_VALUE' ? undefined : 'ghost'}
            icon={Tag}
            onClick={() => setEditing('quote')}
            aria-label={`${p.quote === 'NEEDS_VALUE' ? 'Cotizar' : 'Cambiar valor de'} ${p.workType}`}
          >
            {p.quote === 'NEEDS_VALUE' ? 'Cotizar' : 'Cambiar valor'}
          </Button>
          {waiting && (
            <Button size="sm" icon={MessageSquare} onClick={() => setEditing('answer')} aria-label={`Anotar respuesta de ${p.workType}`}>
              Anotar respuesta
            </Button>
          )}
        </>
      )}
      {editing === 'quote' && <QuoteValueModal o={o} work={p} status={p.quote} onClose={close} />}
      {editing === 'answer' && <QuoteAnswerModal o={o} work={p} onClose={close} />}
    </span>
  )
}
