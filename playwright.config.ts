// Pruebas de punta a punta (issue #7): la app real, en un navegador real, contra el backend de pruebas.
// Requiere el backend corriendo (por defecto en http://localhost:3000) con los usuarios de la semilla
// y la contraseña en E2E_PASSWORD. Ver docs/e2e.md.
import { defineConfig, devices } from '@playwright/test'

const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3000'
const PORT = 5173

export default defineConfig({
  testDir: 'e2e',
  // Los flujos escriben en la misma base: uno a la vez, para que no se pisen.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Celular primero (así trabajan Camila y Edgar) y escritorio.
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npx vite --mode api --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    // En local se reutiliza el servidor de desarrollo si ya está abierto.
    reuseExistingServer: !process.env.CI,
    env: { VITE_DATA_SOURCE: 'api', VITE_API_URL: API_URL },
  },
})
