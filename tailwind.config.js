/** Colores ligados a variables CSS (src/index.css) para que la identidad sea configurable. */
const v = (n) => `rgb(var(--${n}) / <alpha-value>)`
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: v('brand'), 600: v('brand-600'), 700: v('brand-700'), 50: v('brand-50'), 100: v('brand-100') },
        accent: { DEFAULT: v('accent'), 600: v('accent-600'), 100: v('accent-100') },
        canvas: v('canvas'),
        surface: v('surface'),
        line: v('line'),
        ink: { DEFAULT: v('ink'), 2: v('ink-2'), 3: v('ink-3') },
        ok: { DEFAULT: v('ok'), bg: v('ok-bg') },
        warn: { DEFAULT: v('warn'), bg: v('warn-bg') },
        bad: { DEFAULT: v('bad'), bg: v('bad-bg') },
        info: { DEFAULT: v('info'), bg: v('info-bg') },
        mute: { DEFAULT: v('mute'), bg: v('mute-bg') },
      },
      // Pantallas táctiles (celular, tableta): los controles crecen a un tamaño cómodo para el dedo sin cambiar el escritorio.
      screens: { touch: { raw: '(pointer: coarse)' } },
      fontFamily: { sans: ['var(--font)', 'system-ui', 'sans-serif'] },
      borderRadius: { xl: '14px', '2xl': '18px' },
      boxShadow: { card: '0 1px 2px rgb(24 27 35 / 0.04), 0 1px 1px rgb(24 27 35 / 0.03)', pop: '0 12px 32px -8px rgb(24 27 35 / 0.18)' },
    },
  },
  plugins: [],
}
