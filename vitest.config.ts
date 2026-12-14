import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      // Hoy se mide la lógica pura de negocio (src/domain). Las pantallas se cubrirán con pruebas de componentes.
      include: ['src/domain/**/*.ts', 'src/services/spreadsheet.ts', 'src/services/api/errors.ts', 'src/services/api/client.ts'],
      exclude: ['src/**/*.spec.ts', 'src/test/**', 'src/domain/analytics.ts'],
      thresholds: { lines: 80, functions: 80, branches: 70, statements: 80 },
    },
  },
})
