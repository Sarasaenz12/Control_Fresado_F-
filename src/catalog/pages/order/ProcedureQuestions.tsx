import type { ReactNode } from 'react'
import { ToothPicker } from '../../components/odontogram/ToothPicker'
import type { CatalogProduct } from '../../domain/products'
import { asks, matchingSupport, MOUNTINGS, type Answers, type Extras, type Problems, type Topic } from '../../domain/questions'
import { ANODIZING_COLORS, ANODIZING_IMAGE, guideOf, GUIDES } from '../../domain/shades'
import { toggleTooth } from '../../domain/teeth'
import { Choices, Palette, Question, Stepper, YES_NO } from './Question'

interface QuestionsProps {
  product: CatalogProduct
  answers: Answers
  extras: Extras
  problems: Problems
  onChange: (patch: Partial<Answers>) => void
}

/** Solo las preguntas que lleva ese producto, en el orden del formulario. */
export function ProcedureQuestions(props: QuestionsProps) {
  const when = (topic: Topic, question: ReactNode) => asks(props.product, topic) && question
  return (
    <>
      {when('requirements', <Requirements />)}
      {when('teeth', <Teeth {...props} />)}
      {when('mounting', <MountingQuestion {...props} />)}
      {when('supports', props.extras.supports.length > 0 && <Supports {...props} />)}
      {when('shade', <Shade {...props} />)}
      {when('anodizing', <Anodizing {...props} />)}
      {when('quantity', <Quantity {...props} />)}
      {when('notes', <Notes {...props} />)}
      {when('date', <PreferredDate {...props} />)}
    </>
  )
}

function Teeth({ answers, problems, onChange }: QuestionsProps) {
  const count = answers.teeth.length
  return (
    <Question title="¿Para qué dientes es?" help="Las unidades se cuentan solas, una por diente." error={problems.teeth}>
      <ToothPicker mouth label="Dientes" teeth={answers.teeth} onChange={(teeth) => onChange({ teeth })} />
      <p className="picked" role="status">
        {count === 0 ? 'Ningún diente elegido' : `${count} ${count === 1 ? 'diente elegido' : 'dientes elegidos'}`}
      </p>
    </Question>
  )
}

function MountingQuestion({ answers, problems, onChange }: QuestionsProps) {
  return (
    <Question title="¿Va sobre diente o sobre implante?" error={problems.mounting ?? problems.implantTeeth}>
      <Choices label="Sobre diente o implante" options={MOUNTINGS} value={answers.mounting} onChange={(mounting) => onChange({ mounting })} />
      {answers.mounting === 'BOTH' && (
        <div className="follow">
          <h3>¿Cuáles van sobre implante?</h3>
          <p className="help">Los demás quedan sobre diente.</p>
          <div className="tones" role="group" aria-label="Dientes sobre implante">
            {answers.teeth.map((tooth) => (
              <button
                key={tooth}
                type="button"
                aria-pressed={answers.implantTeeth.includes(tooth)}
                onClick={() => onChange({ implantTeeth: toggleTooth(answers.implantTeeth, tooth) })}
              >
                {tooth}
              </button>
            ))}
          </div>
          {answers.teeth.length === 0 && <p className="help">Primero elige los dientes, arriba.</p>}
        </div>
      )}
    </Question>
  )
}

function Supports({ product, answers, extras, problems, onChange }: QuestionsProps) {
  // Van del mismo material del trabajo; solo se pregunta cuando no hay apoyos de ese material.
  const same = matchingSupport(product, extras)
  return (
    <Question
      title="¿Necesitas apoyos adicionales?"
      help={same?.material ? `Van en el mismo material: ${same.material.toLowerCase()}.` : undefined}
      error={problems.wantsSupports ?? problems.supportQuantity ?? problems.supportTeeth ?? problems.supportId}
    >
      <Choices label="Apoyos adicionales" options={YES_NO} value={answers.wantsSupports} onChange={(wantsSupports) => onChange({ wantsSupports })} />
      {answers.wantsSupports && (
        <div className="follow">
          <h3>¿Cuántos apoyos necesitas?</h3>
          <Stepper label="Cantidad de apoyos" value={answers.supportQuantity} onChange={(supportQuantity) => onChange({ supportQuantity })} />
          <h3>¿En qué dientes van?</h3>
          <ToothPicker label="Dientes de los apoyos" teeth={answers.supportTeeth} onChange={(supportTeeth) => onChange({ supportTeeth })} />
          {!same && (
            <>
              <h3>¿En qué material?</h3>
              <Choices
                label="Material de los apoyos"
                options={extras.supports.map((p) => ({ value: p.id, label: p.material ?? p.name }))}
                value={answers.supportId}
                onChange={(supportId) => onChange({ supportId })}
              />
            </>
          )}
        </div>
      )}
    </Question>
  )
}

const GUIDE_OPTIONS = [...GUIDES.map((g) => ({ value: g.id, label: g.label })), { value: 'NONE' as const, label: 'No estoy seguro / No aplica' }]

function Shade({ answers, extras, problems, onChange }: QuestionsProps) {
  const guide = answers.guide && answers.guide !== 'NONE' ? guideOf(answers.guide) : null
  return (
    <Question title="¿Qué guía de color usas?" error={problems.guide ?? problems.shade ?? problems.wantsColorService}>
      {/* El tono es de su guía: al cambiarla se elige otra vez. */}
      <Choices
        label="Guía de color"
        options={GUIDE_OPTIONS}
        value={answers.guide}
        onChange={(next) => next !== answers.guide && onChange({ guide: next, shade: null })}
      />
      {guide && (
        <div className="follow">
          <h3>Elige el color</h3>
          <img className="guide" src={guide.image} alt={`Guía ${guide.label} de referencia`} width={1600} height={533} />
          {guide.groups.map((g) => (
            <div key={g.label}>
              <p className="help tone-group">{g.label}</p>
              <Palette
                label={`${guide.label}, ${g.label}`}
                image={guide.image}
                tones={g.tones}
                value={answers.shade}
                onChange={(shade) => onChange({ shade })}
              />
            </div>
          ))}
        </div>
      )}
      {answers.guide === 'NONE' && extras.colorService && (
        <div className="follow">
          <h3>¿Quieres el servicio de toma de color?</h3>
          <p className="help">Si eliges Sí, se suma a tu pedido. Si no, VANTIA confirma el color contigo.</p>
          <Choices
            label="Servicio de toma de color"
            options={YES_NO}
            value={answers.wantsColorService}
            onChange={(wantsColorService) => onChange({ wantsColorService })}
          />
        </div>
      )}
      {answers.guide === 'NONE' && !extras.colorService && <p className="help follow">VANTIA confirma el color contigo.</p>}
    </Question>
  )
}

function Anodizing({ answers, problems, onChange }: QuestionsProps) {
  return (
    <Question title="Elige el color del anodizado" error={problems.anodizing}>
      <img className="guide" src={ANODIZING_IMAGE} alt="Paleta de colores del anodizado de titanio" width={1600} height={533} />
      <Palette
        label="Color del anodizado"
        image={ANODIZING_IMAGE}
        tones={ANODIZING_COLORS}
        value={answers.anodizing}
        onChange={(anodizing) => onChange({ anodizing })}
      />
    </Question>
  )
}

function Requirements() {
  return (
    <section className="box question">
      <h2>Qué debes llevar a VANTIA</h2>
      <ul className="bullets">
        <li>Modelo superior</li>
        <li>Modelo inferior</li>
        <li>Registro de mordida</li>
        <li>Información de los implantes</li>
      </ul>
    </section>
  )
}

function Quantity({ answers, problems, onChange }: QuestionsProps) {
  return (
    <Question title="¿Cuántos necesitas?" error={problems.quantity}>
      <Stepper label="Cantidad" value={answers.quantity} onChange={(quantity) => onChange({ quantity })} />
    </Question>
  )
}

function Notes({ answers, onChange }: QuestionsProps) {
  return (
    <Question title="¿Alguna indicación para el escaneo?" help="Opcional.">
      <textarea
        aria-label="Indicaciones para el escaneo"
        rows={4}
        maxLength={500}
        value={answers.notes}
        onChange={(e) => onChange({ notes: e.target.value })}
      />
    </Question>
  )
}

function PreferredDate({ answers, problems, onChange }: QuestionsProps) {
  return (
    <Question title="¿Qué día te interesa?" help="El escaneo se hace en el consultorio. VANTIA te confirma si ese día está disponible." error={problems.date}>
      <input type="datetime-local" aria-label="Día y hora" value={answers.date} onChange={(e) => onChange({ date: e.target.value })} />
    </Question>
  )
}
