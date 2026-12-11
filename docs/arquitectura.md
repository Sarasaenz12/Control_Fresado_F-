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
