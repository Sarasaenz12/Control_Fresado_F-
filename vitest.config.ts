import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.spec.ts', 'src/**/*.spec.tsx'],
    // Las pruebas de pantallas (.spec.tsx) corren en un navegador simulado; las de dominio, en node.
    environmentMatchGlobs: [['src/**/*.spec.tsx', 'jsdom']],
    // Las pruebas de pantalla recorren flujos completos; con toda la suite y la cobertura activas, 5 s no alcanzan.
    testTimeout: 15000,
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      include: [
        'src/domain/**/*.ts',
        'src/services/spreadsheet.ts',
        'src/services/api/errors.ts',
        'src/services/api/client.ts',
        'src/services/queries/**/*.ts',
        'src/services/auth/authService.ts',
        'src/auth/AuthProvider.tsx',
        'src/pages/Login.tsx',
        'src/components/QueryState.tsx',
        'src/components/StockFromApi.tsx',
        'src/pages/VerifyFlow.tsx',
        'src/components/inventory/**/*.{ts,tsx}',
        'src/components/DiscPicker.tsx',
        'src/components/orders/**/*.{ts,tsx}',
        'src/components/reports/**/*.{ts,tsx}',
        'src/components/inventory-import/**/*.{ts,tsx}',
        'src/components/discs/**/*.{ts,tsx}',
        'src/pages/Discs.tsx',
        'src/components/ui/**/*.{ts,tsx}',
        'src/components/ActiveFilters.tsx',
        'src/pages/Inventory.tsx',
        'src/components/order-detail/**/*.{ts,tsx}',
        'src/pages/OrderDetail.tsx',
        'src/layout/**/*.{ts,tsx}',
        'src/components/editors/**/*.{ts,tsx}',
        'src/components/settings/**/*.{ts,tsx}',
        'src/components/verify/**/*.{ts,tsx}',
        'src/components/milling-import/**/*.{ts,tsx}',
        'src/pages/Imports.tsx',
        'src/pages/Settings.tsx',
        'src/pages/Reports.tsx',
      ],
      exclude: ['src/**/*.spec.ts', 'src/**/*.spec.tsx', 'src/test/**', 'src/domain/analytics.ts'],
      // Exigencia por zona: la lógica pura, muy alta; las pantallas probadas, un piso que sube al probar más flujos.
      thresholds: {
        'src/domain/**': { lines: 80, functions: 80, branches: 70, statements: 80 },
        'src/services/**': { lines: 80, functions: 80, branches: 70, statements: 80 },
        'src/pages/**': { lines: 55, functions: 30, branches: 55, statements: 55 },
        'src/components/**': { lines: 30, functions: 25, branches: 60, statements: 30 },
      },
    },
  },
})
