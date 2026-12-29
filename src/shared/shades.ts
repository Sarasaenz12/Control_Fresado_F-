// ===== Guías de color y paleta del anodizado: las del formulario de VANTIA (puro) =====
// Cada color dice dónde está en la imagen de su guía: así se muestra dentro de su botón, sin otra imagen.

export type GuideId = 'VITA_CLASSIC' | 'CHROMASCOP' | 'VITA_3D'

/** Un recorte de la imagen, en sus pixeles. */
export interface Crop {
  x: number
  y: number
  width: number
  height: number
}
export interface Tone {
  value: string
  crop: Crop
}
interface ToneGroup {
  label: string
  tones: Tone[]
}
interface ShadeGuide {
  id: GuideId
  label: string
  /** Va antes del tono: así se lee en la orden («VITA A2»). */
  prefix: string
  image: string
  groups: ToneGroup[]
}

/** Lo que miden las cuatro imágenes. */
export const IMAGE = { width: 1600, height: 533 }

const NORMAL = { width: 68, height: 84 }
const BIG = { width: 86, height: 94 }

/** Los dientes de un grupo: su nombre, y dónde está el centro de cada uno. */
function group(label: string, names: string, centers: number[], top: number, size = NORMAL): ToneGroup {
  return { label, tones: names.split(' ').map((value, i) => ({ value, crop: { x: centers[i]! - size.width / 2, y: top, ...size } })) }
}

export const GUIDES: ShadeGuide[] = [
  {
    id: 'VITA_CLASSIC',
    label: 'VITA clásica',
    prefix: 'VITA',
    image: '/imagenes/guia-vita-clasica.jpg',
    groups: [
      group('Grupo A', 'A1 A2 A3 A3.5 A4', [69, 149, 226, 301, 377], 274),
      group('Grupo B', 'B1 B2 B3 B4', [473, 546, 615, 687], 274),
      group('Grupo C', 'C1 C2 C3 C4', [782, 858, 933, 1006], 274),
      group('Grupo D', 'D2 D3 D4', [1104, 1185, 1261], 274),
      group('Blanqueamiento', '0M1 0M2 0M3', [1366, 1450, 1533], 274),
    ],
  },
  {
    id: 'CHROMASCOP',
    label: 'Chromascop',
    prefix: 'Chromascop',
    image: '/imagenes/guia-chromascop.jpg',
    groups: [
      group('Grupo 1', '110 120 130 140', [77, 152, 225, 298], 203),
      group('Grupo 2', '210 220 230 240', [394, 466, 538, 608], 203),
      group('Grupo 3', '310 320 330 340', [699, 773, 845, 915], 203),
      group('Grupo 4', '410 420 430 440', [1006, 1079, 1151, 1222], 203),
      group('Grupo 5', '510 520 530 540', [1313, 1387, 1460, 1533], 203),
      group('Tonos bleach', '010 020 030 040', [795, 881, 967, 1053], 354),
    ],
  },
  {
    id: 'VITA_3D',
    label: 'VITA 3D-Master',
    prefix: '3D-Master',
    image: '/imagenes/guia-vita-3d.jpg',
    groups: [
      group('Grupo 1', '1M1 1M2', [327, 428], 161, BIG),
      group('Grupo 2', '2L1.5 2L2.5 2M1 2M2 2M3 2R1.5 2R2.5', [627, 721, 819, 911, 1003, 1099, 1194], 161, BIG),
      group('Grupo 3', '3L1.5 3L2.5 3M1 3M2 3M3 3R1.5 3R2.5', [73, 144, 215, 287, 353, 422, 490], 350),
      group('Grupo 4', '4L1.5 4L2.5 4M1 4M2 4M3 4R1.5 4R2.5', [589, 663, 732, 804, 873, 942, 1013], 350),
      group('Grupo 5', '5M1 5M2 5M3', [1126, 1207, 1288], 350),
      {
        label: 'Tonos blanqueados',
        tones: [195, 281, 368].map((y, i) => ({ value: `0M${i + 1}`, crop: { x: 1405, y, width: 70, height: 84 } })),
      },
    ],
  },
]

/** Los del provisional, con su muestra de la guía VITA clásica. */
export const FEW_SHADES = GUIDES[0]!.groups.flatMap((g) => g.tones).filter(({ value }) => ['A1', 'A2', 'A3', 'B1'].includes(value))

export const guideOf = (id: GuideId) => GUIDES.find((g) => g.id === id)!
export const shadeLabel = (guide: GuideId, shade: string) => `${guideOf(guide).prefix} ${shade}`

export const ANODIZING_IMAGE = '/imagenes/paleta-anodizado.jpg'
export const ANODIZING_COLORS: Tone[] = [
  'Plata Perla',
  'Champaña Claro',
  'Champaña',
  'Dorado Claro',
  'Dorado Intenso',
  'Bronce Claro',
  'Bronce',
  'Moca',
  'Salmón',
  'Cobre Rosa',
  'Rosa Antiguo',
  'Lila Suave',
  'Lavanda',
  'Púrpura',
  'Violeta Intenso',
  'Turquesa Claro',
  'Cian',
  'Azul Cielo',
  'Azul Eléctrico',
  'Azul Profundo',
  'Aguamarina',
  'Verde Teal',
  'Verde Menta',
  'Verde Lima',
].map((name, i) => ({
  value: `${String(i + 1).padStart(2, '0')} · ${name}`,
  crop: { x: Math.round(35 + i * 64.74), y: 250, width: 46, height: 52 },
}))
