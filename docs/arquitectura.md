# Arquitectura del frontend

PWA en React 18 + Vite + Tailwind. Hoy es el **prototipo**: los datos viven en el navegador (IndexedDB) y los servicios están simulados. La meta es conectarlo al backend (`Control_Fresado_B`) módulo por módulo sin tocar las reglas de negocio.

## Capas (`src/`)

```
models/      tipos del dominio (Disc, Order, MillingRecord…). Solo tipos.
domain/      reglas de negocio PURAS (rules, inventory, analytics, labels). Sin React.
data/        semilla de datos ficticios y migraciones del almacenamiento local
services/    acceso al exterior: auth, almacenamiento, integraciones, exportación
store/       estado global (React context) y acciones
components/  piezas de UI reutilizables
layout/      armazón de la app (menú, cabecera)
pages/       una pantalla por ruta (hojas del árbol)
theme/       identidad visual (paleta del prototipo)
test/        constructores de estado ficticio para pruebas
```

## Reglas (las comprueba `npm run arquitectura` y el CI)

1. **`domain/` es puro:** no importa React ni `pages`, `components`, `layout`, `store`, `services` ni `data`. Aquí viven numeración de discos, discrepancias, estados de orden y existencias; se prueba sin navegador.
2. **`models/` no depende de nada:** solo declara tipos.
3. **Las páginas son hojas:** solo `App.tsx` las importa.
4. **`components/` no importa `pages` ni `layout`.**
5. Las dependencias circulares se reportan como aviso.

## Camino hacia el backend

`services/` y `store/` son la costura: hoy leen y escriben IndexedDB; cuando exista cada módulo del backend, su servicio pasa a llamar a la API y las reglas de `domain/` se mantienen como validación inmediata en pantalla (el servidor sigue siendo la autoridad). Ver los issues del repositorio, un hito por módulo.

## Cliente de la API (`src/services/api/`)

- **Dirección:** `VITE_API_URL` (ver `.env.example`): el origen del backend, sin barra final y sin `/api` (las rutas del contrato ya la traen). Sin la variable usa `http://localhost:3000`. El backend solo acepta el origen del frontend en su `CORS_ORIGIN`.
- **Tipos:** `npm run api:types` genera `schema.d.ts` desde el `docs/openapi.json` del backend (rama `dev` por defecto; `API_SPEC=<ruta o URL>` para otra). El archivo generado se sube al repo; regenéralo cuando cambie el contrato. **Hoy el contrato del backend solo declara los cuerpos de petición, no los de respuesta:** las respuestas se tipan a mano en cada módulo hasta que el backend las documente.
- **Uso:** `api.client.GET('/api/users')` (tipado por ruta) y `await api.unwrap(...)` para obtener los datos o un `ApiError`.
- **Errores:** `ApiError` trae `status`, `code` (el del backend o `NETWORK_ERROR`) y un `message` en español listo para mostrar: 400 (con cada campo), 401, 403, 404, 409, 429 (con espera), 5xx y falta de conexión. Los errores de negocio ya vienen en español del backend y se muestran tal cual.
- **Sesión:** el token de acceso vive solo en memoria (`api.setAccessToken`); el de refresco va en una cookie HttpOnly. Ante un 401 el cliente renueva la sesión **una vez** (varias peticiones a la vez comparten la renovación), repite la petición y, si no se puede, llama a `onSessionExpired` para llevar a iniciar sesión. Los 401 de `/auth/login` no se renuevan (son credenciales incorrectas).

## Capa de datos del servidor (`src/services/queries/`)

- **TanStack Query** guarda en caché lo que viene de la API, reintenta solo los fallos pasajeros (sin red o 5xx, hasta 2 veces; un 4xx no se repite) y reutiliza los datos 30 s. El cliente se crea en `queryClient.ts` y se provee en `main.tsx`.
- **Un archivo por módulo** (`queries/inventory.ts`): tipos de respuesta, claves de caché (todo cuelga de `['inventory']` para invalidar el módulo junto) y hooks (`useStockQuery`, `useIntakesQuery`, `useReferencesQuery`, `useSuppliersQuery`; en `queries/discs.ts`, `useDiscsQuery`, `useNextNumberQuery`, `useUsersQuery`; en `queries/orders.ts`, `useOrdersQuery`, `useOrderQuery`, `useSetAuthorization` y `useChangeArea`; en `queries/orderDocuments.ts`, `usePendingDocumentsQuery`, `useUploadDocument` y `useAssignDocument`; en `queries/verification.ts`, `useVerificationStatusQuery`, `useVerificationsQuery`, `useVerifyProcedure`, `useRevertVerification`, `useReprocessesQuery`, `useRegisterReprocess`, `useRevertReprocess` y, para las bandejas de todas las órdenes, `useDiscrepanciesQuery` y `useAllReprocessesQuery`, con claves bajo `["orders"]`). Las mutaciones (`useCreateIntake`, `useDeliverDisc`, `useReturnDisc`) invalidan esa raíz al terminar, así existencias e ingresos se refrescan juntos.
- **Estados:** toda pantalla que lea del servidor envuelve su contenido en `<QueryState query={…}>`: cargando, error con «Reintentar» (mensaje en español), vacío, y contenido; si falla una actualización conserva los últimos datos y avisa.
- **Migración por módulos:** `VITE_DATA_SOURCE=api` hace que los módulos ya migrados lean del backend; sin ella (por defecto) todo sigue con el prototipo local (IndexedDB). Migrado hoy: **existencias por referencia** (`StockFromApi`, pestaña «Disponibles» de Inventario). Con `api` esas pantallas necesitan sesión real, que llega con el inicio de sesión (F1).
- **Pendiente de migrar:** el resto de inventario (ingresos, entregas, devoluciones, facturas), órdenes, verificaciones y producción; el almacén local (`store/`) se retira cuando el último módulo se migre.

## Sesión (`src/services/auth/`, `src/auth/`)

- **Capas:** `services/auth/authService.ts` es el flujo (iniciar, recuperar al recargar, cerrar) sin React ni almacenamiento del navegador; `auth/AuthProvider.tsx` solo lo expone a los componentes con `useAuth()` (`status`: `loading` · `anonymous` · `authenticated`). Las dependencias se inyectan, así ambas se prueban con un `fetch` simulado.
- **Sin secretos en el navegador:** el token de acceso vive solo en memoria; el de refresco va en una cookie HttpOnly. Nada en `localStorage`/`sessionStorage`. Al recargar, `restore()` pide un token nuevo con la cookie.
- **Sesión vencida:** si no se puede renovar, el cliente avisa (`onSessionExpired`) y la app pasa a `anonymous` **sin tocar la ruta** (`#/…`): tras iniciar sesión la persona sigue donde estaba. Cerrar sesión a mano vuelve al inicio.
- **Errores sin filtrar información:** credenciales malas, correo inexistente o usuario inactivo dan el mismo «Correo o contraseña incorrectos.»; el bloqueo temporal indica cuánto esperar.
- **Recuperar contraseña:** el backend no tiene ese flujo (no hay correo saliente en V1); la pantalla indica pedirle a Camila que la restablezca desde Usuarios.

## Operaciones de dominio (`src/domain/*Ops.ts`)

- **Regla:** cada operación de negocio es una función pura `(estado, entrada) → { error } | { state, … }`. No toca React, almacenamiento ni el reloj del navegador más allá de `nowIso()`/`uid()`. El almacén (`store/`) solo la aplica: valida con `ref.current`, y si no hay error hace `update(() => r.state)`.
- **Por qué:** las reglas se prueban sin interfaz (`inventoryOps.spec.ts`), el almacén deja de ser un archivo gigante y, al migrar un módulo a la API, la función se sustituye por una llamada sin tocar las pantallas.
- **Migrado hoy** (`inventoryOps.ts`): ingreso con factura, entrega, asignación de número, devolución, corrección de movimientos e importación inicial. `millingOps.ts`: verificación, disco histórico, edición de disco, corrección y anulación de registros. `reprocessOps.ts`: reprocesos y discrepancias manuales. `orderOps.ts`: pacientes, creación y edición de órdenes y procedimientos. `documentOps.ts`: documentos en revisión (enviar y resolver). `settingsOps.ts`: catálogos, gráficas y ajustes. `syncOps.ts`: importación histórica, reconexión sin duplicados y conflictos. Formulario de orden: `orderForm.ts` (validar y armar) y `orderFilters.ts` (filtros de la lista). `inventoryReports.ts`: existencias filtradas, consumo mensual, ciclo por disco e informe mensual. `inventoryImport.ts`: validación y plan de carga de la importación histórica. `discs.ts`: estadísticas, filtros, historial y relaciones de la ficha de disco. `inventoryView.ts`: filtros, existencias, discos en uso y retirados, movimientos y facturas de la pantalla de inventario. `orderDetail.ts`: conteos de pestañas, lotes de verificación, discos por procedimiento y listas de la ficha de la orden. `shell.ts`: menú activo, contadores, perfil, estado de conexión, avisos y búsqueda global del marco de la app. `corrections.ts`: validaciones de corregir fresado, reproceso, discrepancia manual y edición de procedimiento. `catalogAdmin.ts`: uso de cada opción del catálogo, validaciones de catálogos, stock mínimo y contraseña. `reportsView.ts`: tablas de producción, participación por grupo y comparación entre periodos de los reportes prediseñados. `verification.ts`: cálculo automático, validaciones y avisos del flujo de verificación de fresados. `millingImport.ts`: columnas sugeridas, clasificación de filas y plan de carga del historial de fresados (comparte fechas y sugerencia de columnas con `inventoryImport.ts`). `reviewDocs.ts`: bandeja de revisión documental (listas, etiquetas, borrador de orden con lo leído, autorización confirmada). `chartConfig.ts`: gráficas personalizadas (configuración nueva y copia, combinaciones permitidas, ajuste automático y textos). `discPicker.ts`: búsqueda del selector de disco, discos sin número y registro rápido de un disco sin ingreso documentado. `syncView.ts`: pantalla de integraciones (errores abiertos, texto de cada cambio en espera y estado de cada conexión). `dashboard.ts`: inicio (órdenes del periodo, resumen de estados, saludo, indicador de reposición y reparto de filas de Pendientes). `discrepancyView.ts`: pantalla de discrepancias (filtros, indicadores, orden y procedimiento de cada una, vista inicial e historial). `historyView.ts`: historial y auditoría (búsqueda, filtros de eventos y de registros, y procedencia de cada registro). `reprocessView.ts`: pantalla de reprocesos (filtros, indicadores con la tasa de reproceso y resultado de cada uno). `deliveryDraft.ts`: entrega de un disco contra el servidor (serie sugerida por material, formato del número, opciones de disco con los sin número agrupados, validación y técnicos activos que pueden recibir). `orderListApi.ts`: lista de órdenes contra el servidor (parámetros de búsqueda y filtros, paginación, color de la fecha comprometida y nombres de área, prioridad y pago). `orderDetailApi.ts`: ficha de una orden del servidor (piezas pedidas, que cuentan, en cotización y rechazadas; el área a la que se cambia; nombres de la autorización). `reviewDocsApi.ts`: revisión documental contra el servidor (validación del número al asociar y del PDF al subir, tamaño legible, lo leído del PDF en líneas y los nombres de motivos y clases). `verificationApi.ts`: verificación de fresado contra el servidor (validación del disco y las piezas y, en un reproceso, del motivo; piezas sugeridas; motivo de reproceso o reversión; discos que se pueden verificar, faltan o sobran y nombres de estados). `verificationOverview.ts`: indicadores, filtros y búsqueda de las bandejas de discrepancias y reprocesos de todas las órdenes. `movementsView.ts`: periodo de la consulta de movimientos (el servidor exige desde y hasta), orden y nombres de los tipos. `stockSummary.ts`: KPI de la cabecera del inventario a partir de las existencias del servidor. `returnDraft.ts`: devolución de un disco contra el servidor (fecha final, elección agotado o reutilizable de P4, aviso y búsqueda del disco en uso). `intakeDraft.ts`: ingreso de discos contra el servidor (borrador, validación inmediata igual a la del backend y cuerpo de la petición). `names.ts`: nombres legibles de catálogos, procedimientos, pacientes y clientes, compartidos por el dominio y la UI. **En el store por diseño:** esperas, avisos y orquestación asíncrona (`runSync`, `setOnline`, `processDocument`, `resetDemo`).
- **Un PR por grupo de operaciones**, siempre con la prueba primero y sin cambiar el comportamiento.
