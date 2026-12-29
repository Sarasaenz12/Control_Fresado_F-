import type { ReactNode } from 'react'
import { ToothPicker } from '../../components/odontogram/ToothPicker'
import type { CatalogProduct } from '../../domain/products'
import { asks, matchingGingiva, matchingSupport, type Answers, type Extras, type Problems } from '../../domain/questions'
import { MOUNTINGS, type Topic } from '../../../shared/questions'
import { ANODIZING_COLORS, ANODIZING_IMAGE, FEW_SHADES, guideOf, GUIDES } from '../../../shared/shades'
import { toggleTooth } from '../../../shared/teeth'
import { Choices, NEEDS, Palette, Question, Stepper, YES_NO } from './Question'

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
      {when('requirements', <Requirements quoteOnly={props.product.quoteOnly} />)}
      {when('teeth', <Teeth {...props} />)}
      {when('mounting', <MountingQuestion {...props} />)}
      {when('gingiva', matchingGingiva(props.product, props.extras) && <Gingiva {...props} />)}
      {when('supports', matchingSupport(props.product, props.extras) && <Supports {...props} />)}
      {when('shade', <Shade {...props} />)}
      {when('fewShades', <FewShades {...props} />)}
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

function Gingiva({ answers, problems, onChange }: QuestionsProps) {
  return (
    <Question
      title="¿Tu trabajo requiere encía adicional?"
      help="Se cobra por diente. Si eliges «Esperar el diseño», queda a cotizar. Si tu caso requiere cerámica estética, te lo informamos para cotizar."
      error={problems.gingiva ?? problems.gingivaTeeth}
    >
      <Choices label="Encía adicional" options={NEEDS} value={answers.gingiva} onChange={(gingiva) => onChange({ gingiva })} />
      {answers.gingiva === 'YES' && (
        <div className="follow">
          <h3>¿En qué dientes va la encía?</h3>
          <ToothPicker label="Dientes con encía" teeth={answers.gingivaTeeth} onChange={(gingivaTeeth) => onChange({ gingivaTeeth })} />
        </div>
      )}
    </Question>
  )
}

function Supports({ product, answers, extras, problems, onChange }: QuestionsProps) {
  const material = matchingSupport(product, extras)?.material
  return (
    <Question
      title="¿Necesitas apoyos adicionales?"
      help={`Se cobran por unidad${material ? ` y van en el mismo material: ${material === 'PMMA' ? material : material.toLowerCase()}` : ''}.`}
      error={problems.supports ?? problems.supportQuantity ?? problems.supportTeeth}
    >
      <Choices label="Apoyos adicionales" options={NEEDS} value={answers.supports} onChange={(supports) => onChange({ supports })} />
      {answers.supports === 'YES' && (
        <div className="follow">
          <h3>¿Cuántos apoyos necesitas?</h3>
          <Stepper label="Cantidad de apoyos" value={answers.supportQuantity} onChange={(supportQuantity) => onChange({ supportQuantity })} />
          <h3>¿En qué dientes van?</h3>
          <ToothPicker label="Dientes de los apoyos" teeth={answers.supportTeeth} onChange={(supportTeeth) => onChange({ supportTeeth })} />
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

/** Los provisionales vienen en pocos colores: se eligen sin pasar por una guía. */
function FewShades({ answers, problems, onChange }: QuestionsProps) {
  const unsure = answers.guide === 'NONE'
  return (
    <Question title="Elige el color" help="Los provisionales vienen en estos colores." error={problems.shade}>
      <Palette
        label="Color del provisional"
        image={guideOf('VITA_CLASSIC').image}
        tones={FEW_SHADES}
        value={answers.shade}
        onChange={(shade) => onChange({ guide: 'VITA_CLASSIC', shade })}
      />
      <div className="cards">
        <button type="button" aria-pressed={unsure} onClick={() => onChange({ guide: 'NONE', shade: null })}>
          No estoy seguro
          <small>VANTIA confirma el color contigo</small>
        </button>
      </div>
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

function Requirements({ quoteOnly }: { quoteOnly?: boolean }) {
  return (
    <section className="box question">
      <h2>Qué debes llevar a VANTIA</h2>
      <ul className="bullets">
        <li>Modelo superior</li>
        <li>Modelo inferior</li>
        <li>Registro de mordida</li>
        <li>Información de los implantes</li>
      </ul>
      {quoteOnly && <p className="help">Su valor depende del caso: no se suma ahora y VANTIA te envía la cotización.</p>}
    </section>
  )
}

function Quantity({ product, answers, problems, onChange }: QuestionsProps) {
  const scan = product.questions === 'MODEL_SCAN'
  return (
    <Question
      title={scan ? '¿Cuántos modelos vas a enviar?' : '¿Cuántos necesitas?'}
      help={scan ? 'Los llevas o los envías a VANTIA para escanearlos.' : undefined}
      error={problems.quantity}
    >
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
    <Question
      title="¿Qué día te interesa?"
      help="El escaneo se hace en el consultorio. VANTIA se comunica contigo para coordinarlo, según disponibilidad."
      error={problems.date}
    >
      <input type="datetime-local" aria-label="Día y hora" value={answers.date} onChange={(e) => onChange({ date: e.target.value })} />
    </Question>
  )
}
