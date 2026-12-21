# Pruebas de punta a punta (Playwright)

La app real, en Chromium, contra el backend de verdad. Cubren los flujos críticos de cada rol, en escritorio y en
celular (Pixel 7), con datos 100 % ficticios.

| Prueba | Qué recorre |
|---|---|
| `e2e/camila.spec.ts` | Inicia sesión → registra el ingreso de 2 discos con factura y proveedor → entrega uno a Edgar con el número que sugiere el servidor → verifica 2 piezas de una orden → el consolidado «Por procedimiento» cuenta esas 2 piezas |
| `e2e/edgar.spec.ts` | Inicia sesión → solo ve el tablero (otra pantalla le dice «Sin acceso») → pasa una orden de Recibida a En producción y a Lista → la regresa un paso (P6) |

Lo que no se recorre por pantalla se prepara por la API (`e2e/support/api.ts`): los catálogos y la referencia, y la
orden (las órdenes reales llegan importadas). Cada corrida usa un sufijo único (`E2E<sufijo>`) y un número de orden al
azar en la franja 90000–99999, así se puede repetir sobre la misma base sin limpiar.

## Correrlas en local

1. Backend en `http://localhost:3000` con la semilla aplicada (`npm run prisma:seed` en `Control_Fresado_B`).
2. La contraseña de los usuarios de la semilla en `E2E_PASSWORD` (es el `SEED_PASSWORD` del `.env` del backend; nunca
   se escribe en el código).
3. Una sola vez: `npx playwright install chromium`.

```powershell
$env:E2E_PASSWORD = '<SEED_PASSWORD del backend>'; npm run e2e
```

Si el servidor de Vite ya está abierto en el puerto 5173 se reutiliza; si no, Playwright lo arranca en modo `api`.
Opcionales: `E2E_API_URL`, `E2E_CAMILA_EMAIL`, `E2E_EDGAR_EMAIL`. Solo un proyecto: `npm run e2e -- --project=celular`.

## En CI

`.github/workflows/e2e.yml` corre en cada PR (y a mano, eligiendo la rama del backend): levanta PostgreSQL efímero,
clona el backend público en `dev`, aplica migraciones y semilla con una contraseña de un solo uso, arranca la API y
corre las pruebas. No es un check requerido para fusionar. Si falla, sube el reporte, las trazas y el registro del
backend como artefacto `e2e-reporte` (7 días).
