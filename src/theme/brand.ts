/** Identidad configurable. Los colores viven en src/index.css (variables CSS). */
export const brand = {
  name: 'VANTIA',
  product: 'Control de Fresado',
  tagline: 'Verificación y trazabilidad de fresados dentales',
  /** Colores de las gráficas, sobre el fondo oscuro: primero el dorado y el azul de la marca. */
  chart: ['#D49E2E', '#4CB8FF', '#A9A9B2', '#57C2A0', '#F08A5D', '#B79CF0', '#E8D9A8', '#8DB84F', '#E77A97', '#2F8FD6'],
  /** Lo que las gráficas no pueden leer de las variables: una imagen exportada no las conserva. */
  chartFrame: { surface: '#15151A', axis: '#A9A9B2', grid: '#3A3222', hover: 'rgba(212,158,46,0.1)' },
}
