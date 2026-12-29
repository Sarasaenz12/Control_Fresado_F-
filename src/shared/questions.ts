// ===== Qué se pregunta de cada producto (puro) =====
// Lo usan el catálogo, donde responde el cliente, y el aplicativo, donde Leidy o Camila corrigen lo que respondió.
// Cuáles lleva cada producto lo decide Camila en su ficha.

export type Mounting = 'TOOTH' | 'IMPLANT' | 'BOTH'
export const MOUNTINGS: { value: Mounting; label: string }[] = [
  { value: 'TOOTH', label: 'Sobre diente' },
  { value: 'IMPLANT', label: 'Sobre implante' },
  { value: 'BOTH', label: 'Ambas' },
]

export type Topic =
  'teeth' | 'mounting' | 'gingiva' | 'supports' | 'shade' | 'fewShades' | 'design' | 'anodizing' | 'quantity' | 'requirements' | 'notes' | 'date'

// `fewShades`: los provisionales solo tienen cuatro colores. `design`: puede esperar a que VANTIA lo defina en el diseño.
const TOPICS = {
  CROWN: ['teeth', 'mounting', 'gingiva', 'supports', 'shade'],
  TOOTH: ['teeth', 'supports', 'shade'],
  PER_TOOTH: ['teeth', 'shade'],
  PROVISIONAL: ['teeth', 'supports', 'fewShades'],
  SUPPORT: ['teeth', 'shade', 'design'],
  GINGIVA: ['teeth', 'shade', 'design'],
  COLOR_SERVICE: ['quantity'],
  ANODIZING: ['anodizing', 'quantity'],
  ABUTMENT: ['requirements', 'quantity'],
  MODEL_SCAN: ['quantity', 'notes'],
  PATIENT_SCAN: ['date'],
  QUANTITY: ['quantity'],
} satisfies Record<string, Topic[]>
export type ProductQuestions = keyof typeof TOPICS

export const asksAbout = (questions: ProductQuestions, topic: Topic) => (TOPICS[questions] as Topic[]).includes(topic)

/** Lleva color, de cualquier guía o de los pocos del provisional. */
export const asksColor = (questions: ProductQuestions) => asksAbout(questions, 'shade') || asksAbout(questions, 'fewShades')

/** Lo respondido que no cabe en dientes ni color. Solo trae lo que se sabe. */
export interface WorkAnswers {
  mounting?: Mounting
  /** Solo con `BOTH`: cuáles van sobre implante. */
  implantTeeth?: number[]
  /** Falta el color: lo confirma el cliente, o VANTIA hace la toma. */
  colorPending?: 'CLIENT' | 'VANTIA'
  anodizing?: string
  /** Cuántos van se define en el diseño: queda a cotizar. */
  waitsForDesign?: boolean
  /** Como lo da el navegador: `2027-01-15T09:00`. */
  preferredDate?: string
  notes?: string
}
