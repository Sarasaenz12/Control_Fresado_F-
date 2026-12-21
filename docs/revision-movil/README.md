# Revisión móvil primero (F10 · issue #46)

Revisión de cada pantalla a **375 × 812 px** (celular), como pantalla táctil (`pointer: coarse`), contra el backend
local con datos **ficticios** (orden 00777 «Cliente demo», discos #902–#904, «Proveedor demo»). Fecha: 21-dic-2026.

## Qué se midió en cada pantalla

- **Desborde horizontal:** que la página no sea más ancha que el celular.
- **Objetivos táctiles:** ningún botón, enlace o campo de menos de **40 px** de alto o ancho (WCAG 2.5.8 pide 24 px;
  40 px es lo cómodo para el pulgar).
- **Teclado numérico:** los campos de números y cantidades abren el teclado de números.

## Resultado por pantalla

| Pantalla | Desborde | Objetivos < 40 px (antes → después) | Notas |
|---|---|---|---|
| Inicio | No | Día/Semana/Mes (25 px) → 0 | ![Inicio](inicio.jpg) |
| Órdenes | No | casilla «Con cotización pendiente» (13 px) → 20 px dentro de una etiqueta de 40 px | |
| Ficha de orden | No | «← Órdenes», «Verificar», «Reproceso», «Revertir» (32 px) → 0 | ![Orden](orden.jpg) |
| Producción (Edgar) | No | Todas/Laboratorio/Clínica (25 px), «Pasar a…» (32 px) → 0 | ![Producción](produccion-edgar.jpg) |
| Discos | No | filtros por estado (25 px) → 0 | |
| Ficha de disco | No | «← Discos» (20 px) → 0 | ![Disco](disco.jpg) |
| Inventario | No | — | Las pestañas se desplazan de lado a propósito. ![Inventario](inventario.jpg) |
| Discrepancias | No | Todas/Faltan/Sobran (28 px) → 0 | Los tres contadores cortaban «Discrepancias»: ahora el total ocupa la fila. ![Discrepancias](discrepancias.jpg) |
| Reprocesos | No | Vigentes/Revertidos/Todos (28 px) → 0 | |
| Reportes y Mis gráficas | No | Día/Semana/Mes (25 px) → 0 | |
| Historial | No | Anterior/Siguiente (32 px) → 0 | |
| Configuración | No | «Agregar», «Editar» (32 px) → 0; interruptor «Desactivar» (24 px de alto) | El interruptor se ve igual, pero en pantallas táctiles recibe el toque en un área de 64 × 44 px. |
| Diálogos: entregar, devolver, ingreso, corregir número | No | «Cerrar» del ingreso (27 px, aplastado por el título) → 40 px | «Cantidad» abre el teclado numérico (`inputMode=numeric`); el número de disco al corregir es `type=number`. Las búsquedas de disco quedan de texto porque llevan letras (`PM`, `J`). |

## Flujo de Edgar con una mano

Edgar entra y solo ve **Producción** (decisión P7). Probado: pasar la orden 00777 de *Recibida* a *En producción* y
volver. Cada tarjeta trae su acción (`Pasar a…`, `Marcar Lista`, `←` para retroceder) al alcance del pulgar y avisa
con un mensaje al moverla. Las columnas ahora se detienen siempre en una columna entera al deslizar
(`snap-mandatory`); antes podían quedar a medias.

## Cómo se logró sin cambiar el escritorio

- Pantalla `touch` de Tailwind (`tailwind.config.js`, `(pointer: coarse)`): `Button` pequeño, `IconButton` y
  `Segmented` crecen a 40 px **solo en pantallas táctiles**.
- `BackButton` (`components/ui/navigation.tsx`) reemplaza siete copias del «← Volver».
- Clase `.check` (`index.css`) para casillas: 20 px en pantallas táctiles.
- `IconButton` no se encoge (`shrink-0`).

## Pendiente fuera de este issue

- Probarlo en el celular real de Camila y de Edgar (aquí se emuló el tamaño y el tacto).
- Los contadores del menú (Órdenes, Discrepancias, Avisos) salen aún de los datos del navegador: va con el retiro de
  IndexedDB (#9).
