import { useEffect, useRef, useState } from 'react'
import { useCart } from '../../cart/CartProvider'
import { orderLines, stepAfter, type OrderLine } from '../../domain/cart'
import type { CatalogProduct } from '../../domain/products'
import { findProblems, type Answers, type Extras } from '../../domain/questions'
import { go, PATHS, stepPath } from '../../router'
import { OrderFrame } from './OrderFrame'
import { ProcedureQuestions } from './ProcedureQuestions'

interface ProcedurePageProps {
  line: OrderLine
  product: CatalogProduct
  lines: OrderLine[]
  products: CatalogProduct[]
  extras: Extras
}

/** Las preguntas de un procedimiento. Lo que responde se guarda a medida que lo toca. */
export function ProcedurePage({ line, product, lines, products, extras }: ProcedurePageProps) {
  const { cart, hasScans, answer } = useCart()
  const [submitted, setSubmitted] = useState(false)
  const questions = useRef<HTMLDivElement>(null)
  const asked = lines.filter((l) => l.product)
  const position = asked.findIndex((l) => l.id === line.id)
  const previous = asked[position - 1]
  const problems = findProblems(product, line.answers, extras)
  const missing = submitted && Object.keys(problems).length > 0

  useEffect(() => {
    if (submitted) questions.current?.querySelector('[data-invalid]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [submitted])

  const change = (patch: Partial<Answers>) => answer(line.id, { ...line.answers, ...patch }, line.reviewed)
  const next = () => {
    if (Object.keys(problems).length > 0) {
      // Se apaga y se prende para volver a llevarlo a lo que falta.
      setSubmitted(false)
      requestAnimationFrame(() => setSubmitted(true))
      return
    }
    answer(line.id, line.answers, true)
    const answered = { ...cart, lines: cart.lines.map((l) => (l.id === line.id ? { ...l, reviewed: true } : l)) }
    go(stepPath(stepAfter({ page: 'procedure', lineId: line.id }, answered, orderLines(answered, products), hasScans)))
  }
  return (
    <OrderFrame
      eyebrow={`Procedimiento ${position + 1} de ${asked.length}`}
      title={product.name}
      back={previous ? { href: PATHS.procedure(previous.id), label: 'Anterior' } : { href: PATHS.patient, label: 'Anterior' }}
    >
      <progress className="steps" max={asked.length} value={position + 1} aria-label={`Procedimiento ${position + 1} de ${asked.length}`} />
      {product.note && <p className="notice">{product.note}</p>}
      <div ref={questions}>
        <ProcedureQuestions product={product} answers={line.answers} extras={extras} problems={submitted ? problems : {}} onChange={change} />
      </div>
      <div className="bottom">
        {missing && <p className="err">Falta responder lo que está marcado en rojo.</p>}
        <button type="button" className="btn" onClick={next}>
          {position + 1 < asked.length ? 'Siguiente procedimiento' : 'Continuar'}
        </button>
      </div>
    </OrderFrame>
  )
}
