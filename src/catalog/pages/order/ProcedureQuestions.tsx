import type { ReactNode } from 'react'
import { ToothPicker } from '../../components/odontogram/ToothPicker'
import type { CatalogProduct } from '../../domain/products'
import { asks, matchingAssistance, matchingGingiva, matchingSupport, type Answers, type ColorCount, type Extras, type Problems } from '../../domain/questions'
import { IMPLANT_INFO, MOUNTINGS, type ImplantInfo, type Topic } from '../../../shared/questions'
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
      {when('implantInfo', props.product.questions === 'ABUTMENT' && <ImplantInformation {...props} />)}
      {when('teeth', <Teeth {...props} />)}
      {when('mounting', <MountingQuestion {...props} />)}
      {when('gingiva', matchingGingiva(props.product, props.extras) && <Gingiva {...props} />)}
      {when('supports', matchingSupport(props.product, props.extras) && <Supports {...props} />)}
      {when('shade', <Shade {...props} />)}
      {when('fewShades', <FewShades {...props} />)}
      {when('bicolor', <Bicolor {...props} />)}
      {when('anodizing', <Anodizing {...props} />)}
      {when('scanBody', <ScanBody {...props} />)}
      {when('quantity', <Quantity {...props} />)}
      {when('implantInfo', props.product.questions === 'IMPLANT_PARTS' && <ImplantInformation {...props} />)}
      {when('assistance', matchingAssistance(props.product, props.answers, props.extras) && <Assistance {...props} />)}
      {when('scans', <Notice topic="scans" />)}
      {when('impression', <Notice topic="impression" />)}
      {when('appointment', <Notice topic="appointment" />)}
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

interface SomeTeethProps {
  label: string
  teeth: number[]
  chosen: number[]
  onChange: (chosen: number[]) => void
}

/** Cuáles de los dientes ya elegidos. */
function SomeTeeth({ label, teeth, chosen, onChange }: SomeTeethProps) {
  return (
    <>
      <div className="tones" role="group" aria-label={label}>
        {teeth.map((tooth) => (
          <button key={tooth} type="button" aria-pressed={chosen.includes(tooth)} onClick={() => onChange(toggleTooth(chosen, tooth))}>
            {tooth}
          </button>
        ))}
      </div>
      {teeth.length === 0 && <p className="help">Primero elige los dientes, arriba.</p>}
    </>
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
          <SomeTeeth
            label="Dientes sobre implante"
            teeth={answers.teeth}
            chosen={answers.implantTeeth}
            onChange={(implantTeeth) => onChange({ implantTeeth })}
          />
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

const COLOR_COUNTS: { value: ColorCount; label: string; detail?: string }[] = [
  { value: 'ONE', label: 'Un color' },
  { value: 'TWO', label: 'Dos colores', detail: 'Todos de dos colores' },
  { value: 'MIXED', label: 'De las dos formas', detail: 'Unos de un color y otros de dos' },
]

function Bicolor({ answers, problems, onChange }: QuestionsProps) {
  return (
    <Question title="¿De un color o de dos?" help="Cada color se cobra por abutment." error={problems.colorCount ?? problems.bicolorTeeth}>
      <Choices label="Cuántos colores" options={COLOR_COUNTS} value={answers.colorCount} onChange={(colorCount) => onChange({ colorCount })} />
      {answers.colorCount === 'MIXED' && (
        <div className="follow">
          <h3>¿Cuáles van de dos colores?</h3>
          <p className="help">Los demás quedan de un color.</p>
          <SomeTeeth
            label="Dientes de dos colores"
            teeth={answers.teeth}
            chosen={answers.bicolorTeeth}
            onChange={(bicolorTeeth) => onChange({ bicolorTeeth })}
          />
        </div>
      )}
    </Question>
  )
}

type AnodizingField = 'anodizing' | 'bicolorAnodizing' | 'secondAnodizing'
/** Los colores que hay que elegir según de cuántos van. */
const ANODIZING_STEPS: Record<ColorCount, { field: AnodizingField; title: string; label: string }[]> = {
  ONE: [{ field: 'anodizing', title: '', label: 'Color del anodizado' }],
  TWO: [
    { field: 'anodizing', title: 'Primer color', label: 'Color del anodizado' },
    { field: 'secondAnodizing', title: 'Segundo color', label: 'Segundo color del anodizado' },
  ],
  MIXED: [
    { field: 'anodizing', title: 'Los de un color', label: 'Color del anodizado' },
    { field: 'bicolorAnodizing', title: 'Los de dos colores: primer color', label: 'Primer color de los de dos' },
    { field: 'secondAnodizing', title: 'Los de dos colores: segundo color', label: 'Segundo color del anodizado' },
  ],
}

function Anodizing({ product, answers, problems, onChange }: QuestionsProps) {
  const steps = ANODIZING_STEPS[(asks(product, 'bicolor') && answers.colorCount) || 'ONE']
  return (
    <Question
      title={steps.length > 1 ? 'Elige los colores' : 'Elige el color del anodizado'}
      error={problems.anodizing ?? problems.bicolorAnodizing ?? problems.secondAnodizing}
    >
      <img className="guide" src={ANODIZING_IMAGE} alt="Paleta de colores del anodizado de titanio" width={1600} height={533} />
      {steps.map(({ field, title, label }, i) => (
        <div key={field} className={i > 0 ? 'follow' : undefined}>
          {title && <h3>{title}</h3>}
          <Palette label={label} image={ANODIZING_IMAGE} tones={ANODIZING_COLORS} value={answers[field]} onChange={(color) => onChange({ [field]: color })} />
        </div>
      ))}
    </Question>
  )
}

/** Qué hace falta según cómo llega la información del implante. */
const IMPLANT_NEEDS: Record<'ABUTMENT' | 'IMPLANT_PARTS', Record<ImplantInfo, string[]>> = {
  ABUTMENT: {
    DIGITAL: ['Los archivos del escaneo', 'Foto del sticker de cada implante'],
    ANALOG: ['Modelo superior con análogos', 'Modelo inferior con análogos', 'Registro oclusal', 'Sticker de cada implante'],
  },
  IMPLANT_PARTS: { DIGITAL: ['El STL de la plataforma del implante'], ANALOG: ['El montaje de los modelos articulados'] },
}

function ImplantInformation({ product, answers, problems, onChange }: QuestionsProps) {
  const needs = IMPLANT_NEEDS[product.questions === 'IMPLANT_PARTS' ? 'IMPLANT_PARTS' : 'ABUTMENT']
  return (
    <Question
      title="¿Cómo nos compartes la información del implante?"
      help={product.quoteOnly ? 'Su valor depende del caso: no se suma ahora y VANTIA te envía la cotización.' : undefined}
      error={problems.implantInfo}
    >
      <Choices label="Información del implante" options={IMPLANT_INFO} value={answers.implantInfo} onChange={(implantInfo) => onChange({ implantInfo })} />
      {answers.implantInfo && (
        <div className="follow">
          <h3>{answers.implantInfo === 'DIGITAL' ? 'Lo subes más adelante, con tus archivos' : 'Lo llevas o lo envías a VANTIA'}</h3>
          <ul className="bullets">
            {needs[answers.implantInfo].map((need) => (
              <li key={need}>{need}</li>
            ))}
          </ul>
        </div>
      )}
    </Question>
  )
}

function ScanBody({ answers, onChange }: QuestionsProps) {
  return (
    <Question title="¿Qué scan body usaste?" help="Opcional: la referencia.">
      <input aria-label="Referencia del scan body" maxLength={100} value={answers.scanBody} onChange={(e) => onChange({ scanBody: e.target.value })} />
    </Question>
  )
}

function Assistance({ answers, problems, onChange }: QuestionsProps) {
  return (
    <Question
      title="¿Necesitas asistencia?"
      help="Si eliges Sí, se suma a tu pedido y VANTIA se comunica contigo para coordinarla."
      error={problems.wantsAssistance}
    >
      <Choices label="Asistencia" options={YES_NO} value={answers.wantsAssistance} onChange={(wantsAssistance) => onChange({ wantsAssistance })} />
    </Question>
  )
}

/** Lo que sigue en los servicios que no preguntan más. */
const NOTICES = {
  appointment: { title: 'Se agenda contigo', text: 'Después de enviar tu pedido, VANTIA se comunica contigo para coordinar la cita.' },
  scans: {
    title: 'Se imprime desde tus STL',
    text: 'Más adelante subes los archivos: superior, inferior y registro de mordida, según tu caso. Son obligatorios.',
  },
  impression: { title: 'Haznos llegar la impresión', text: 'La llevas o la envías a VANTIA: la escaneamos y desde ahí imprimimos el modelo.' },
}

function Notice({ topic }: { topic: keyof typeof NOTICES }) {
  return (
    <section className="box question">
      <h2>{NOTICES[topic].title}</h2>
      <p className="help">{NOTICES[topic].text}</p>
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
