# Control_Fresado_F- — Frontend de Vantia

PWA del sistema de control de fresado (React 18 + Vite + Tailwind). Hoy es el **prototipo** con datos ficticios en IndexedDB; se irá conectando al backend (`Control_Fresado_B`) módulo por módulo. Las reglas de negocio puras viven en `src/domain/`.

[![CI](https://github.com/Sarasaenz12/Control_Fresado_F-/actions/workflows/ci.yml/badge.svg)](https://github.com/Sarasaenz12/Control_Fresado_F-/actions/workflows/ci.yml)

## Prototipo

Prototipo navegable de alta fidelidad (PWA) con datos ficticios. No se conecta a servicios externos reales.

## Inicio de sesión

El acceso es real: necesita el backend en marcha (`VITE_API_URL`, ver `.env.example`) y una persona creada por Camila en Usuarios. No hay credenciales de demostración en el código.

Los datos se guardan en el navegador (IndexedDB). Para volver a los datos iniciales: menú de perfil → **Restablecer demo**.

## Ejecutar en modo desarrollo

Requisitos: [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install
npm run dev
```

Abrir http://localhost:5173

## Versión de producción

```bash
npm run build     # genera la carpeta dist/
npm run preview   # sirve dist/ en http://localhost:4173
```

`dist/` no se versiona. Se puede publicar tal cual en cualquier hosting estático (Netlify, Vercel, GitHub Pages, un servidor propio…).
No funciona abriendo `index.html` con doble clic: necesita servirse por HTTP.
Para instalarla como app (PWA) y usarla sin conexión, debe servirse por HTTPS (o desde localhost).

## Estructura

```
src/
  models/       Tipos y entidades de datos
  data/         Datos de demostración (seed)
  domain/       Reglas de negocio puras (estados, discrepancias, analítica)
  services/     Servicios simulados: autenticación, Sheets/Apps Script, OCR, exportación, almacenamiento
  store/        Estado global y acciones
  components/   Componentes de interfaz reutilizables
  layout/       Estructura principal (menú, barra superior, navegación móvil)
  pages/        Pantallas
  theme/        Marca y paleta de gráficas (colores base en src/index.css)
public/         Manifiesto PWA, service worker e íconos
```

Los servicios de `src/services/` están aislados para reemplazarlos más adelante por integraciones reales.

## Inventario y ciclo de utilización de discos

- **Inventario** (menú principal): una fila por referencia (material, marca, tipo, diámetro, altura, color, cantidad disponible, mínimo y estado), discos en utilización, retirados y movimientos y facturas de compra (número, proveedor, documento y estado de sus discos). Indicadores: disponibles, en utilización, retirados, referencias con stock bajo y agotadas; filtro «Necesitan reposición / Stock bajo / Agotado».
- **Referencias** (Configuración → Características de discos): material + marca + tipo + diámetro + altura + color, con stock mínimo propio opcional. Se pueden crear también desde el formulario de ingreso sin salir de él.
- **Ingreso de compra**: fecha, número de factura, proveedor (texto con sugerencias; si es nuevo se agrega al catálogo de Proveedores), referencias con cantidad, observaciones y documento de compra. No se admite la misma factura dos veces para un proveedor.
- **Identificadores internos ocultos**: cada disco físico conserva un id interno, pero la interfaz solo muestra cantidades por referencia y números de disco.
- **Número de disco**: entero obligatorio al entregar, mostrado como `#252`. Se sugiere el siguiente consecutivo (editable); no se aceptan repetidos ni números de discos retirados. Al entregar varias unidades cada una recibe su propio consecutivo, revisable antes de confirmar. Los números históricos alfanuméricos (`ZR-00175`) se conservan.
- **Entrega**: referencia, disponibles, cantidad, número por disco, fecha, área, persona que recibe (Edgar por defecto) y observaciones. La validación es atómica: sin existencias negativas ni números duplicados. Tras entregar se evalúa el stock mínimo y se avisa dentro del aplicativo.
- **Stock mínimo**: general (Configuración → Inventario → Stock mínimo) y por referencia. Estados: Disponible (verde), Stock bajo (naranja, 0 < cantidad ≤ mínimo) y Agotado (rojo). El panel principal muestra «Discos que necesitan reposición» con acceso directo a registrar ingreso; los avisos desaparecen al superar el mínimo. No hay correos, WhatsApp ni notificaciones push.
- **Devolución**: se busca por número (#252 o 252) y muestra referencia, características, entrega y trabajos asociados. Fecha final obligatoria; motivo y observaciones opcionales. El disco pasa a Retirado, conserva su historial y no vuelve a las existencias.
- **Reportes de inventario**: existencias por referencia, stock bajo y agotadas, ingresos y salidas, consumo mensual por referencia, y retiros, duración promedio y unidades fresadas por disco. Las métricas «Referencias con stock bajo», «Referencias agotadas» y «Unidades fresadas por disco» están en el constructor de gráficas.
- **Importación de inventario**: plantillas sin factura ni ubicación; el proveedor se asocia al catálogo.
- **Migración**: los datos guardados se actualizan automáticamente al esquema 5: se eliminan ubicaciones, los proveedores de facturas antiguas pasan al catálogo de proveedores y se conservan discos, números, movimientos, registros y órdenes.

## Qué es simulado

- Sincronización con Google Sheets / Apps Script y correo de órdenes.
- Lectura de documentos (OCR): nunca inventa datos faltantes.
- Recuperación de contraseña.
- Exportación a PDF (usa el diálogo de impresión del navegador).
- Pérdida de conexión: se simula desde el indicador de conexión de la barra superior.

La exportación a Excel y PNG genera archivos reales.

## Calidad y arquitectura

- `npm run verificar` — lint, formato, tipos, arquitectura, build y pruebas con cobertura (lo mismo que el CI).
- `npm test` — pruebas de dominio (Vitest).
- `docs/arquitectura.md` — capas y reglas de dependencias.
- `docs/calidad.md` — qué revisa el CI y cómo activar SonarQube Cloud.
