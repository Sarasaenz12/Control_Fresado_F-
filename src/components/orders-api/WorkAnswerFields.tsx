// ===== Lo demás que se pregunta de un procedimiento =====
// Las mismas preguntas que el cliente responde en el catálogo, según el producto. Aquí nada es obligatorio: lo que no se
// sabe se deja sin definir.
import { Field, Select } from '../ui'
import { implantTeethOf, listedTeeth, showsTopic, type AnswerTopic, type ProcedureDraft } from '../../domain/manualOrderApi'
import { asksAbout, IMPLANT_INFO, MOUNTINGS, type ProductQuestions, type WorkAnswers } from '../../shared/questions'
import { ANODIZING_COLORS } from '../../shared/shades'
import { toggleTooth } from '../../shared/teeth'

const UNKNOWN = 'Sin definir'
const COLOR_PENDING: { value: NonNullable<WorkAnswers['colorPending']>; label: string }[] = [
  { value: 'CLIENT', label: 'Lo confirma el cliente' },
  { value: 'VANTIA', label: 'VANTIA hace la toma' },
]
const ANODIZING = ANODIZING_COLORS.map(({ value }) => ({ value, label: value }))

interface Props {
  /** Su número en el formulario, para nombrar los campos. */
  n: number
  p: ProcedureDraft
  questions?: ProductQuestions
  notesError?: string
  onChange: (p: ProcedureDraft) => void
}

export function WorkAnswerFields({ n, p, questions, notesError, onChange }: Props) {
  const { answers } = p
  const set = (patch: Partial<WorkAnswers>) => onChange({ ...p, answers: { ...answers, ...patch } })
  const shows = (topic: AnswerTopic) => showsTopic(p, topic, questions)
  const half = 'col-span-6'
  return (
    <>
      {shows('mounting') && (
        <Field label="Va sobre" className={half}>
          <Select
            aria-label={`Va sobre ${n}`}
            value={answers.mounting ?? ''}
            onChange={(v) => set({ mounting: v as WorkAnswers['mounting'] })}
            placeholder={UNKNOWN}
            options={MOUNTINGS}
          />
        </Field>
      )}
      {shows('mounting') && answers.mounting === 'BOTH' && <ImplantTeeth n={n} p={p} onChange={(implantTeeth) => set({ implantTeeth })} />}
      {shows('shade') && !p.color && (
        <Field label="Si falta el color" className={half}>
          <Select
            aria-label={`Si falta el color ${n}`}
            value={answers.colorPending ?? ''}
            onChange={(v) => set({ colorPending: v as WorkAnswers['colorPending'] })}
            placeholder={UNKNOWN}
            options={COLOR_PENDING}
          />
        </Field>
      )}
      {shows('design') && (
        <Field label="Cuántos van" className={half}>
          <Select
            aria-label={`Cuántos van ${n}`}
            value={answers.waitsForDesign ? 'DESIGN' : ''}
            onChange={(v) => set({ waitsForDesign: v === 'DESIGN' })}
            placeholder="Ya se sabe"
            options={[{ value: 'DESIGN', label: 'Esperar el diseño' }]}
          />
        </Field>
      )}
      {shows('anodizing') && (
        <Field label="Color del anodizado" className={half}>
          <Select
            aria-label={`Color del anodizado ${n}`}
            value={answers.anodizing ?? ''}
            onChange={(anodizing) => set({ anodizing })}
            placeholder={UNKNOWN}
            options={ANODIZING}
          />
        </Field>
      )}
      {shows('bicolor') && answers.anodizing && (
        <Field label="Segundo color (se cobra aparte)" className={half}>
          <Select
            aria-label={`Segundo color ${n}`}
            value={answers.secondAnodizing ?? ''}
            onChange={(secondAnodizing) => set({ secondAnodizing })}
            placeholder="Un solo color"
            options={ANODIZING.filter((o) => o.value !== answers.anodizing)}
          />
        </Field>
      )}
      {shows('implantInfo') && (
        <Field label="Información del implante" className={half}>
          <Select
            aria-label={`Información del implante ${n}`}
            value={answers.implantInfo ?? ''}
            onChange={(v) => set({ implantInfo: v as WorkAnswers['implantInfo'] })}
            placeholder={UNKNOWN}
            options={IMPLANT_INFO}
          />
        </Field>
      )}
      {shows('scanBody') && (
        <Field label="Scan body" className={half}>
          <input
            aria-label={`Scan body ${n}`}
            className="input"
            maxLength={100}
            value={answers.scanBody ?? ''}
            onChange={(e) => set({ scanBody: e.target.value })}
          />
        </Field>
      )}
      {shows('date') && (
        <Field label="Día del escaneo" className={half}>
          <input
            type="datetime-local"
            aria-label={`Día del escaneo ${n}`}
            className="input"
            value={answers.preferredDate ?? ''}
            onChange={(e) => set({ preferredDate: e.target.value })}
          />
        </Field>
      )}
      <Field
        label="Indicaciones"
        error={notesError}
        hint={questions && asksAbout(questions, 'supports') ? 'La encía, los apoyos y la toma de color van como un trabajo aparte.' : undefined}
        className="col-span-6 sm:col-span-12"
      >
        <input aria-label={`Indicaciones ${n}`} className="input" value={answers.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
    </>
  )
}

/** Con «Ambas»: cuáles de sus dientes van sobre implante. */
function ImplantTeeth({ n, p, onChange }: { n: number; p: ProcedureDraft; onChange: (teeth: number[]) => void }) {
  const teeth = listedTeeth(p.teeth) ?? []
  const chosen = implantTeethOf(p)
  return (
    <div className="col-span-6" role="group" aria-label={`Dientes sobre implante ${n}`}>
      <span className="label">¿Cuáles van sobre implante?</span>
      {teeth.length === 0 && <p className="text-xs text-ink-3">Escribe los dientes uno por uno (11, 12, 13) para marcarlos.</p>}
      <div className="flex flex-wrap gap-1.5">
        {teeth.map((tooth) => (
          <button
            key={tooth}
            type="button"
            aria-pressed={chosen.includes(tooth)}
            onClick={() => onChange(toggleTooth(chosen, tooth))}
            className={`h-10 min-w-10 rounded-lg border px-2 text-sm font-medium ${chosen.includes(tooth) ? 'border-brand bg-brand text-on' : 'border-line'}`}
          >
            {tooth}
          </button>
        ))}
      </div>
    </div>
  )
}
